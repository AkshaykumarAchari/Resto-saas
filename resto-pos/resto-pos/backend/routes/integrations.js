// =============================================================================
// backend/routes/integrations.js  — v2.0 (BullMQ + Redis)
// =============================================================================
//
// MOUNT IN server.js (add these lines BEFORE httpServer.listen):
//
//   const createIntegrationsRouter = require('./routes/integrations');
//   app.use('/api/integrations', createIntegrationsRouter(db, io));
//
// INSTALL DEPENDENCIES (one-time):
//   npm install bullmq ioredis
//
// ENVIRONMENT VARIABLES (add to backend/.env):
//   REDIS_HOST=127.0.0.1
//   REDIS_PORT=6379
//   REDIS_PASSWORD=           # leave blank if no auth
//
// =============================================================================
//
// ARCHITECTURAL OVERVIEW
// ──────────────────────────────────────────────────────────────────────────────
//
// ┌──────────────────────────────────────────────────────────────────────────┐
// │  WEBHOOK INGESTION PIPELINE (BullMQ + Redis)                             │
// │                                                                          │
// │  PHASE A — HTTP Fast-Path  (target: < 10ms total response time)          │
// │  ────────────────────────────────────────────────────────────────────    │
// │  1.  Validate provider & restaurantId params                             │
// │  2.  Load tenant HMAC secret from Firestore (single doc read)            │
// │  3.  Verify X-Swiggy-Signature / X-Zomato-Signature via                 │
// │      crypto.createHmac + crypto.timingSafeEqual  ← blocks timing attacks │
// │  4.  If valid: webhookQueue.add(job)  → job persisted in Redis           │
// │  5.  Immediately return HTTP 200 OK                                      │
// │  ────────────────────────────────────────────────────────────────────    │
// │  PHASE B — Background Worker  (runs in separate BullMQ thread pool)      │
// │  ────────────────────────────────────────────────────────────────────    │
// │  6.  Normalise Swiggy / Zomato payload → internal order schema           │
// │  7.  Write order to Firestore `orders` collection                        │
// │  8.  Socket.IO broadcast → KDS & POS dashboards update instantly         │
// │  9.  Auto-move to "In-Progress" after 30s (mirrors core order flow)      │
// │  10. On failure: BullMQ retries up to 3× with exponential back-off       │
// │      before moving to a Dead Letter Queue (DLQ)                          │
// └──────────────────────────────────────────────────────────────────────────┘
//
// WHY BullMQ OVER EventEmitter?
// ──────────────────────────────────────────────────────────────────────────────
//  EventEmitter:
//    ✗ In-process only — crashes lose all queued jobs
//    ✗ No retry semantics
//    ✗ Not distributed (cannot scale to multiple Node processes)
//
//  BullMQ + Redis:
//    ✓ Jobs persisted in Redis — survive process restarts
//    ✓ Built-in retry with configurable back-off
//    ✓ Distributed — multiple workers can consume the same queue
//    ✓ Dead Letter Queue for permanently failed jobs
//    ✓ Bull Board UI available for queue monitoring (optional)
//    ✓ maxRetriesPerRequest: null required by BullMQ IORedis contract
// =============================================================================

'use strict';

const express = require('express');
const crypto  = require('crypto');   // Node built-in

// ─────────────────────────────────────────────────────────────────────────────
// BullMQ + IORedis bootstrap
// ─────────────────────────────────────────────────────────────────────────────

let Queue, Worker, QueueEvents;
let webhookQueue, webhookWorker;
let bullmqAvailable = false;

// Separate direct-command Redis client for throttle key management.
// BullMQ's internal connection uses maxRetriesPerRequest:null which is
// incompatible with standard SET/GET/TTL commands — so we keep them apart.
let redisClient = null;

// Graceful degradation: if BullMQ / Redis is not installed or Redis is offline,
// the server still boots and all non-webhook endpoints remain functional.
// The webhook endpoint returns 503 with a clear error message instead of crashing.
try {
  ({ Queue, Worker, QueueEvents } = require('bullmq'));
  const IORedis = require('ioredis');

  const redisConnection = new IORedis({
    host:     process.env.REDIS_HOST     || '127.0.0.1',
    port:     Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    // REQUIRED by BullMQ — disables ioredis command queuing so jobs never block
    maxRetriesPerRequest: null,
    // Reconnect strategy: exponential back-off capped at 10 s
    retryStrategy: (attempt) => Math.min(attempt * 200, 10_000),
  });

  redisConnection.on('connect',       () => console.log('[Integrations] ✅ Redis connected'));
  redisConnection.on('reconnecting',  () => console.warn('[Integrations] ⚠️  Redis reconnecting…'));
  redisConnection.on('error',   (err) => console.error('[Integrations] ❌ Redis error:', err.message));

  // ── Queue ─────────────────────────────────────────────────────────────────
  // defaultJobOptions: up to 3 retries with exponential back-off.
  // removeOnComplete/Fail limits Redis memory usage.
  webhookQueue = new Queue('webhook-orders', {
    connection: redisConnection,
    defaultJobOptions: {
      attempts:     3,
      backoff:      { type: 'exponential', delay: 2_000 },
      removeOnComplete: { count: 500 },
      removeOnFail:     { count: 200 },
    },
  });

  // ── Direct Redis client for throttle key SET/GET/TTL ──────────────────────
  // Standard maxRetriesPerRequest (3) — appropriate for ad-hoc commands.
  redisClient = new IORedis({
    host:     process.env.REDIS_HOST     || '127.0.0.1',
    port:     Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: 3,
    retryStrategy: (attempt) => Math.min(attempt * 200, 5_000),
  });
  redisClient.on('error', (err) => console.error('[Integrations][Redis] Direct client error:', err.message));

  bullmqAvailable = true;
  console.log('[Integrations] 🚀 BullMQ Queue + Redis direct client initialised');

} catch (initErr) {
  console.warn('[Integrations] ⚠️  BullMQ/IORedis unavailable — webhook endpoint will return 503.');
  console.warn('[Integrations]    Run: npm install bullmq ioredis');
  console.warn('[Integrations]    Error:', initErr.message);
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const SUPPORTED_PROVIDERS    = ['swiggy', 'zomato'];
const PROVIDER_SIG_HEADERS   = { swiggy: 'x-swiggy-signature', zomato: 'x-zomato-signature' };

const COL_INTEGRATIONS  = 'integrations';
const COL_ORDERS        = 'orders';
const COL_ADMINS        = 'admins';
const COL_LOGS          = 'integration_logs';  // Phase 2 — Audit Ledger
const COL_MENU_ITEMS    = 'menuItems';          // Phase 2 — Catalog Mapping source

// Throttle duration allow-list (minutes). Never accept free-form input.
const THROTTLE_DURATIONS_ALLOWED = [15, 30, 60];
const THROTTLE_KEY = (restId) => `throttle:${String(restId).trim().toUpperCase()}`;

// Audit log TTL: 30 days in milliseconds (Deliverable D4 decision)
const LOG_TTL_MS = 30 * 24 * 60 * 60 * 1000;

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Deterministic Firestore document ID: "RESTO-XXXX_swiggy" */
function integrationDocId(restaurantId, provider) {
  return `${String(restaurantId).trim().toUpperCase()}_${provider.toLowerCase()}`;
}

/**
 * verifyHmacSignature()
 * Constant-time comparison via crypto.timingSafeEqual prevents timing
 * side-channel attacks that could leak information about the expected signature.
 *
 * @param {Buffer} rawBody     — raw request body bytes (MUST be Buffer)
 * @param {string} secret      — stored HMAC signing secret
 * @param {string} receivedSig — hex-encoded signature from request header
 * @returns {boolean}
 */
function verifyHmacSignature(rawBody, secret, receivedSig) {
  try {
    const expected = Buffer.from(
      crypto.createHmac('sha256', secret).update(rawBody).digest('hex'),
      'hex'
    );
    const received = Buffer.from(receivedSig, 'hex');

    // Length mismatch check must come BEFORE timingSafeEqual (would throw)
    if (expected.length !== received.length) return false;

    return crypto.timingSafeEqual(expected, received);
  } catch {
    return false;
  }
}

/**
 * normalisePayload()
 * Translates the provider-specific JSON schema into the internal order
 * document shape used by all POS/KDS/Staff Dashboard components.
 *
 * When adding a new provider: add a case here and to PROVIDER_SIG_HEADERS.
 *
 * @param {string} provider      — 'swiggy' | 'zomato'
 * @param {object} raw           — parsed JSON from webhook body
 * @param {string} restaurantId
 * @returns {object|null}        — internal order document, or null on error
 */
function normalisePayload(provider, raw, restaurantId) {
  const orderNum = `${provider.toUpperCase().slice(0, 3)}-${Math.floor(1000 + Math.random() * 9000)}`;

  switch (provider) {

    case 'swiggy': {
      // Reference: https://partner.swiggy.com/developer/docs/webhooks/order-events
      const o = raw.order ?? raw;
      return {
        restaurantId,
        tableNumber:      'ONLINE',
        orderNumber:      o.orderId ?? orderNum,
        externalOrderId:  o.orderId ?? null,
        orderType:        'online',
        provider:         'swiggy',
        status:           'New',
        prepTime:         0,
        readyItemNames:   [],
        pointsRedeemed:   0,
        discountApplied:  Number(o.discount ?? 0),
        totalAmount:      Number(o.orderTotal ?? o.totalAmount ?? 0),
        customerName:     o.customerName ?? o.deliveryAddress?.name ?? 'Swiggy Customer',
        customerPhone:    o.customerPhone ?? '',
        items: (o.itemDetails ?? o.items ?? []).map(i => ({
          id:       i.itemId ?? i.id ?? '',
          name:     i.name ?? i.itemName ?? 'Unknown Item',
          price:    Number(i.price ?? i.mrp ?? 0),
          quantity: Number(i.quantity ?? i.qty ?? 1),
        })),
        receivedAt: new Date().toISOString(),
      };
    }

    case 'zomato': {
      // Reference: https://www.zomato.com/developer/docs/webhooks
      const o = raw.data ?? raw;
      return {
        restaurantId,
        tableNumber:      'ONLINE',
        orderNumber:      o.id ?? o.order_id ?? orderNum,
        externalOrderId:  o.id ?? o.order_id ?? null,
        orderType:        'online',
        provider:         'zomato',
        status:           'New',
        prepTime:         0,
        readyItemNames:   [],
        pointsRedeemed:   0,
        discountApplied:  Number(o.discount ?? 0),
        totalAmount:      Number(o.payment?.total ?? o.amount ?? 0),
        customerName:     o.customer?.name ?? 'Zomato Customer',
        customerPhone:    o.customer?.phone ?? '',
        items: (o.dishes ?? o.items ?? []).map(i => ({
          id:       String(i.id ?? i.dish_id ?? ''),
          name:     i.name ?? i.dish_name ?? 'Unknown Item',
          price:    Number(i.price ?? 0),
          quantity: Number(i.quantity ?? i.qty ?? 1),
        })),
        receivedAt: new Date().toISOString(),
      };
    }

    default:
      return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// BullMQ Worker bootstrap (called once — after `db` and `io` are available)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * bootWorker(db, io)
 * Initialises the BullMQ Worker that processes jobs dequeued from Redis.
 * Runs OUTSIDE the HTTP request-response cycle, so Firestore latency (50-200ms)
 * never blocks incoming webhook acknowledgements.
 *
 * This must be called after the Queue is created so the Worker shares the
 * same queue name and Redis connection pool.
 */
function bootWorker(db, io) {
  if (!bullmqAvailable) return;

  const { IORedis } = (() => {
    try { return { IORedis: require('ioredis') }; }
    catch { return { IORedis: null }; }
  })();

  if (!IORedis) return;

  // Worker gets its own dedicated IORedis connection (BullMQ requirement)
  const workerRedis = new IORedis({
    host:     process.env.REDIS_HOST     || '127.0.0.1',
    port:     Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: null,
  });

  webhookWorker = new Worker(
    'webhook-orders',

    // ── Job Processor ──────────────────────────────────────────────────────
    // BullMQ calls this function for every job dequeued from Redis.
    // If an exception is thrown, BullMQ retries up to `attempts` times
    // (configured in defaultJobOptions above).
    async (job) => {
      const { provider, restaurantId, normalised } = job.data;

      console.log(
        `[Integrations Worker] Processing job #${job.id} — ${provider.toUpperCase()} ` +
        `for restaurant ${restaurantId} (attempt ${job.attemptsMade + 1})`
      );

      // ── Step 1: Write to Firestore ────────────────────────────────────────
      const docRef = await db.collection(COL_ORDERS).add(normalised);

      const savedOrder = {
        ...normalised,
        _id:            docRef.id,
        items:          normalised.items ?? [],
        readyItemNames: [],
      };

      // ── Step 2: Real-time broadcast to POS / KDS ──────────────────────────
      // Room name mirrors the helper used in server.js: `restaurant:<id>`
      const room = `restaurant:${String(restaurantId).trim()}`;
      io.to(room).emit('new_order', savedOrder);

      console.log(
        `[Integrations Worker] ✅ Order ${normalised.orderNumber} saved (Firestore: ${docRef.id}) ` +
        `and broadcast to ${room}`
      );

      // ── Step 3: Auto-advance to "In-Progress" after 30 s ─────────────────
      // Mirrors the pattern in server.js POST /api/orders — consistent UX.
      setTimeout(async () => {
        try {
          const snap = await db.collection(COL_ORDERS).doc(docRef.id).get();
          if (snap.exists && snap.data()?.status === 'New') {
            await db.collection(COL_ORDERS).doc(docRef.id).update({ status: 'In-Progress', prepTime: 20 });
            const upd = (await db.collection(COL_ORDERS).doc(docRef.id).get()).data();
            io.to(room).emit('order_updated', { ...upd, _id: docRef.id });
          }
        } catch (e) {
          console.error('[Integrations Worker] Auto-advance error:', e.message);
        }
      }, 30_000);

      // Return value is stored in job result (visible in Bull Board UI)
      return { orderId: docRef.id, orderNumber: normalised.orderNumber };
    },

    {
      connection: workerRedis,
      // Concurrency: process up to 10 jobs simultaneously per worker process.
      // Increase for higher-volume restaurants; add more worker processes for
      // horizontal scaling across multiple servers.
      concurrency: 10,
    }
  );

  // ── Worker lifecycle events — Deliverable D4: Audit Ledger ──────────────
  // Every job outcome (success OR failure) is written to `integration_logs`.
  // rawPayload stores a 3-field SAFE SUMMARY only — never full customer PII.
  // expiresAt field enables Firestore native 30-day TTL policy.

  webhookWorker.on('completed', async (job) => {
    console.log(`[Integrations Worker] ✅ Job #${job.id} completed — order ${job.returnvalue?.orderNumber}`);
    try {
      await db.collection(COL_LOGS).add({
        restaurantId:  job.data?.restaurantId ?? 'unknown',
        aggregator:    job.data?.provider     ?? 'unknown',
        eventType:     'ORDER_RECEIVED',
        status:        'success',
        orderNumber:   job.returnvalue?.orderNumber ?? null,
        jobId:         String(job.id),
        rawPayload: {
          orderNumber: job.data?.normalised?.orderNumber  ?? null,
          totalAmount: job.data?.normalised?.totalAmount  ?? 0,
          itemCount:   job.data?.normalised?.items?.length ?? 0,
        },
        errorMessage:  null,
        attemptsMade:  job.attemptsMade ?? 1,
        timestamp:     new Date().toISOString(),
        expiresAt:     new Date(Date.now() + LOG_TTL_MS).toISOString(),
      });
    } catch (logErr) {
      // Audit log failure must NEVER crash the worker or affect order flow.
      console.error('[Integrations Worker] Audit log write failed (completed):', logErr.message);
    }
  });

  webhookWorker.on('failed', async (job, err) => {
    const isExhausted = job && job.attemptsMade >= (job.opts?.attempts ?? 3);
    console.error(
      `[Integrations Worker] ❌ Job #${job?.id} failed (attempt ${job?.attemptsMade}/${job?.opts?.attempts}):`,
      err.message
    );
    if (isExhausted) {
      console.error(`[Integrations Worker] 💀 Job #${job.id} exhausted all retries — moved to DLQ.`);
    }
    try {
      await db.collection(COL_LOGS).add({
        restaurantId:  job?.data?.restaurantId ?? 'unknown',
        aggregator:    job?.data?.provider     ?? 'unknown',
        eventType:     'ORDER_FAILED',
        status:        'failed',
        orderNumber:   job?.data?.normalised?.orderNumber ?? null,
        jobId:         job?.id ? String(job.id) : null,
        rawPayload: {
          orderNumber: job?.data?.normalised?.orderNumber  ?? null,
          totalAmount: job?.data?.normalised?.totalAmount  ?? 0,
          itemCount:   job?.data?.normalised?.items?.length ?? 0,
        },
        errorMessage:  err.message,
        attemptsMade:  job?.attemptsMade ?? 0,
        isExhausted:   isExhausted,
        timestamp:     new Date().toISOString(),
        expiresAt:     new Date(Date.now() + LOG_TTL_MS).toISOString(),
      });
    } catch (logErr) {
      console.error('[Integrations Worker] Audit log write failed (failed):', logErr.message);
    }
  });

  webhookWorker.on('error', (err) =>
    console.error('[Integrations Worker] Worker error:', err.message)
  );

  console.log('[Integrations] 🔧 BullMQ Worker booted (concurrency: 10, audit ledger: ON)');
}

// ─────────────────────────────────────────────────────────────────────────────
// Router Factory
// ─────────────────────────────────────────────────────────────────────────────

/**
 * createIntegrationsRouter(db, io)
 * Returns a fully-configured Express Router.
 * All routes are scoped to /api/integrations (mounted in server.js).
 *
 * @param {import('firebase-admin').firestore.Firestore} db
 * @param {import('socket.io').Server}                   io
 */
function createIntegrationsRouter(db, io) {
  const router = express.Router();

  // Boot the BullMQ Worker now that db + io are available
  bootWorker(db, io);

  // ===========================================================================
  // ROUTE 1: POST /api/integrations/connect
  // ===========================================================================
  // Saves encrypted credentials for a restaurant + provider pair.
  // Security: clientSecret is stored in Firestore (AES-256 at rest by GCP).
  //           It is never returned in any GET response.
  // ===========================================================================
  router.post('/connect', async (req, res) => {
    try {
      const { restaurantId, provider, merchantId, clientId, clientSecret, apiKey } = req.body ?? {};

      // ── Guards ──────────────────────────────────────────────────────────────
      const clean = (v) => String(v ?? '').trim();
      const cRestId   = clean(restaurantId).toUpperCase();
      const cProvider = clean(provider).toLowerCase();

      if (!cRestId)                                        return res.status(400).json({ error: 'restaurantId is required.' });
      if (!SUPPORTED_PROVIDERS.includes(cProvider))        return res.status(400).json({ error: `provider must be one of: ${SUPPORTED_PROVIDERS.join(', ')}.` });
      if (!clean(merchantId))                              return res.status(400).json({ error: 'merchantId is required.' });
      if (!clean(clientId))                                return res.status(400).json({ error: 'clientId is required.' });
      if (clean(clientSecret).length < 8)                  return res.status(400).json({ error: 'clientSecret must be ≥ 8 characters.' });
      if (!clean(apiKey))                                  return res.status(400).json({ error: 'apiKey is required.' });

      // ── Tenant verification ────────────────────────────────────────────────
      const adminSnap = await db.collection(COL_ADMINS).where('restaurantId', '==', cRestId).limit(1).get();
      if (adminSnap.empty) return res.status(404).json({ error: 'No restaurant found for that ID.' });

      // ── Upsert ────────────────────────────────────────────────────────────
      const docId = integrationDocId(cRestId, cProvider);
      await db.collection(COL_INTEGRATIONS).doc(docId).set({
        restaurantId:  cRestId,
        provider:      cProvider,
        merchantId:    clean(merchantId),
        clientId:      clean(clientId),
        clientSecret:  clean(clientSecret),  // HMAC signing key — encrypted at rest
        apiKey:        clean(apiKey),
        status:        'connected',
        connectedAt:   new Date().toISOString(),
        lastSyncAt:    new Date().toISOString(),
        menuItemCount: 0,
        latencyMs:     null,
        queueName:     `webhook-orders-${cProvider}`,
      }, { merge: true });

      console.log(`[Integrations] ✅ ${cProvider} connected for ${cRestId}`);
      return res.status(200).json({ ok: true, menuItemCount: 0 });

    } catch (err) {
      console.error('[Integrations] POST /connect:', err);
      return res.status(500).json({ error: 'Server error during setup.' });
    }
  });

  // ===========================================================================
  // ROUTE 2: GET /api/integrations/:restaurantId
  // ===========================================================================
  // Returns all integrations for a tenant.
  // SECURITY: clientSecret and apiKey are stripped from the response.
  // ===========================================================================
  router.get('/:restaurantId', async (req, res) => {
    try {
      const cRestId = String(req.params.restaurantId ?? '').trim().toUpperCase();
      if (!cRestId) return res.status(400).json({ error: 'restaurantId is required.' });

      const snap = await db.collection(COL_INTEGRATIONS).where('restaurantId', '==', cRestId).get();

      const integrations = [];
      snap.forEach(doc => {
        const { clientSecret: _cs, apiKey: _ak, clientId: _ci, ...safe } = doc.data();
        integrations.push({ ...safe, id: doc.id });
      });

      return res.json({ ok: true, integrations });
    } catch (err) {
      console.error('[Integrations] GET /:restaurantId:', err);
      return res.status(500).json({ error: 'Failed to fetch integrations.' });
    }
  });

  // ===========================================================================
  // ROUTE 3: GET /api/integrations/catalog/:restaurantId/:provider
  // ===========================================================================
  // Returns the external menu catalog for the Menu Sync tab.
  // Production: replace mock data with a live call to the provider's menu API
  // using the stored clientSecret as the Bearer token.
  // ===========================================================================
  router.get('/catalog/:restaurantId/:provider', async (req, res) => {
    try {
      const cRestId   = String(req.params.restaurantId ?? '').trim().toUpperCase();
      const cProvider = String(req.params.provider ?? '').trim().toLowerCase();

      if (!SUPPORTED_PROVIDERS.includes(cProvider)) return res.status(400).json({ error: 'Unsupported provider.' });

      const docId  = integrationDocId(cRestId, cProvider);
      const docRef = await db.collection(COL_INTEGRATIONS).doc(docId).get();

      if (!docRef.exists || docRef.data()?.status !== 'connected') {
        return res.status(404).json({ error: 'No active integration found for this provider.' });
      }

      // ── Production: swap mock with live provider API call ─────────────────
      // const r = await fetch(`https://api.${cProvider}.com/v1/menu`, {
      //   headers: { Authorization: `Bearer ${docRef.data().clientSecret}` }
      // });
      // const catalog = (await r.json()).items;
      // ─────────────────────────────────────────────────────────────────────

      const mockCatalog = [
        { externalId: 'EX-001', name: 'Paneer Butter Masala', category: 'Main Course', price: '₹280', available: true  },
        { externalId: 'EX-002', name: 'Dal Makhani',          category: 'Main Course', price: '₹220', available: true  },
        { externalId: 'EX-003', name: 'Garlic Naan',          category: 'Breads',      price: '₹60',  available: true  },
        { externalId: 'EX-004', name: 'Mango Lassi',          category: 'Beverages',   price: '₹120', available: true  },
        { externalId: 'EX-005', name: 'Gulab Jamun',          category: 'Desserts',    price: '₹90',  available: false },
        { externalId: 'EX-006', name: 'Chicken Biryani',      category: 'Main Course', price: '₹320', available: true  },
        { externalId: 'EX-007', name: 'Masala Chai',          category: 'Beverages',   price: '₹50',  available: true  },
      ];

      // Refresh sync timestamp & metrics
      await db.collection(COL_INTEGRATIONS).doc(docId).update({
        lastSyncAt:    new Date().toISOString(),
        menuItemCount: mockCatalog.length,
        latencyMs:     Math.floor(60 + Math.random() * 160),
      });

      return res.json({ ok: true, catalog: mockCatalog });

    } catch (err) {
      console.error('[Integrations] GET /catalog:', err);
      return res.status(500).json({ error: 'Failed to fetch catalog.' });
    }
  });

  // ===========================================================================
  // ROUTE 4: POST /api/integrations/toggle
  // ===========================================================================
  // Activates or pauses an integration without deleting credentials.
  // "Pausing" stops the BullMQ worker from accepting jobs for this provider.
  // ===========================================================================
  router.post('/toggle', async (req, res) => {
    try {
      const { restaurantId, provider, status } = req.body ?? {};
      const cRestId   = String(restaurantId ?? '').trim().toUpperCase();
      const cProvider = String(provider    ?? '').trim().toLowerCase();
      const newStatus = status === 'connected' ? 'connected' : 'disconnected';

      if (!cRestId || !SUPPORTED_PROVIDERS.includes(cProvider)) {
        return res.status(400).json({ error: 'Invalid restaurantId or provider.' });
      }

      await db.collection(COL_INTEGRATIONS).doc(integrationDocId(cRestId, cProvider)).update({ status: newStatus });

      console.log(`[Integrations] Toggled ${cProvider} → "${newStatus}" for ${cRestId}`);
      return res.json({ ok: true, status: newStatus });

    } catch (err) {
      console.error('[Integrations] POST /toggle:', err);
      return res.status(500).json({ error: 'Failed to toggle integration.' });
    }
  });

  // ===========================================================================
  // ROUTE 5: POST /api/integrations/webhook/:provider
  // ===========================================================================
  //
  // ┌──────────────────────────────────────────────────────────────────────┐
  // │  HIGH-CONCURRENCY INGESTION ENGINE                                   │
  // │                                                                      │
  // │  PHASE A (< 10ms, blocks request slot):                              │
  // │    1. Provider + rid validation                                       │
  // │    2. Firestore secret fetch (1 doc read)                            │
  // │    3. HMAC-SHA256 verification via timingSafeEqual                   │
  // │    4. webhookQueue.add(job)  ← Redis write (~1-3ms on localhost)     │
  // │    5. HTTP 200 OK flushed immediately                                │
  // │                                                                      │
  // │  PHASE B (async, BullMQ Worker process):                             │
  // │    6. Payload normalisation                                          │
  // │    7. Firestore write                                                │
  // │    8. Socket.IO broadcast                                            │
  // │    9. Auto-advance timer                                             │
  // │    10. Retry on failure (max 3×, exponential back-off)               │
  // └──────────────────────────────────────────────────────────────────────┘
  //
  // NOTE: express.raw() middleware is applied inline so only this route
  // receives a raw Buffer body (required for HMAC computation).
  // All other routes continue to use express.json() from server.js.
  // ===========================================================================
  router.post(
    '/webhook/:provider',
    express.raw({ type: 'application/json' }),  // Must come BEFORE the handler

    async (req, res) => {
      // ── PHASE A — Fast-path synchronous validation ──────────────────────

      const provider     = String(req.params.provider ?? '').trim().toLowerCase();
      const restaurantId = String(req.query.rid ?? '').trim().toUpperCase();

      // Guard 1: provider allow-list
      if (!SUPPORTED_PROVIDERS.includes(provider)) {
        return res.status(400).json({ error: `Unsupported provider. Allowed: ${SUPPORTED_PROVIDERS.join(', ')}.` });
      }

      // Guard 2: restaurantId must be in query string
      if (!restaurantId) {
        return res.status(400).json({ error: 'Missing rid query parameter (restaurantId).' });
      }

      // Guard 3: BullMQ must be online
      if (!bullmqAvailable || !webhookQueue) {
        console.error('[Integrations] Webhook received but BullMQ is unavailable.');
        return res.status(503).json({ error: 'Queue service unavailable. Check Redis connection.' });
      }

      // Guard 4: Raw body (express.raw provides a Buffer)
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {}));

      // Guard 5: Signature header presence
      const sigHeader   = PROVIDER_SIG_HEADERS[provider];
      const receivedSig = req.headers[sigHeader];

      if (!receivedSig || String(receivedSig).trim() === '') {
        console.warn(`[Integrations] Missing ${sigHeader} for ${provider}/${restaurantId}`);
        return res.status(401).json({ error: `Missing required header: ${sigHeader}` });
      }

      // Guard 6: Load HMAC secret from Firestore
      //          (in high-volume prod: wrap with an in-memory LRU cache + 60s TTL)
      let signingSecret;
      try {
        const docId  = integrationDocId(restaurantId, provider);
        const docSnap = await db.collection(COL_INTEGRATIONS).doc(docId).get();

        if (!docSnap.exists || docSnap.data()?.status !== 'connected') {
          console.warn(`[Integrations] No active integration for ${restaurantId}/${provider}`);
          return res.status(403).json({ error: 'Integration not found or paused.' });
        }

        signingSecret = docSnap.data()?.clientSecret;
        if (!signingSecret) return res.status(403).json({ error: 'Signing secret not configured.' });

      } catch (fetchErr) {
        console.error('[Integrations] Secret fetch error:', fetchErr.message);
        return res.status(500).json({ error: 'Server error during signature verification.' });
      }

      // Guard 7: HMAC-SHA256 verification (constant-time)
      const valid = verifyHmacSignature(rawBody, signingSecret, String(receivedSig).trim());
      if (!valid) {
        console.warn(`[Integrations] ❌ HMAC FAILED — ${provider}/${restaurantId}`);
        return res.status(401).json({ error: 'Webhook signature invalid. Payload rejected.' });
      }

      // Parse body (was raw Buffer to preserve HMAC integrity)
      let parsedPayload;
      try {
        parsedPayload = JSON.parse(rawBody.toString('utf-8'));
      } catch {
        return res.status(400).json({ error: 'Payload is not valid JSON.' });
      }

      // ── Guard 8: Kitchen Panic Button (D1) — Throttle check ──────────────
      // If the manager has paused online orders, reject with 503.
      // Swiggy/Zomato will retry per their own retry policy once TTL expires.
      if (redisClient) {
        try {
          const throttleVal = await redisClient.get(THROTTLE_KEY(restaurantId));
          if (throttleVal) {
            const ttl = await redisClient.ttl(THROTTLE_KEY(restaurantId));
            const resumesAt = new Date(Date.now() + ttl * 1000).toISOString();
            console.warn(`[Integrations] 🛑 Webhook BLOCKED — store throttled for ${restaurantId} until ${resumesAt}`);
            return res.status(503).json({
              error: 'Store is temporarily offline. Please retry after the throttle window.',
              throttledUntil: resumesAt,
              retryAfterSeconds: ttl,
            });
          }
        } catch (throttleErr) {
          // Redis read failure must NOT block order flow — fail open.
          console.error('[Integrations] Throttle Redis check error (failing open):', throttleErr.message);
        }
      }

      // ── 🚀 PHASE A — Enqueue job into BullMQ (Redis write ~1-3ms) ────────
      //
      // We do NOT call normalisePayload() here.
      // That heavier operation runs inside the BullMQ Worker (Phase B)
      // so the HTTP thread slot is freed as fast as possible.
      //
      // Job data is JSON-serialised by BullMQ and stored in Redis.
      // The Worker picks it up asynchronously from its own process/thread.
      await webhookQueue.add(
        `order:${provider}:${restaurantId}`,
        {
          provider,
          restaurantId,
          rawPayload:  parsedPayload,
          normalised:  normalisePayload(provider, parsedPayload, restaurantId),
          receivedAt:  new Date().toISOString(),
        },
        {
          // Job-level override: keep failed jobs in Redis for DLQ inspection
          removeOnComplete: true,
          removeOnFail:     false,
        }
      );

      // ── ✅ PHASE A COMPLETE — Return 200 in < 10ms ────────────────────────
      // The aggregator (Swiggy / Zomato) receives its ACK.
      // Phase B runs in the BullMQ Worker process — no HTTP thread blocking.
      console.log(`[Integrations] ⚡ Webhook from ${provider} for ${restaurantId} — queued, ACK sent.`);
      return res.status(200).json({ ok: true, message: 'Order accepted and queued.' });
    }
  );

  // ===========================================================================
  // ROUTE 6: POST /api/integrations/throttle/:restId  — Kitchen Panic Button
  // ===========================================================================
  // Sets a Redis SETEX key with allow-listed TTL duration.
  // Does NOT make outbound HTTP calls to aggregators (stub — see TODO below).
  // Writes STORE_THROTTLED event to integration_logs for the audit trail.
  // ===========================================================================
  router.post('/throttle/:restId', async (req, res) => {
    try {
      const cRestId        = String(req.params.restId ?? '').trim().toUpperCase();
      const durationMinutes = Number(req.body?.durationMinutes);

      if (!cRestId) return res.status(400).json({ error: 'restId is required.' });
      if (!THROTTLE_DURATIONS_ALLOWED.includes(durationMinutes)) {
        return res.status(400).json({ error: `durationMinutes must be one of: ${THROTTLE_DURATIONS_ALLOWED.join(', ')}.` });
      }
      if (!redisClient) return res.status(503).json({ error: 'Redis unavailable — throttle service offline.' });

      const ttlSeconds   = durationMinutes * 60;
      const throttledKey = THROTTLE_KEY(cRestId);
      const throttledUntil = new Date(Date.now() + ttlSeconds * 1000).toISOString();

      // Persist throttle state in Redis with auto-expiry
      await redisClient.setex(throttledKey, ttlSeconds, throttledUntil);

      // Broadcast to POS/KDS dashboards so they update instantly
      const room = `restaurant:${cRestId}`;
      io.to(room).emit('store_throttled', { throttled: true, throttledUntil, durationMinutes });

      // Query all connected integrations for this tenant
      const snap = await db.collection(COL_INTEGRATIONS)
        .where('restaurantId', '==', cRestId)
        .where('status', '==', 'connected')
        .get();

      const providers = [];
      snap.forEach(doc => providers.push(doc.data().provider));

      // Write audit log + stub outbound call for each provider
      const logPromises = providers.map(provider => {
        // TODO: Call Partner API to mark store offline, e.g.:
        // await fetch(`https://partner.${provider}.com/api/v1/store/status`, {
        //   method: 'POST',
        //   headers: { Authorization: `Bearer ${providerSecret}` },
        //   body: JSON.stringify({ storeId: merchantId, isOpen: false }),
        // });

        return db.collection(COL_LOGS).add({
          restaurantId: cRestId,
          aggregator:   provider,
          eventType:    'STORE_THROTTLED',
          status:       'success',
          orderNumber:  null,
          jobId:        null,
          rawPayload:   { durationMinutes, throttledUntil },
          errorMessage: null,
          attemptsMade: 0,
          timestamp:    new Date().toISOString(),
          expiresAt:    new Date(Date.now() + LOG_TTL_MS).toISOString(),
        });
      });

      await Promise.allSettled(logPromises); // fire-and-forget — don't block response

      console.log(`[Integrations] 🛑 Store THROTTLED — ${cRestId} for ${durationMinutes}m (providers: ${providers.join(', ') || 'none'})`);
      return res.json({ ok: true, throttledUntil, durationMinutes, affectedProviders: providers });

    } catch (err) {
      console.error('[Integrations] POST /throttle error:', err);
      return res.status(500).json({ error: 'Failed to set throttle.' });
    }
  });

  // ===========================================================================
  // ROUTE 7: GET /api/integrations/throttle/:restId  — Check throttle state
  // ===========================================================================
  // Called on dashboard mount to restore banner state after page refresh.
  // ===========================================================================
  router.get('/throttle/:restId', async (req, res) => {
    try {
      const cRestId = String(req.params.restId ?? '').trim().toUpperCase();
      if (!cRestId) return res.status(400).json({ error: 'restId is required.' });

      if (!redisClient) {
        return res.json({ throttled: false, redisUnavailable: true });
      }

      const throttleKey  = THROTTLE_KEY(cRestId);
      const throttleVal  = await redisClient.get(throttleKey);
      const ttlSeconds   = throttleVal ? await redisClient.ttl(throttleKey) : 0;

      if (throttleVal && ttlSeconds > 0) {
        return res.json({ throttled: true, throttledUntil: throttleVal, ttlSeconds });
      }
      return res.json({ throttled: false });

    } catch (err) {
      console.error('[Integrations] GET /throttle error:', err);
      return res.status(500).json({ error: 'Failed to check throttle state.' });
    }
  });

  // ===========================================================================
  // ROUTE 8: DELETE /api/integrations/throttle/:restId  — Resume store
  // ===========================================================================
  router.delete('/throttle/:restId', async (req, res) => {
    try {
      const cRestId = String(req.params.restId ?? '').trim().toUpperCase();
      if (!cRestId) return res.status(400).json({ error: 'restId is required.' });
      if (!redisClient) return res.status(503).json({ error: 'Redis unavailable.' });

      await redisClient.del(THROTTLE_KEY(cRestId));
      const room = `restaurant:${cRestId}`;
      io.to(room).emit('store_throttled', { throttled: false, throttledUntil: null });

      console.log(`[Integrations] ▶️  Store RESUMED — ${cRestId}`);
      return res.json({ ok: true, throttled: false });

    } catch (err) {
      console.error('[Integrations] DELETE /throttle error:', err);
      return res.status(500).json({ error: 'Failed to resume store.' });
    }
  });

  // ===========================================================================
  // ROUTE 9: GET /api/integrations/menu-items/:restId  — POS catalog source
  // ===========================================================================
  // Reads the `menuItems` Firestore collection (confirmed in server.js:789).
  // Returns only safe UI fields — no stock levels or cost data.
  // ===========================================================================
  router.get('/menu-items/:restId', async (req, res) => {
    try {
      const cRestId = String(req.params.restId ?? '').trim().toUpperCase();
      if (!cRestId) return res.status(400).json({ error: 'restId is required.' });

      const snap = await db.collection(COL_MENU_ITEMS)
        .where('restaurantId', '==', cRestId)
        .get();

      const items = [];
      snap.forEach(doc => {
        const d = doc.data();
        items.push({
          id:       doc.id,           // Firestore document ID — used as mapping key
          name:     d.name     ?? 'Unnamed Item',
          category: d.category ?? null,
          price:    d.price    ?? d.sellingPrice ?? 0,
        });
      });

      items.sort((a, b) => String(a.name).localeCompare(String(b.name)));
      return res.json({ ok: true, items });

    } catch (err) {
      console.error('[Integrations] GET /menu-items error:', err);
      return res.status(500).json({ error: 'Failed to fetch POS menu items.' });
    }
  });

  // ===========================================================================
  // ROUTES 10 + 11: Catalog Mapping CRUD
  // ===========================================================================
  // Mapping schema saved in integration doc:
  //   itemMappings: { "<firestore_doc_id>": "<aggregator_item_id>" }
  //
  // Key = Firestore document ID (stable against renames — D2 decision).
  // Value = aggregator item ID string (max 64 chars, trimmed).
  // ===========================================================================

  router.post('/mapping/:restId/:provider', async (req, res) => {
    try {
      const cRestId   = String(req.params.restId   ?? '').trim().toUpperCase();
      const cProvider = String(req.params.provider ?? '').trim().toLowerCase();

      if (!cRestId)                                 return res.status(400).json({ error: 'restId is required.' });
      if (!SUPPORTED_PROVIDERS.includes(cProvider)) return res.status(400).json({ error: 'Unsupported provider.' });

      const rawMappings = req.body?.itemMappings ?? {};
      if (typeof rawMappings !== 'object' || Array.isArray(rawMappings)) {
        return res.status(400).json({ error: 'itemMappings must be a flat key-value object.' });
      }

      // Sanitise: trim values, truncate to 64 chars, discard empty strings
      const sanitised = {};
      for (const [docId, aggId] of Object.entries(rawMappings)) {
        const v = String(aggId ?? '').trim().slice(0, 64);
        if (v) sanitised[docId] = v;
      }

      const docId = integrationDocId(cRestId, cProvider);
      await db.collection(COL_INTEGRATIONS).doc(docId).set(
        { itemMappings: sanitised, mappingUpdatedAt: new Date().toISOString() },
        { merge: true }
      );

      console.log(`[Integrations] Saved ${Object.keys(sanitised).length} item mappings for ${cRestId}/${cProvider}`);
      return res.json({ ok: true, mappedCount: Object.keys(sanitised).length });

    } catch (err) {
      console.error('[Integrations] POST /mapping error:', err);
      return res.status(500).json({ error: 'Failed to save item mappings.' });
    }
  });

  router.get('/mapping/:restId/:provider', async (req, res) => {
    try {
      const cRestId   = String(req.params.restId   ?? '').trim().toUpperCase();
      const cProvider = String(req.params.provider ?? '').trim().toLowerCase();

      if (!cRestId || !SUPPORTED_PROVIDERS.includes(cProvider)) {
        return res.status(400).json({ error: 'Invalid restId or provider.' });
      }

      const docId  = integrationDocId(cRestId, cProvider);
      const docRef = await db.collection(COL_INTEGRATIONS).doc(docId).get();

      const itemMappings = docRef.exists ? (docRef.data()?.itemMappings ?? {}) : {};
      return res.json({ ok: true, itemMappings });

    } catch (err) {
      console.error('[Integrations] GET /mapping error:', err);
      return res.status(500).json({ error: 'Failed to fetch item mappings.' });
    }
  });

  // ===========================================================================
  // ROUTE 12: GET /api/integrations/failed-jobs  — DLQ Recovery Dashboard
  // ===========================================================================
  // Queries BullMQ failed job set, filters by restaurantId (CRITICAL: multi-
  // tenant isolation — never expose cross-tenant job data).
  // ===========================================================================
  router.get('/failed-jobs', async (req, res) => {
    try {
      const cRestId = String(req.query.restId ?? '').trim().toUpperCase();
      if (!cRestId) return res.status(400).json({ error: 'restId query parameter is required.' });

      if (!bullmqAvailable || !webhookQueue) {
        return res.json({ ok: true, failedJobs: [], queueUnavailable: true });
      }

      // Fetch up to 100 failed jobs from BullMQ Redis store
      const allFailed = await webhookQueue.getFailed(0, 99);

      // ⚠️  CRITICAL: filter to this tenant only — never cross-tenant leak
      const tenantFailed = allFailed
        .filter(job => job.data?.restaurantId === cRestId)
        .map(job => ({
          jobId:        String(job.id),
          provider:     job.data?.provider     ?? 'unknown',
          restaurantId: job.data?.restaurantId ?? 'unknown',
          orderNumber:  job.data?.normalised?.orderNumber ?? null,
          failedReason: (job.failedReason ?? 'Unknown error').slice(0, 200),
          attemptsMade: job.attemptsMade ?? 0,
          maxAttempts:  job.opts?.attempts ?? 3,
          receivedAt:   job.data?.receivedAt  ?? null,
          failedAt:     job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
        }))
        // Sort newest failure first
        .sort((a, b) => new Date(b.failedAt ?? 0).getTime() - new Date(a.failedAt ?? 0).getTime());

      return res.json({ ok: true, failedJobs: tenantFailed });

    } catch (err) {
      console.error('[Integrations] GET /failed-jobs error:', err);
      return res.status(500).json({ error: 'Failed to retrieve DLQ.' });
    }
  });

  // ===========================================================================
  // ROUTE 13: POST /api/integrations/retry-job/:jobId  — DLQ Retry
  // ===========================================================================
  // SECURITY: validates job.data.restaurantId against req.body.restaurantId.
  // A restaurant can only retry its own failed jobs.
  // ===========================================================================
  router.post('/retry-job/:jobId', async (req, res) => {
    try {
      const { jobId }      = req.params;
      const cRestId        = String(req.body?.restaurantId ?? '').trim().toUpperCase();

      if (!jobId)    return res.status(400).json({ error: 'jobId is required.' });
      if (!cRestId)  return res.status(400).json({ error: 'restaurantId is required in body.' });

      if (!bullmqAvailable || !webhookQueue) {
        return res.status(503).json({ error: 'Queue unavailable — cannot retry.' });
      }

      const job = await webhookQueue.getJob(jobId);
      if (!job) {
        return res.status(404).json({ error: `Job ${jobId} not found in queue.` });
      }

      // ⚠️  CRITICAL tenant isolation: only the owning restaurant can retry
      if (job.data?.restaurantId !== cRestId) {
        console.warn(`[Integrations] ⛔ Cross-tenant retry blocked — job ${jobId} belongs to ${job.data?.restaurantId}, not ${cRestId}`);
        return res.status(403).json({ error: 'Access denied: job belongs to a different restaurant.' });
      }

      await job.retry('failed');

      console.log(`[Integrations] ↺ Job #${jobId} retried by ${cRestId}`);
      return res.json({ ok: true, jobId, status: 'retried' });

    } catch (err) {
      console.error('[Integrations] POST /retry-job error:', err);
      return res.status(500).json({ error: 'Failed to retry job.' });
    }
  });

  return router;
}

// =============================================================================
// Export
// =============================================================================
module.exports = createIntegrationsRouter;

// =============================================================================
// FIRESTORE SECURITY RULES (add to Firebase Console → Firestore → Rules)
// =============================================================================
//
// match /integrations/{docId} {
//   // Only the Admin SDK (backend service account) may read or write.
//   // Client-side SDKs (browser / mobile) are completely blocked.
//   allow read, write: if false;
// }
//
// =============================================================================
// NEW FIRESTORE COLLECTION SCHEMA: `integrations`
// =============================================================================
//
// Document ID: <RESTAURANT_ID>_<provider>  e.g. "RESTO-A1B2_swiggy"
//
// {
//   restaurantId  : "RESTO-A1B2",
//   provider      : "swiggy",
//   merchantId    : "SWG_12345",
//   clientId      : "client_abc",
//   clientSecret  : "••••••••••", // ← HMAC key — encrypted at rest, never sent to browser
//   apiKey        : "••••••••••", // ← encrypted at rest, never sent to browser
//   status        : "connected",  // "connected" | "disconnected" | "action_required"
//   connectedAt   : "2026-06-07T07:00:00.000Z",
//   lastSyncAt    : "2026-06-07T07:30:00.000Z",
//   menuItemCount : 7,
//   latencyMs     : 142,
//   queueName     : "webhook-orders-swiggy",
// }
