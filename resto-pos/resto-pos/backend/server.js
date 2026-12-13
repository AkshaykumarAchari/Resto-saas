const publicIds = require('./public-identifiers');

// Background dependency failures are observable, non-overlapping and back off.
// Only safe error categories are logged: never SDK request bodies or credentials.
function createBackgroundTask({ name, run, check = async () => {}, interval, now = Date.now, log = console.error }) {
  let busy = false, failures = 0, nextAt = 0, lastCode = '', lastLogged = 0;
  return { async run() {
    if (busy || now() < nextAt) return;
    busy = true;
    try {
      await check(); await run();
      if (failures) log(`${name}: dependency recovered`);
      failures = 0; nextAt = now() + interval; lastCode = '';
    } catch (error) {
      failures++;
      const raw = String(error?.code ?? 'UNKNOWN');
      const code = /^(?:[0-9]{1,2}|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EHOSTUNREACH)$/.test(raw) ? raw : 'UNKNOWN';
      const detail = /ECONNREFUSED/.test(error?.message || '') ? ' connection refused' :
        /requires an index/i.test(error?.message || '') ? ' required Firestore index missing' : '';
      nextAt = now() + Math.max(interval, Math.min(60000, 5000 * 2 ** Math.min(failures - 1, 4)));
      if (failures === 1 || code !== lastCode || now() - lastLogged >= 60000) {
        log(`${name}: dependency failure code=${code}${detail}; retry in ${Math.ceil((nextAt - now()) / 1000)}s`);
        lastLogged = now(); lastCode = code;
      }
    } finally { busy = false; }
  }};
}

// Importing this module only defines the factory; it never loads credentials or starts work.
function createApplication({ db, config, backgroundTasks = false }) {
if (!db || !config) throw new Error('Injected database and validated runtime configuration are required');
const timers = new Set();
const scheduleInterval = (callback, delay) => {
  if (!backgroundTasks) return null;
  const timer = setInterval(callback, delay);
  timers.add(timer);
  return timer;
};
const scheduleTimeout = (callback, delay) => {
  if (!backgroundTasks) return null;
  const timer = setTimeout(() => { timers.delete(timer); callback(); }, delay);
  timers.add(timer);
  return timer;
};
const http = require("http");
const https = require("https");
const express = require("express");
const cors = require("cors");
const { Server } = require("socket.io");
const inventoryEngine = require('./inventoryEngine');
const rewardsEngine = require('./rewardsEngine');
const jwt = require("jsonwebtoken"); // 🚀 NEW: Added for secure session tokens
const crypto = require('crypto');
const notificationEngine = require('./notificationEngine');

// ===========================================================================
// 🚀 CLOUDINARY & MULTER SECURE CONFIG (PHASE 3.3)
// ===========================================================================
const multer = require("multer");
const cloudinary = require("cloudinary").v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const upload = multer({ storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 2, fields: 32, fieldSize: 256 * 1024, parts: 34 }
});
// ===========================================================================

// ---------------------------------------------------------------------------
// 🔐 Google Auth Library — server-side OAuth token verification
// ---------------------------------------------------------------------------
const { OAuth2Client } = require('google-auth-library');
const googleAuthClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Database is injected by the explicit runtime bootstrap or isolated test harness.

// ---------------------------------------------------------------------------
// Express & CORS Setup
// ---------------------------------------------------------------------------
const app = express();
app.disable("x-powered-by");
app.use(express.json());
const security = require("./security").createSecurity({ db, config });
const sessions = require("./table-sessions").createTableSessions({ db, security });
const { FEATURES, installHttpSecurity, projectKitchenOrder } = require("./security-policy");
const httpSecurity = installHttpSecurity(app, { db, config, security });
const { createMediaUploads, imagePurposes } = require('./media-uploads');
const { fail, identifier, requireCapability, SecurityError } = require('./security');
const mediaUploads = createMediaUploads({ db, security, provider: (...args) => cloudinary.uploader.upload(...args) });
async function profileTarget(tx, restaurantId) {
  const snapshot = await tx.get(db.collection('admins').where('restaurantId', '==', restaurantId).limit(1));
  if (snapshot.empty) fail(404, 'NOT_FOUND', 'Admin profile not found');
  return snapshot.docs[0];
}
const ordering = require("./ordering").createOrdering({ db, sessions, security, resources: httpSecurity.resources });
const kitchen = require('./kitchen-preparation').createKitchenPreparation({ db, security, resources: httpSecurity.resources });
const platform = require('./platform').createPlatform({ db, config, security: httpSecurity.platformSecurity });
const platformReports = require('./platform-reporting').createPlatformReporting({ db });
const { HISTORY_INDEX_FIELD, historyMetadata } = require('./kitchen-history-index');
const kitchenReads = require('./kitchen-reads').createKitchenReads({
  db, security, resources: httpSecurity.resources, project: projectKitchenOrder, secret: config.jwtSecret,
});
const checkWorkerDatabase = () => require('./config/runtime').checkLocalDatabase(config);
const dependencyLabel = config.local ? 'local Firestore emulator (start the configured loopback emulator)' : 'Firestore';



// Exact deployment origins. This is transport configuration, NOT authorization.
const corsOriginFn = (origin, callback) => {
  callback(null, !origin || config.origins.includes(origin));
};

app.use(
  cors({
    origin: corsOriginFn,
    methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-Reztro-CSRF", "X-Reztro-Client", "X-Reztro-Session", "X-Reztro-Binding"],
    credentials: true,
  })
);



// ---------------------------------------------------------------------------
// Constants & Helpers
// ---------------------------------------------------------------------------
// These handlers delegate through the shared security boundary installed above.
// Dedicated platform boundary. Its cookie and capabilities never grant POS access.
app.post('/api/platform/auth/login', httpSecurity.endpoint('platformLogin'));
app.get('/api/platform/auth/session', httpSecurity.endpoint('platformSession'));
app.post('/api/platform/auth/logout', httpSecurity.endpoint('platformLogout'));
app.post('/api/platform/auth/logout-all', httpSecurity.endpoint('platformLogoutAll'));
app.get('/api/platform/administrators', httpSecurity.wrap(async (req, res) => res.json(await platform.administrators.list(req.query, req.principal))));
app.post('/api/platform/administrators/invite', httpSecurity.wrap(async (req, res) => res.json(await platform.administrators.mutate('invite', null, req.body, req.principal))));
app.post('/api/platform/administrators/:userId/reinvite', httpSecurity.wrap(async (req, res) => res.json(await platform.administrators.mutate('reinvite', req.params.userId, req.body, req.principal))));
app.post('/api/platform/administrators/:userId/capabilities', httpSecurity.wrap(async (req, res) => res.json(await platform.administrators.mutate('capabilities', req.params.userId, req.body, req.principal))));
app.post('/api/platform/administrators/:userId/deactivate', httpSecurity.wrap(async (req, res) => res.json(await platform.administrators.mutate('deactivate', req.params.userId, req.body, req.principal))));
app.post('/api/platform/administrators/:userId/recovery', httpSecurity.wrap(async (req, res) => res.json(await platform.administrators.mutate('recovery', req.params.userId, req.body, req.principal))));
app.post('/api/platform/auth/accept-invitation', httpSecurity.wrap(async (req, res) => res.json(await platform.administrators.consume('invite', req.body))));
app.post('/api/platform/auth/complete-recovery', httpSecurity.wrap(async (req, res) => res.json(await platform.administrators.consume('recovery', req.body))));
app.get('/api/platform/audit/:eventId', httpSecurity.wrap(async (req, res) => res.json(await platformReports.auditDetail(req.params.eventId, req.principal))));
app.get('/api/platform/dashboard', httpSecurity.wrap(async (req, res) => res.json(await platformReports.dashboard(req.query, req.principal))));
app.get('/api/platform/clients', httpSecurity.wrap(async (req, res) => res.json(await platformReports.clients(req.query, req.principal))));
app.get('/api/platform/audit', httpSecurity.wrap(async (req, res) => res.json(await platformReports.activity(req.query, req.principal))));
app.get('/api/platform/clients/:clientId/detail', httpSecurity.wrap(async (req, res) => res.json(await platformReports.detail(req.params.clientId, req.principal))));
app.get('/api/platform/clients/:clientId/users', httpSecurity.wrap(async (req, res) => res.json(await platformReports.users(req.params.clientId, req.query, req.principal))));
app.get('/api/platform/clients/:clientId/activity', httpSecurity.wrap(async (req, res) => res.json(await platformReports.activity(req.query, req.principal, req.params.clientId))));
app.post('/api/platform/clients/:clientId/activation', httpSecurity.wrap(async (req, res) => res.json(await platform.issueActivation(req.params.clientId, req.body, req.principal))));
app.post('/api/auth/activate-owner', httpSecurity.wrap(async (req, res) => res.json(await platform.activate(req.body))));
app.get('/api/admin/setup', httpSecurity.wrap(async (req, res) => res.json(await platform.setup(null, req.principal, security))));
app.post('/api/admin/setup', httpSecurity.wrap(async (req, res) => res.json(await platform.setup(req.body, req.principal, security))));
app.get('/api/platform/features', httpSecurity.wrap(async (_req, res) => res.json({ ok: true, features: platform.plans().registry })));
app.get('/api/platform/tenants/:restaurantId/controls', httpSecurity.wrap(async (req, res) => res.json(await platform.controls.read(req.params.restaurantId, req.principal))));
app.post('/api/platform/tenants/:restaurantId/controls/preview', httpSecurity.wrap(async (req, res) => res.json(await platform.controls.preview(req.params.restaurantId, req.body, req.principal))));
app.post('/api/platform/tenants/:restaurantId/subscription', httpSecurity.wrap(async (req, res) => res.json(await platform.controls.change(req.params.restaurantId, 'subscription', req.body, req.principal))));
app.post('/api/platform/tenants/:restaurantId/exceptions', httpSecurity.wrap(async (req, res) => res.json(await platform.controls.change(req.params.restaurantId, 'exceptions', req.body, req.principal))));
app.get('/api/platform/plans', httpSecurity.wrap(async (_req, res) => res.json(platform.plans())));
app.post('/api/platform/clients', httpSecurity.wrap(async (req, res) => {
  const result = await platform.createDraft(req.body, req.principal); res.status(result.replayed ? 200 : 201).json(result);
}));
app.get('/api/platform/clients/:clientId', httpSecurity.wrap(async (req, res) => res.json(await platform.getDraft(req.params.clientId, req.principal))));
app.post('/api/platform/clients/:clientId/approve', httpSecurity.wrap(async (req, res) => {
  const result = await platform.approve(req.params.clientId, req.body, req.principal); res.status(result.replayed ? 200 : 201).json(result);
}));
app.get('/api/platform/tenants/:restaurantId', httpSecurity.wrap(async (req, res) => res.json(await platform.getTenant(req.params.restaurantId, req.principal))));
app.post('/api/platform/tenants/:restaurantId/status', httpSecurity.wrap(async (req, res) => res.json(await platform.status(req.params.restaurantId, req.body, req.principal))));
app.get("/api/auth/session", httpSecurity.endpoint("session"));
app.post("/api/auth/logout", httpSecurity.endpoint("logout"));
app.post("/api/auth/logout-all", httpSecurity.endpoint("logoutAll"));
app.post("/api/auth/accounts", httpSecurity.endpoint("provision"));
app.post("/api/auth/accounts/:userId/disable", httpSecurity.endpoint("disable"));
app.get('/api/access/employees', httpSecurity.endpoint('employeeRoster'));
app.post('/api/access/employees/:staffId', httpSecurity.endpoint('employeeChange'));
app.get('/api/access/employees/:staffId/history', httpSecurity.endpoint('employeeHistory'));
const ORDER_STATUSES = ["New", "In-Progress", "Ready", "Paid"];
const ORDER_TYPES = ["dine-in", "online", "pre-booked"];
const { billStatuses: ACTIVE_ORDER_STATUSES, billRowKind } = require('./order-history');

// 🚀 NEW: Security constants
const JWT_SECRET = config.jwtSecret;
const staffAuthRateLimit = new Map();

// Helper to format Firebase docs for React
function formatOrderForReact(docId, data) {
  if (!data) return null;
  const { [HISTORY_INDEX_FIELD]: historyIndex, ...order } = data;
  return {
    ...order,
    _id: docId, // React expects _id
    items: data.items || [], // Firebase handles arrays natively!
    readyItemNames: data.readyItemNames || []
  };
}

function normalizePhone(raw) {
  return String(raw || "").replace(/\D/g, "").slice(-10); // keeps last 10 digits, strips +91/spaces/dashes
}
// ===========================================================================
// 🏦 LOYALTY POINTS LEDGER SYSTEM — business logic lives in rewardsEngine.js
// ===========================================================================

// ─── ACTIVE TABLE DISCOUNT (source of truth for pending LP redemption) ───
app.get("/api/tables/discount/:restId/:tableName", async (req, res) => {
  try {
    const restId = String(req.params.restId ?? "").trim();
    const tableName = String(req.params.tableName ?? "").trim();
    if (!restId || !tableName) return res.status(400).json({ error: "restId and tableName required" });

    const { discount, points, breakdown } = await rewardsEngine.getActiveTableDiscount(db, restId, tableName);
    return res.json({ ok: true, discount, points, breakdown });
  } catch (err) {
    console.error("TABLE DISCOUNT ERROR:", err);
    return res.status(500).json({ ok: false, error: "Failed to fetch table discount" });
  }
});


// ===========================================================================
// 🪑 TABLE SESSIONS ("BAG") — Option B session-scoped shared bill
// ===========================================================================

// 1. Resolve an opaque QR token → restaurant + table (no client-side decoding)
app.get("/api/tables/resolve/:qrToken", async (req, res) => {
  try {
    const qrToken = String(req.params.qrToken ?? "").trim();
    if (!qrToken) return res.status(400).json({ ok: false, error: "qrToken required" });

    const snapshot = await db.collection("tables").where("qrToken", "==", qrToken).limit(1).get();
    if (snapshot.empty || snapshot.docs[0].data().disabled || snapshot.docs[0].data().deletedAt) {
      return res.status(404).json({ ok: false, error: "Invalid or unknown QR code" });
    }
    const doc = snapshot.docs[0];
    const data = doc.data();
    return res.json({
      ok: true,
      restaurantId: data.restaurantId,
      tableName: data.tableName,
      tableDocId: doc.id
    });
  } catch (err) {
    console.error("RESOLVE QR ERROR:", err);
    return res.status(500).json({ ok: false, error: "Server error resolving QR code" });
  }
});

// 2. Transactional join/open. Command IDs survive uncertain responses; they
// are not credentials and never replace QR or staff authorization.
app.post("/api/sessions/join", async (req, res, next) => {
  try {
    const result = await sessions.open({ ...req.body, actor: req.principal });
    if (result.isNewSession) io.to(restaurantRoomName(req.body.restaurantId)).emit("session_started", { sessionId: result.sessionId, tableName: result.session.tableName });
    const guest = req.guestBootstrap ? await security.issueGuest(result.sessionId, req.body.qrToken, res, req.body.commandId, req) : {};
    res.status(result.isNewSession ? 201 : 200).json({ ok: true, ...result, ...guest });
  } catch (error) { next(error); }
});

// 3. The authenticated capability identifies a participant; phone is contact.
app.post("/api/sessions/:sessionId/login", async (req, res, next) => {
  try {
    const result = await sessions.participate({ restaurantId: req.principal.restaurantId, sessionId: req.params.sessionId,
      actor: req.principal, name: req.body.name, phone: req.body.phone });
    if (!result.replayed) io.to(restaurantRoomName(result.restaurantId)).emit("session_participant_joined", { sessionId: req.params.sessionId });
    res.json({ ok: true, ...result });
  } catch (error) { next(error); }
});

// Scoped durable snapshot for refresh/reconnect. Projection redacts contact data.
app.get("/api/sessions/:sessionId", async (req, res, next) => {
  try {
    const doc = await db.collection('tableSessions').doc(req.params.sessionId).get();
    res.json({ ok: true, sessionId: doc.id, session: doc.data() });
  } catch (error) { next(error); }
});
app.post("/api/sessions/:sessionId/close", async (req, res, next) => {
  try {
    const result = await sessions.close({ restaurantId: req.principal.restaurantId, sessionId: req.params.sessionId, actor: req.principal });
    if (result.changed) io.to(restaurantRoomName(req.principal.restaurantId)).emit('session_closed', { sessionId: req.params.sessionId });
    res.json({ ok: true, ...result });
  } catch (error) { next(error); }
});

// 4. Fetch the shared bill for a session (replaces tableNumber-regex matching)
const { isIdentifier } = require('./security');
const { orderInSitting } = require('./order-history');

function billView(build) {
  return httpSecurity.wrap(async (req, res) => {
    const result = await db.runTransaction(async tx => {
      const actor = await security.readPrincipal(tx, req.principal);
      requireCapability(actor, 'bill.read');
      const resources = httpSecurity.resources;
      resources.tenantClaims([req.params], actor);
      const scope = await resources.assignmentScope(actor, ref => tx.get(ref));
      return { actor, body: await build(tx, actor, scope, req.params) };
    }, { readOnly: true });
    req.principal = result.actor;
    return res.json(result.body);
  });
}

app.get("/api/sessions/:sessionId/bill", billView(async (tx, actor, scope, { sessionId }) => {
  const read = ref => tx.get(ref);
  const session = await httpSecurity.resources.owned('tableSessions', sessionId, actor, read);
  const table = await httpSecurity.resources.owned('tables', session.tableDocId, actor, read);
  if ((scope && !scope.ids.has(table._id)) || (actor.kind === 'guest' && actor.tableSessionId !== sessionId)) {
    fail(403, 'FORBIDDEN', 'Access denied');
  }
  const ordersSnap = await tx.get(db.collection('orders')
    .where('sessionId', '==', sessionId)
    .where('restaurantId', '==', actor.restaurantId)
    .where('status', 'in', ACTIVE_ORDER_STATUSES));

  const orders = [];
  const mergedItems = [];
  ordersSnap.forEach(doc => {
    if (billRowKind(doc.data(), actor.restaurantId, sessionId, session, table._id) !== 'order') return;
    const order = formatOrderForReact(doc.id, doc.data());
    orders.push(order);
    (order.items || []).forEach(item => {
      const existing = mergedItems.find(i => i.id === item.id && i.price === item.price && (i.notes || "") === (item.notes || ""));
      if (existing) existing.quantity += (item.quantity || 1);
      else mergedItems.push({ ...item });
    });
  });

  return { ok: true, session, orders, items: mergedItems };
}));

// 5. Authorized exception, with actor/reason audit atomic with the transition.
app.post("/api/sessions/:sessionId/force-close", async (req, res, next) => {
  try {
    const result = await sessions.close({ restaurantId: req.principal.restaurantId, sessionId: req.params.sessionId,
      actor: req.principal, force: true, reason: req.body.reason });
    if (result.changed) io.to(restaurantRoomName(req.principal.restaurantId)).emit("session_closed", { sessionId: req.params.sessionId });
    res.json({ ok: true, ...result });
  } catch (error) { next(error); }
});

// Empty-only expiry: selection is advisory; eligibility is checked transactionally.
const idleSessionTask = createBackgroundTask({ name: `Idle session cleanup / ${dependencyLabel}`, interval: 10 * 60 * 1000, check: checkWorkerDatabase, run: async () => {
    const candidates = await db.collection('tableSessions').where('status', '==', 'active').where('lastOrderAt', '==', null).get();
    for (const doc of candidates.docs) {
      try {
        const result = await sessions.close({ restaurantId: doc.data().restaurantId, sessionId: doc.id, expire: true });
        if (result.changed) io.to(restaurantRoomName(doc.data().restaurantId)).emit('session_closed', { sessionId: doc.id });
      } catch (error) { if (!['UNPAID_SESSION', 'SESSION_RECONCILIATION_REQUIRED', 'TENANT_UNAVAILABLE'].includes(error.code)) throw error; }
    }
}});
scheduleInterval(() => idleSessionTask.run(), 10 * 60 * 1000);

// ===========================================================================
// 📅 CALENDAR EVENT REMINDERS — 24h-before and 30min-before bell notifications
// Purely additive: does not modify any existing calendar route, the idle-session
// sweep above, or CalenderApp.tsx. Reads calendar docs, writes two new boolean
// flags (reminder24hSent / reminder30mSent) so each reminder fires exactly once.
// ===========================================================================
if (FEATURES.reservations) scheduleInterval(async () => {
  try {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    const snapshot = await db.collection("calendar")
      .where("date", "in", [todayStr, tomorrowStr])
      .get();

    for (const doc of snapshot.docs) {
      const ev = doc.data();
      if (!ev.date || !ev.startTime || !ev.restaurantId) continue;

      const eventStart = new Date(`${ev.date}T${ev.startTime}`);
      const diffMins = Math.round((eventStart.getTime() - now.getTime()) / 60000);
      const updates = {};

      // 24-hour-before window (~15 min tolerance to match the 5-min sweep interval)
      if (!ev.reminder24hSent && diffMins <= 1440 && diffMins > 1425) {
        await notificationEngine.createNotification(db, io, ev.restaurantId, {
          type: 'calendar_reminder',
          title: 'Upcoming reservation tomorrow',
          message: `"${ev.title}" for ${ev.guests} guest(s) — tomorrow at ${ev.startTime}`,
          link: 'calendar',
          meta: { eventId: doc.id, date: ev.date, startTime: ev.startTime }
        }).catch(console.error);
        updates.reminder24hSent = true;
      }

      // 30-minutes-before window
      if (!ev.reminder30mSent && diffMins <= 30 && diffMins > 20) {
        await notificationEngine.createNotification(db, io, ev.restaurantId, {
          type: 'calendar_reminder',
          title: 'Reservation starting soon',
          message: `"${ev.title}" for ${ev.guests} guest(s) starts in 30 minutes`,
          link: 'calendar',
          meta: { eventId: doc.id, date: ev.date, startTime: ev.startTime }
        }).catch(console.error);
        updates.reminder30mSent = true;
      }

      if (Object.keys(updates).length) {
        await db.collection("calendar").doc(doc.id).update(updates);
      }
    }
  } catch (e) {
    console.error("Calendar reminder sweep error:", e.message);
  }
}, 5 * 60 * 1000); // sweep every 5 minutes

// ---------------------------------------------------------------------------
// HTTP server + Socket.io
// ---------------------------------------------------------------------------
const httpServer = http.createServer(app);

const { createEmployeePresence, SOCKET_PING_INTERVAL_MS, SOCKET_PING_TIMEOUT_MS } = require('./employee-presence');
const { secureRealtime, RECHECK_MS } = require('./security-realtime');
const employeePresence = createEmployeePresence({ enabled: config.presenceScope === 'single-instance', recheckMs: RECHECK_MS });
const socketServer = new Server(httpServer, {
  allowRequest: (req, done) => done(null, config.origins.includes(req.headers.origin)),
  pingInterval: SOCKET_PING_INTERVAL_MS,
  pingTimeout: SOCKET_PING_TIMEOUT_MS,
  maxHttpBufferSize: 100 * 1024,
  cors: {
    origin: corsOriginFn,
    methods: ["GET", "POST"],
    credentials: true
  },
});

const io = secureRealtime(socketServer, { db, config, security, sessions, employeePresence });
const { createPayments, ownedBillingConfig } = require('./payments');
const payments = createPayments({ db, sessions, security, resources: httpSecurity.resources });
app.get('/api/sessions/:sessionId/upi', httpSecurity.wrap(async (req, res) => {
  res.json(await payments.guestUpi(req.principal, req.params.sessionId));
}));
app.get('/api/sessions/:sessionId/receipt', httpSecurity.wrap(async (req, res) => {
  res.json(await payments.recoverGuest(req.principal, req.params.sessionId, req.query.tableDocId));
}));
async function publishPayment(result, restaurantId, notification) {
  const room = io.to(restaurantRoomName(restaurantId));
  const orders = await Promise.all(result.orderIds.map(id => db.collection('orders').doc(id).get()));
  for (const order of orders) if (order.data()?.restaurantId === restaurantId) room.emit("order_updated", formatOrderForReact(order.id, order.data()));
  room.emit("analytics_update");
  if (notification) room.emit("new_notification", notification);
  room.emit("payment_confirmed", { ...result, restaurantId });
  room.emit("session_closed", { sessionId: result.sessionId });
}
async function confirmPayment(input, actor) {
  const result = await payments.settle(input, actor);
  try { await payments.dispatch(result.paymentId, publishPayment); }
  catch { console.error('Payment projection pending recovery'); }
  return result;
}
const paymentProjectionTask = createBackgroundTask({ name: `Payment projection / ${dependencyLabel}`, interval: 5000,
  check: checkWorkerDatabase, run: () => payments.drain(publishPayment) });
scheduleTimeout(() => paymentProjectionTask.run(), 0);
scheduleInterval(() => paymentProjectionTask.run(), 5000);

function restaurantRoomName(restaurantId) {
  return `restaurant:${String(restaurantId).trim()}`;
}

io.on("connection", (socket) => {
  console.log("⚡ A client connected to Socket.io:", socket.id);

  socket.on("join_restaurant", (payload) => {
    const id = payload && payload.restaurantId != null ? String(payload.restaurantId).trim() : "";
    if (!id) {
      socket.emit("join_error", { message: "restaurantId is required" });
      return;
    }
    const room = restaurantRoomName(id);
    socket.join(room);
    socket.emit("joined_restaurant", { restaurantId: id, room });
  });

  socket.on("leave_restaurant", (payload) => {
    const id = payload && payload.restaurantId != null ? String(payload.restaurantId).trim() : "";
    if (id) socket.leave(restaurantRoomName(id));
  });

  socket.on("item_ready", async (payload, actor) => {
    const committed = await kitchen.legacyItem(payload.orderId, payload.itemName, actor);
    await dispatchKitchen(committed);
    return committed.result;
  });

  socket.on("waiter_call", (payload) => {
    const resId = payload && payload.restaurantId != null ? String(payload.restaurantId).trim() : "";
    if (resId) {
      io.to(restaurantRoomName(resId)).emit("waiter_call", payload);
    }
  });

  socket.on("cash_payment_request", (payload) => {
    const resId = payload && payload.restaurantId != null ? String(payload.restaurantId).trim() : "";
    if (resId) {
      io.to(restaurantRoomName(resId)).emit("cash_payment_request", payload);
    }
  });

  // HELPER REQUEST: Requester sends to specific staff
  socket.on("helper_request", async (payload) => {
    try {
      const { restaurantId, targetStaffId, requesterName, requesterStaffId, reason, requesterTables } = payload ?? {};
      const restId = String(restaurantId ?? "").trim();
      if (!restId || !targetStaffId) return;

      // Verify target staff exists
      const snap = await db.collection("staff")
        .where("restaurantId", "==", restId)
        .where("employeeId", "==", targetStaffId)
        .get();

      if (snap.empty) {
        socket.emit("helper_request_error", { message: "Staff ID not found in this restaurant." });
        return;
      }

      const targetStaff = snap.docs[0].data();
      const targetStaffDocId = snap.docs[0].id;

      // Emit request to all sockets in the restaurant room
      // The target staff's client will filter by their own staffId
      io.to(restaurantRoomName(restId)).emit("incoming_helper_request", {
        targetStaffDocId,
        targetStaffEmployeeId: targetStaffId,
        requesterName,
        requesterStaffId,
        reason,
        requesterTables,
        restaurantId: restId,
      });

      console.log(`🤝 Helper request from ${requesterName} to ${targetStaff.name}`);
    } catch (err) {
      console.error("HELPER REQUEST ERROR:", err);
    }
  });

  // HELPER ACCEPTED: Target staff accepts, notify requester + log assignment + Create Session
  socket.on("helper_accepted", async (payload) => {
    try {
      const { restaurantId, requesterStaffId, requesterName, acceptorName, acceptorStaffDocId, acceptorEmployeeId, requesterTables } = payload ?? {};
      const restId = String(restaurantId ?? "").trim();
      if (!restId) return;

      // 1. Create a Helper Session document
      const startTime = new Date().toISOString();
      const sessionRef = await db.collection("helperSessions").add({
        restaurantId: restId,
        requesterStaffId,
        requesterName: requesterName || "Requester",
        acceptorStaffDocId,
        acceptorName,
        acceptorEmployeeId: acceptorEmployeeId || "",
        startTime,
        status: "active"
      });
      const sessionId = sessionRef.id;

      // 2. Save helper assignment for each of the requester's tables (linked to sessionId)
      if (Array.isArray(requesterTables)) {
        for (const tableEntry of requesterTables) {
          await db.collection("staffAssignments").add({
            restaurantId: restId,
            staffId: acceptorStaffDocId,
            staffName: acceptorName,
            role: "Helper",
            area: tableEntry.area || "",
            tableId: tableEntry.tableName || tableEntry.tableId || "",
            isHelper: true,
            sessionId: sessionId, // Link to session so we can bulk-delete later
            helperReason: payload.reason || "Requested help",
            date: startTime.split('T')[0],
            time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
            assignedAt: startTime,
          });
        }
      }

      // 3. Notify everyone in the room
      io.to(restaurantRoomName(restId)).emit("helper_request_accepted", {
        sessionId,
        requesterStaffId,
        requesterName,
        acceptorName,
        acceptorStaffDocId,
        restaurantId: restId,
      });

      console.log(`✅ ${acceptorName} accepted helper request from ${requesterName}`);

      // 4. AUTO-END TIMER (8 hours = 8 * 60 * 60 * 1000 ms)
      scheduleTimeout(async () => {
        try {
          const doc = await db.collection("helperSessions").doc(sessionId).get();
          if (doc.exists && doc.data().status === "active") {
            await doc.ref.update({ status: "ended", endedAt: new Date().toISOString(), autoEnded: true });
            const snap = await db.collection("staffAssignments").where("sessionId", "==", sessionId).get();
            const batch = db.batch();
            snap.forEach(d => batch.delete(d.ref));
            await batch.commit();
            io.to(restaurantRoomName(restId)).emit("helper_session_ended", { sessionId, autoEnded: true });
            console.log(`⏱️ Auto-ended helper session ${sessionId} after 8 hours.`);
          }
        } catch (e) { console.error("Auto-end helper error:", e); }
      }, 8 * 60 * 60 * 1000);

    } catch (err) {
      console.error("HELPER ACCEPTED ERROR:", err);
    }
  });

  // HELPER DECLINED: Target staff declines, notify requester with decliner's name
  socket.on("helper_request_declined", (payload) => {
    try {
      const { restaurantId, requesterStaffId, declinerName } = payload ?? {};
      const restId = String(restaurantId ?? "").trim();
      if (!restId || !requesterStaffId) return;

      io.to(restaurantRoomName(restId)).emit("helper_request_declined", {
        requesterStaffId,
        declinerName: declinerName || "The staff member",
        restaurantId: restId,
      });

      console.log(`🚫 Helper request declined by ${declinerName || "a staff member"} (requester: ${requesterStaffId})`);
    } catch (err) {
      console.error("HELPER DECLINED ERROR:", err);
    }
  });


  // NEW: MANUAL END HELPER SESSION
  socket.on("end_helper_session", async (payload) => {
    try {
      const { restaurantId, sessionId } = payload;
      if (!restaurantId || !sessionId) return;

      // Mark session as ended
      await db.collection("helperSessions").doc(sessionId).update({
        status: "ended",
        endedAt: new Date().toISOString()
      });

      // Delete all table assignments linked to this session
      const assignmentsSnap = await db.collection("staffAssignments")
        .where("restaurantId", "==", restaurantId)
        .where("sessionId", "==", sessionId)
        .get();

      const batch = db.batch();
      assignmentsSnap.forEach(doc => batch.delete(doc.ref));
      await batch.commit();

      io.to(restaurantRoomName(restaurantId)).emit("helper_session_ended", { sessionId, autoEnded: false });
      console.log(`🛑 Helper session ${sessionId} manually ended.`);
    } catch (err) {
      console.error("END HELPER ERROR", err);
    }
  });

  // B8 — Customer taps "I've Paid": relay to all staff in the restaurant room
  socket.on("payment_confirmation_request", (payload) => {
    const resId = payload && payload.restaurantId != null ? String(payload.restaurantId).trim() : "";
    if (resId) {
      io.to(restaurantRoomName(resId)).emit("payment_pending", payload);
    }
  });

  // B9 — Staff confirms payment: record in Firestore, mark orders Paid, notify customer
  socket.on("staff_confirm_payment", (payload, actor) => confirmPayment(payload, actor));
});

// ---------------------------------------------------------------------------
// API ROUTES
// ---------------------------------------------------------------------------

// ─── ADMIN DASHBOARD LOGIN ────────────────────────────────────────────
app.post("/api/auth/admin-login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const adminsRef = db.collection('admins');
    const snapshot = await adminsRef
      .where('email', '==', email)
      .where('password', '==', password)
      .get();

    if (snapshot.empty) {
      return res.status(401).json({ error: "Invalid Email or Password" });
    }

    const adminData = snapshot.docs[0].data();

    return res.json({
      ok: true,
      restaurantId: adminData.restaurantId
    });

  } catch (err) {
    console.error("ADMIN LOGIN ERROR:", err);
    return res.status(500).json({ error: "Server error during login" });
  }
});

// ─── ADMIN SIGN-UP ──────────────────────────────────────────────────────
app.post("/api/auth/admin-signup", async (req, res) => {
  try {
    const { restaurantName, email, password } = req.body;

    if (!restaurantName || typeof restaurantName !== "string" || restaurantName.trim() === "") {
      return res.status(400).json({ error: "Restaurant name is required." });
    }
    if (!email || typeof email !== "string" || email.trim() === "") {
      return res.status(400).json({ error: "Email is required." });
    }
    if (!password || typeof password !== "string" || password.trim() === "") {
      return res.status(400).json({ error: "Password is required." });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await db.collection("admins")
      .where("email", "==", normalizedEmail)
      .limit(1)
      .get();

    if (!existing.empty) {
      return res.status(409).json({
        error: "An account with this email already exists. Please sign in instead."
      });
    }

    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    const restaurantId = `RESTO-${suffix}`;

    await db.collection("admins").add({
      restaurantName: restaurantName.trim(),
      email: normalizedEmail,
      password: password,
      restaurantId,
      createdAt: new Date().toISOString(),
    });

    console.log(`✅ New admin registered: ${normalizedEmail} → ${restaurantId}`);

    return res.status(201).json({ ok: true, restaurantId });

  } catch (err) {
    console.error("ADMIN SIGN-UP ERROR:", err);
    return res.status(500).json({ error: "Server error during sign-up. Please try again." });
  }
});

// ─── TENANT VERIFICATION (Kitchen & Staff Device Pairing) ────────────────────
app.get("/api/auth/verify-tenant/:restaurantId", async (req, res) => {
  try {
    const restaurantId = String(req.params.restaurantId ?? "").trim().toUpperCase();

    if (!restaurantId) {
      return res.status(400).json({ error: "restaurantId is required." });
    }

    const snapshot = await db.collection("admins")
      .where("restaurantId", "==", restaurantId)
      .limit(1)
      .get();

    if (snapshot.empty) {
      console.warn(`⚠️  KDS pairing rejected — no restaurant found for ID: ${restaurantId}`);
      return res.status(404).json({
        error: "No restaurant found with that ID. Please check and try again."
      });
    }

    const { restaurantName } = snapshot.docs[0].data();
    console.log(`✅ KDS pairing verified: ${restaurantId} → "${restaurantName}"`);

    return res.json({ ok: true, restaurantName: restaurantName || "My Restaurant" });

  } catch (err) {
    console.error("KDS VERIFY ERROR:", err);
    return res.status(500).json({ error: "Server error during verification. Please try again." });
  }
});

// ─── GOOGLE SIGN-IN ROUTE ──────────────────────────────────────────────
app.post("/api/auth/google-login", async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential || typeof credential !== 'string' || credential.trim() === '') {
      return res.status(400).json({ error: "Google credential is required." });
    }

    let tokenInfo;
    try {
      tokenInfo = await new Promise((resolve, reject) => {
        https.get(`https://oauth2.googleapis.com/tokeninfo?access_token=${credential.trim()}`, (verifyRes) => {
          let data = '';
          verifyRes.on('data', chunk => data += chunk);
          verifyRes.on('end', () => {
            if (verifyRes.statusCode >= 200 && verifyRes.statusCode < 300) {
              try {
                resolve(JSON.parse(data));
              } catch (e) {
                reject(new Error("Invalid JSON from Google"));
              }
            } else {
              reject(new Error("Invalid or expired Google token"));
            }
          });
        }).on('error', reject);
      });
    } catch (verifyErr) {
      console.error("Google token verification failed:", verifyErr.message);
      return res.status(401).json({ error: "Invalid or expired Google token. Please try again." });
    }

    if (!tokenInfo.email) {
      return res.status(401).json({ error: "Could not retrieve email from Google account." });
    }

    const verifiedEmail = tokenInfo.email.toLowerCase();
    console.log(`🔐 Google login attempt for verified email: ${verifiedEmail}`);

    const snapshot = await db.collection('admins')
      .where('email', '==', verifiedEmail)
      .limit(1)
      .get();

    if (snapshot.empty) {
      console.warn(`⚠️  Google login rejected — no admin found for: ${verifiedEmail}`);
      return res.status(401).json({
        error: "No admin account found for this Google email. Please contact your administrator."
      });
    }

    const adminData = snapshot.docs[0].data();
    console.log(`✅ Google login success for: ${verifiedEmail} → restaurantId: ${adminData.restaurantId}`);

    return res.json({
      ok: true,
      restaurantId: adminData.restaurantId,
      restaurantName: adminData.restaurantName || "My Restaurant"
    });

  } catch (err) {
    console.error("GOOGLE LOGIN ROUTE ERROR:", err);
    return res.status(500).json({ error: "Server error during Google authentication." });
  }
});

// ─── ADMIN PROFILE API ──────────────────────────────────────────────────────
app.get("/api/admin/profile/:restaurantId", async (req, res) => {
  try {
    const restaurantId = req.params.restaurantId;
    if (!restaurantId) return res.status(400).json({ error: "Restaurant ID required" });

    const snapshot = await db.collection('admins').where('restaurantId', '==', restaurantId).limit(1).get();

    if (snapshot.empty) {
      return res.status(404).json({ error: "Admin profile not found" });
    }

    const adminDoc = snapshot.docs[0].data();

    return res.json({
      ok: true,
      profile: {
        name: adminDoc.name || "",
        email: adminDoc.email,
        restaurantName: adminDoc.restaurantName,
        phone: adminDoc.phone || "",
        age: adminDoc.age || "",
        gender: adminDoc.gender || "",
        role: adminDoc.role || "Admin",
        profileImage: adminDoc.profileImage || null,
        // ── Extended fields ──
        location: adminDoc.location || "",
        bio: adminDoc.bio || "",
        website: adminDoc.website || "",
        cuisineType: adminDoc.cuisineType || "",
        openingHours: adminDoc.openingHours || "",
      }
    });
  } catch (err) {
    console.error("GET PROFILE ERROR:", err);
    return res.status(500).json({ error: "Server error fetching profile" });
  }
});

app.put("/api/admin/profile/:restaurantId", async (req, res, next) => {
  try {
    const restaurantId = req.params.restaurantId;
    if (!restaurantId) return res.status(400).json({ error: "Restaurant ID required" });

    const updates = req.body;
    const allowedUpdates = {};

    // ── Core fields ──
    if (updates.name !== undefined) allowedUpdates.name = String(updates.name).trim();
    if (updates.restaurantTimezone !== undefined) allowedUpdates.restaurantTimezone = updates.restaurantTimezone;
    if (updates.restaurantName !== undefined) allowedUpdates.restaurantName = String(updates.restaurantName).trim();
    if (updates.phone !== undefined) allowedUpdates.phone = String(updates.phone).trim();
    if (updates.age !== undefined) allowedUpdates.age = updates.age;
    if (updates.gender !== undefined) allowedUpdates.gender = String(updates.gender).trim();
    if (updates.profileImage !== undefined) allowedUpdates.profileImage = String(updates.profileImage).trim();

    // ── Extended profile fields (were being silently dropped before) ──
    if (updates.location !== undefined) allowedUpdates.location = String(updates.location).trim();
    if (updates.bio !== undefined) allowedUpdates.bio = String(updates.bio).trim();
    if (updates.website !== undefined) allowedUpdates.website = String(updates.website).trim();
    if (updates.cuisineType !== undefined) allowedUpdates.cuisineType = String(updates.cuisineType).trim();
    if (updates.openingHours !== undefined) allowedUpdates.openingHours = String(updates.openingHours).trim();

    await db.runTransaction(async tx => {
      const principal = await mediaUploads.fresh(tx, req.principal, 'admin');
      const profile = await profileTarget(tx, principal.restaurantId);
      const tenantRef = db.collection('restaurantTenants').doc(req.principal.restaurantId);
      const tenant = await tx.get(tenantRef);
      const refs = await mediaUploads.attachments(tx, principal, profile.id, [{
        purpose: 'profile-photo', uploadId: updates.profileUploadId, previous: profile.data().profileImage, next: allowedUpdates.profileImage,
      }]);
      await mediaUploads.recordDetachments(tx, principal, 'admins', profile.id, profile.data(), { ...profile.data(), ...allowedUpdates });
      tx.update(profile.ref, allowedUpdates);
      mediaUploads.link(tx, refs);
      if (tenant.exists && allowedUpdates.restaurantName !== undefined) tx.update(tenantRef, {
        restaurantName: allowedUpdates.restaurantName, version: tenant.data().version + 1, updatedAt: new Date()
      });
    });
    return res.json({ ok: true, message: "Profile updated successfully" });
  } catch (err) {
    if (err instanceof SecurityError) return next(err);
    console.error("PUT PROFILE ERROR:", err);
    return res.status(500).json({ error: "Server error updating profile" });
  }
});

app.post("/api/auth/table-login", async (req, res) => {
  try {
    const { restaurantId, tableNumber, name, phone } = req.body ?? {};
    const cleanRestId = String(restaurantId ?? "").trim();
    const cleanTableNum = String(tableNumber ?? "").trim();

    if (!cleanRestId || !cleanTableNum) {
      return res.status(400).json({ error: "restaurantId and tableNumber are required" });
    }

    const customerName = name != null ? String(name).trim() : "";
    const customerPhone = phone != null ? String(phone).trim() : "";

    const sessionsRef = db.collection('tableSessions');
    const snapshot = await sessionsRef
      .where('restaurantId', '==', cleanRestId)
      .where('tableNumber', '==', cleanTableNum)
      .get();

    if (snapshot.empty) {
      const newSession = {
        restaurantId: cleanRestId,
        tableNumber: cleanTableNum,
        hostName: customerName,
        hostPhone: customerPhone,
      };
      await sessionsRef.add(newSession);

      return res.status(201).json({
        isHost: true,
        priority: 1,
        restaurantId: cleanRestId,
        tableNumber: cleanTableNum,
        host: { name: newSession.hostName, phone: newSession.hostPhone },
      });
    }

    const existingSession = snapshot.docs[0].data();
    return res.json({
      isHost: false,
      priority: null,
      restaurantId: cleanRestId,
      tableNumber: cleanTableNum,
      host: { name: existingSession.hostName, phone: existingSession.hostPhone },
    });
  } catch (err) {
    console.error("LOGIN ERROR:", err);
    return res.status(500).json({ error: "Server error" });
  }
});


function emitCommittedOrder({ id, order, notification }) {
  const room = restaurantRoomName(order.restaurantId);
  io.to(room).emit("new_order", formatOrderForReact(id, order));
  if (notification) io.to(room).emit("new_notification", notification);
}
const orderProjectionTask = createBackgroundTask({ name: `Order projection / ${dependencyLabel}`, interval: 5000, check: checkWorkerDatabase, run: () => ordering.drain(emitCommittedOrder) });
scheduleTimeout(() => orderProjectionTask.run(), 0);
scheduleInterval(() => orderProjectionTask.run(), 5000);

app.post("/api/orders", async (req, res, next) => {
  try {
    // 1. Extract the new loyalty fields from the request body
    const {
      restaurantId, tableNumber, items, totalAmount,
      name, phone, orderType,
      pointsRedeemed, discountApplied
    } = req.body ?? {};

    if (!restaurantId || String(restaurantId).trim() === "") return res.status(400).json({ error: "restaurantId is required" });
    if (tableNumber == null) return res.status(400).json({ error: "tableNumber is required" });
    if (!Array.isArray(items)) return res.status(400).json({ error: "items must be an array" });

    const normalizedOrderType = orderType != null && String(orderType).trim() !== "" ? String(orderType).trim() : "dine-in";
    const generatedOrderNumber = `Ord-${Math.floor(1000 + Math.random() * 9000)}`;
    const cleanRestId = String(restaurantId).trim();
    const orderAmount = totalAmount != null ? Number(totalAmount) : 0;

    // 🏦 LOYALTY LEDGER: Calculate & freeze points at order creation time
    // This is the KEY change — points are computed once, server-side, with the rule active RIGHT NOW.
    // They are never recalculated. If the owner changes rules tomorrow, this order's points are untouched.
    let pointsEarned = 0;
    let pointsEarnedRuleSnapshot = null;
    let pointsExpireAt = null;



    // 🏦 LOYALTY LEDGER: Handle FIFO redemption (atomic with order creation)
    // When a customer redeems points, we consume from the OLDEST expiring batches first.
    // This prevents customers from losing points to expiry that they could have spent.
    let redemptionBreakdown = [];
    const ptsToRedeem = pointsRedeemed != null ? Number(pointsRedeemed) : 0;
    const cleanPhone = normalizePhone(phone);

    if (ptsToRedeem > 0 && cleanPhone) {
      try {
        const fifoQueue = await rewardsEngine.buildFifoQueue(db, cleanRestId, cleanPhone);
        const totalAvailable = fifoQueue.reduce((sum, item) => sum + item.available, 0);

        if (ptsToRedeem > totalAvailable) {
          return res.status(400).json({
            error: `Insufficient points. Available: ${totalAvailable}, Requested: ${ptsToRedeem}`
          });
        }

        // FIFO consumption: drain soonest-expiring batches first
        let remaining = ptsToRedeem;
        for (const item of fifoQueue) {
          if (remaining <= 0) break;
          const consume = Math.min(remaining, item.available);
          redemptionBreakdown.push({ sourceOrderId: item.orderId, amount: consume });
          remaining -= consume;
        }
      } catch (redeemErr) {
        console.error("LOYALTY REDEEM QUEUE ERROR (non-blocking):", redeemErr.message);
      }
    }

    const sessionId = req.body.sessionId || null;

    let newOrderData = {
      restaurantId: cleanRestId,
      tableNumber: String(tableNumber),
      sessionId, // 🔑 ties this order to its table "bag" — replaces tableNumber-only grouping
      orderNumber: generatedOrderNumber,
      items: items,
      totalAmount: orderAmount,
      orderType: normalizedOrderType,
      customerName: String(name || ""),
      customerPhone: cleanPhone,
      status: "New",
      prepTime: 0,
      readyItemNames: [],
      // Existing loyalty fields (kept for backward compatibility)
      pointsRedeemed: ptsToRedeem,
      discountApplied: discountApplied != null ? Number(discountApplied) : 0,
      // 🏦 LOYALTY LEDGER: Frozen earn data — written once, never changed
      pointsEarned: pointsEarned,
      pointsEarnedRuleSnapshot: pointsEarnedRuleSnapshot,
      pointsExpireAt: pointsExpireAt,
      pointsRedeemedFromThis: 0, // Starts at 0, incremented atomically during FIFO redemption
      pointsRedeemedBreakdown: redemptionBreakdown, // Full audit trail of which source orders were consumed
      receivedAt: new Date().toISOString()
    };

    // 🏦 LOYALTY LEDGER: Atomic batch — order creation + FIFO source order updates
    // If redemption happened, we use a Firestore batch so the order and all source
    // order updates happen atomically. No partial states possible.
    let docId;
    let replayed = false;
    if (redemptionBreakdown.length > 0) {
      const batch = db.batch();
      const orderRef = db.collection('orders').doc();
      batch.set(orderRef, { ...newOrderData, [HISTORY_INDEX_FIELD]: historyMetadata(newOrderData) });

      for (const entry of redemptionBreakdown) {
        batch.update(db.collection('orders').doc(entry.sourceOrderId), {
          pointsRedeemedFromThis: admin.firestore.FieldValue.increment(entry.amount)
        });
      }

      await batch.commit();
      docId = orderRef.id;
    } else {
      const committed = await ordering.create(req.body, req.principal);
      docId = committed.id; newOrderData = committed.order; replayed = committed.replayed;
    }

    const formattedOrder = formatOrderForReact(docId, newOrderData);

    const room = restaurantRoomName(formattedOrder.restaurantId);
    // Commit succeeds independently of transport. Durable dispatcher also retries
    // pending intent on startup/interval; recipients still use current authorization.
    try { await ordering.dispatch(docId, emitCommittedOrder); }
    catch { console.error('Order projection pending recovery'); }
    if (replayed) return res.status(200).json(formattedOrder);

    return res.status(201).json(formattedOrder);
  } catch (err) {
    if (err instanceof require("./security").SecurityError) return next(err);
    console.error("🚨 FIREBASE ERROR DURING ORDER CREATION:", err);
    return res.status(500).json({ error: "Failed to create order" });
  }
});








async function publishKitchen(row) {
  const room = io.to(restaurantRoomName(row.restaurantId));
  const locator = { _id: row.orderId, restaurantId: row.restaurantId };
  const audience = { staff: !row.staffDelivered, guestIds: row.guestIds };
  const sends = [];
  if (audience.staff) sends.push(room.emit("kitchen_updated", locator, { guestIds: [] }));
  if (audience.staff || audience.guestIds.length) {
    if (row.operation === 'start' || row.operation === 'ready') {
      sends.push(room.emit("order_updated", { ...locator, status: row.status, preparationEvent: row.eventId }, audience));
    }
    if (row.completedLine) {
      sends.push(room.emit("item_ready", { orderId: row.orderId, restaurantId: row.restaurantId,
        lineId: row.completedLine.lineId, eventId: row.eventId }, audience));
    }
  }
  const outcomes = (await Promise.all(sends)).flat();
  return {
    staffDelivered: !outcomes.some(outcome => !outcome.guestId && outcome.retryable),
    deliveredGuests: outcomes.filter(outcome => outcome.guestId && outcome.completed).map(outcome => outcome.guestId),
  };
}
const kitchenProjectionTask = createBackgroundTask({ name: `Kitchen projection / ${dependencyLabel}`, interval: 5000,
  check: checkWorkerDatabase, run: () => kitchen.drain(publishKitchen) });
scheduleTimeout(() => kitchenProjectionTask.run(), 0);
scheduleInterval(() => kitchenProjectionTask.run(), 5000);

async function dispatchKitchen(committed) {
  if (!committed.eventId) return;
  try { await kitchen.dispatch(committed.eventId, publishKitchen); }
  catch { console.error('Kitchen projection pending recovery'); }
}

app.patch("/api/orders/:id/status", httpSecurity.wrap(async (req, res) => {
  const committed = await kitchen.legacyStatus(req.params.id, req.body, req.principal);
  await dispatchKitchen(committed);
  res.json(formatOrderForReact(req.params.id, committed.order));
}));

app.post("/api/orders/:id/preparation", httpSecurity.wrap(async (req, res) => {
  const committed = await kitchen.execute(req.params.id, req.body, req.principal);
  await dispatchKitchen(committed);
  res.json(committed.result);
}));

app.get("/api/orders/:id/preparation/commands/:commandId", httpSecurity.wrap(async (req, res) => {
  res.json(await kitchen.recover(req.params.id, req.params.commandId, req.principal));
}));

app.get("/api/tables/active/:restId", billView(async (tx, actor, scope) => {
  const restId = actor.restaurantId;
  const snapshot = await tx.get(db.collection('orders')
    .where('restaurantId', '==', restId)
    .where('status', 'in', ACTIVE_ORDER_STATUSES)
    .limit(100));
  const parents = new Map();
  async function activeParent(id) {
    if (!isIdentifier(id)) return null;
    if (parents.has(id)) return parents.get(id);
    const sitting = (await tx.get(db.collection('tableSessions').doc(identifier(id)))).data();
    let parent = null;
    if (sitting?.restaurantId === restId && sitting.status === 'active' && isIdentifier(sitting.tableDocId) && (!scope || scope.ids.has(sitting.tableDocId))) {
      const table = (await tx.get(db.collection('tables').doc(identifier(sitting.tableDocId)))).data();
      if (table?.restaurantId === restId && !table.disabled && !table.deletedAt) {
        let activeId = table.activeSessionId;
        if (!activeId) {
          const active = await tx.get(db.collection('tableSessions').where('restaurantId', '==', restId)
            .where('tableDocId', '==', sitting.tableDocId).where('status', '==', 'active').limit(2));
          if (active.size === 1) activeId = active.docs[0].id;
        }
        if (activeId === id) parent = { sitting, table };
      }
    }
    parents.set(id, parent);
    return parent;
  }

  const tableGroups = Object.create(null);

  for (const doc of snapshot.docs) {
    const order = formatOrderForReact(doc.id, doc.data());
    // Current floor occupancy is a projection of the active sitting, not all
    // unpaid history sharing a display name. History remains in orders/reports.
    if (!order.sessionId) continue;
    const parent = await activeParent(order.sessionId);
    if (!parent) continue;
    const { sitting, table } = parent;
    if (billRowKind(doc.data(), restId, order.sessionId, sitting, sitting.tableDocId) !== 'order') continue;
    const tNum = table.tableName;

    if (!tableGroups[sitting.tableDocId]) {
      tableGroups[sitting.tableDocId] = {
        tableNumber: tNum,
        tableDocId: sitting.tableDocId, sessionId: order.sessionId,
        tableTotalAmount: 0,
        orders: [],
        items: [],
        lastOrderAt: order.receivedAt
      };
    }

    tableGroups[sitting.tableDocId].tableTotalAmount += order.totalAmount;
    tableGroups[sitting.tableDocId].orders.push(order);
    tableGroups[sitting.tableDocId].items.push(...order.items);

    if (new Date(order.receivedAt) > new Date(tableGroups[sitting.tableDocId].lastOrderAt)) {
      tableGroups[sitting.tableDocId].lastOrderAt = order.receivedAt;
    }
  }

  const rows = Object.values(tableGroups).sort((a, b) => a.tableNumber.localeCompare(b.tableNumber));
  // 🏦 Attach any pending (unconsumed) LP redemption discount to each table
  const redemptionSnapshot = await tx.get(db.collection('orders')
    .where('restaurantId', '==', restId)
    .where('status', '==', 'Redeemed'));

  redemptionSnapshot.forEach(doc => {
    const d = doc.data();
    if (d.consumed) return;
    const group = rows.find(row => row.sessionId === d.sessionId);
    if (group && orderInSitting(d, restId, group.sessionId, parents.get(group.sessionId).sitting, group.tableDocId)) {
      group.pendingDiscount = (group.pendingDiscount || 0) + (Number(d.discountApplied) || 0);
      group.pendingPointsRedeemed = (group.pendingPointsRedeemed || 0) + (Number(d.pointsRedeemed) || 0);
    }
  });

  return { ok: true, restaurantId: restId, activeStatuses: ACTIVE_ORDER_STATUSES, tables: rows };
}));

// ─── DEDICATED KITCHEN HISTORY ROUTE ─────────────────────────────────────
function kitchenPage(view) {
  return httpSecurity.wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (view !== 'history') {
      return res.json(await kitchenReads.readPage(view, req.params.restId, req.principal, req.query));
    }
    const cancelled = new AbortController();
    const close = () => cancelled.abort();
    res.once('close', close);
    try {
      if (res.destroyed) return;
      const page = await kitchenReads.readPage(view, req.params.restId, req.principal, req.query,
        { signal: cancelled.signal });
      if (!cancelled.signal.aborted) res.json(page);
    } catch (error) {
      if (cancelled.signal.aborted) return;
      if (!(error instanceof SecurityError) || error.code !== 'KITCHEN_HISTORY_BUSY') throw error;
      res.set('Retry-After', '1').status(429).json({ ok: false, code: error.code, error: error.message });
    } finally {
      res.removeListener('close', close);
    }
  });
}
app.get('/api/kitchen/:restId/active', kitchenPage('active'));
app.get('/api/kitchen/:restId/history', kitchenPage('history'));

app.get("/api/orders/history/:restId", httpSecurity.wrap(async (req, res) => {
  const { historyDocuments } = require('./order-history');
  const result = await db.runTransaction(async tx => {
    const principal = await security.revalidate(tx, req.principal);
    requireCapability(principal, 'order.read');
    httpSecurity.resources.tenantClaims([req.params], principal);
    const scope = await httpSecurity.resources.assignmentScope(principal, ref => tx.get(ref));
    const kitchenView = req.query.view === 'kitchen';
    if (kitchenView && req.query.orderId !== undefined) {
      requireCapability(principal, 'kitchen.update');
      const id = identifier(req.query.orderId);
      const read = ref => tx.get(ref);
      const order = await httpSecurity.resources.owned('orders', id, principal, read);
      await httpSecurity.resources.orderReadScope(order, principal, read);
      return { principal, docs: [await read(db.collection('orders').doc(id))] };
    }
    const docs = await historyDocuments(db, tx, principal, scope, kitchenView);
    return { principal, docs };
  }, { readOnly: true });

  // Use the same role snapshot for field projection and row authorization.
  req.principal = result.principal;
  const orders = result.docs.map(doc => formatOrderForReact(doc.id, doc.data()));
  orders.sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime());
  return res.json({ ok: true, orders });
}));

// ─── LOYALTY HISTORY (OPTIMIZED FOR CUSTOMER) ────────────────────────
app.get("/api/loyalty/history/:restId/:phone", async (req, res) => {
  try {
    const restId = String(req.params.restId ?? "").trim();
    const phone = normalizePhone(req.params.phone);

    if (!restId || !phone) return res.status(400).json({ error: "restId and phone required" });

    // Enterprise Security: Tenant isolation + Input sanitization + Status filtering
    const snapshot = await db.collection('orders')
      .where('restaurantId', '==', restId)
      .where('customerPhone', '==', phone)
      .where('status', 'in', ['Paid', 'Completed'])
      .get();

    const orders = [];
    snapshot.forEach(doc => orders.push(formatOrderForReact(doc.id, doc.data())));

    return res.json({ ok: true, orders });
  } catch (err) {
    console.error("🚨 FIREBASE ERROR FETCHING LOYALTY HISTORY:", err);
    return res.status(500).json({ ok: false, error: "Failed to fetch loyalty history" });
  }
});

// ─── LIVE ORDERS MANAGEMENT API (Full Sync for Frontend Dashboard) ──────
app.get("/api/orders/:restId", async (req, res) => {
  try {
    const { restId } = req.params;
    if (!restId || restId === 'undefined') return res.status(400).json({ error: "restId is required" });

    const snapshot = await db.collection("orders").where("restaurantId", "==", restId).get();

    let data = [];
    snapshot.forEach(doc => {
      const docData = doc.data();

      let mappedStatus = "On Process";
      let dbStatus = docData.status || "";
      if (dbStatus === "Paid" || dbStatus === "Completed") mappedStatus = "Completed";
      if (dbStatus === "Cancelled" || dbStatus === "Canceled") mappedStatus = "Cancelled";

      let dateObj = new Date();
      if (docData.receivedAt) {
        const parsed = new Date(docData.receivedAt);
        if (!isNaN(parsed.getTime())) dateObj = parsed;
      }
      const dateStr = dateObj.toISOString().split('T')[0];
      const timeStr = dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

      let itemsSummary = "Custom Order";
      if (Array.isArray(docData.items) && docData.items.length > 0) {
        const firstItem = docData.items[0];
        if (firstItem) {
          const itemName = firstItem.name || "Item";
          const itemQty = firstItem.quantity || 1;
          itemsSummary = `${itemName} ×${itemQty}`;
          if (docData.items.length > 1) itemsSummary += ` (+${docData.items.length - 1} more)`;
        }
      }

      const totalQty = Array.isArray(docData.items)
        ? docData.items.reduce((sum, item) => sum + ((item && item.quantity) || 1), 0)
        : 1;

      let uiType = "Dine-In";
      const rawType = (docData.orderType || "").toLowerCase();
      if (rawType.includes("takeaway") || rawType.includes("pickup")) uiType = "Takeaway";
      if (rawType.includes("online") || rawType.includes("delivery")) uiType = "Online";

      data.push({
        id: docData.orderNumber || doc.id.substring(0, 8),   // ✅ was: doc.id.substring(0, 8)
        date: dateStr,
        time: timeStr,
        customer: docData.customerName || docData.customerPhone || "Walk-in Guest",
        orderType: uiType,
        items: itemsSummary,
        qty: totalQty,
        amount: Number(docData.totalAmount) || 0,
        status: mappedStatus,
        _rawDate: dateObj.getTime()
      });
    });

    data.sort((a, b) => b._rawDate - a._rawDate);
    data.forEach(o => delete o._rawDate);

    res.json({
      ok: true,
      orders: data,
      total: data.length
    });
  } catch (error) {
    console.error("🚨 ERROR FETCHING LIVE ORDERS:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// ─── DASHBOARD STATS ROUTE ──────────────────────────────────────────────
app.get("/api/dashboard-stats/:restId", async (req, res) => {
  try {
    const restId = String(req.params.restId ?? "").trim();
    const period = req.query.trendingPeriod || 'This Week';
    const revenuePeriod = req.query.revenuePeriod || '6 Months';
    const donutPeriod = req.query.donutPeriod || 'This Month';
    const ordersPeriod = req.query.ordersPeriod || 'This Week';
    const orderTypesPeriod = req.query.orderTypesPeriod || 'This Month';

    if (!restId) return res.status(400).json({ error: "restId is required" });

    let cutoffDate = new Date();
    let monthsToSubtract = 6;
    if (revenuePeriod === 'Year') monthsToSubtract = 12;
    else if (revenuePeriod === '3 Months') monthsToSubtract = 3;
    cutoffDate.setMonth(cutoffDate.getMonth() - monthsToSubtract);
    cutoffDate.setDate(1);
    cutoffDate.setHours(0, 0, 0, 0);

    const [catSnapshot, menuSnapshot, snapshot] = await Promise.all([
      db.collection("categories").where("restaurantId", "==", restId).get(),
      db.collection("menuItems").where("restaurantId", "==", restId).get(),
      db.collection('orders')
        .where('restaurantId', '==', restId)
        .get()
    ]);

    const categoryMap = {};
    catSnapshot.forEach(doc => { categoryMap[doc.id] = doc.data().name || "Others"; });

    const activeMenuMap = {};
    menuSnapshot.forEach(doc => { activeMenuMap[doc.id] = doc.data(); });

    // JS-side cutoff filter — bypasses composite index requirement
    const allOrderDocs = [];
    snapshot.forEach(doc => {
      const d = doc.data();
      const orderDate = d.receivedAt ? new Date(d.receivedAt) : null;
      if (orderDate && orderDate >= cutoffDate) {
        allOrderDocs.push({ id: doc.id, data: d });
      }
    });

    const now = new Date();

    const chartData = [];
    if (revenuePeriod === 'This Week') {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const currentDay = now.getDay();
      const dist = currentDay === 0 ? -6 : 1 - currentDay;
      for (let i = 0; i < 7; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dist + i);
        chartData.push({ month: days[d.getDay()], year: d.getFullYear(), matchMonth: d.getMonth(), matchDate: d.getDate(), income: 0, expense: 0 });
      }
    } else if (revenuePeriod === 'A Month') {
      for (let i = 1; i <= 4; i++) {
        chartData.push({ month: `Wk ${i}`, year: now.getFullYear(), matchMonth: now.getMonth(), matchWeek: i, income: 0, expense: 0 });
      }
    } else {
      let numMonths = 6;
      if (revenuePeriod === '3 Months') numMonths = 3;
      if (revenuePeriod === 'Year') numMonths = 12;
      for (let i = numMonths - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        chartData.push({ month: d.toLocaleString('default', { month: 'short' }), year: d.getFullYear(), matchMonth: d.getMonth(), income: 0, expense: 0 });
      }
    }

    const ordersChartData = [];
    if (ordersPeriod === 'This Week' || ordersPeriod === 'Last Week') {
      const offset = ordersPeriod === 'Last Week' ? -7 : 0;
      const currentDay = now.getDay();
      const dist = currentDay === 0 ? -6 : 1 - currentDay;
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      for (let i = 0; i < 7; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dist + offset + i);
        ordersChartData.push({ label: days[d.getDay()], year: d.getFullYear(), matchMonth: d.getMonth(), matchDate: d.getDate(), count: 0 });
      }
    } else if (ordersPeriod === 'This Month') {
      for (let i = 1; i <= 4; i++) {
        ordersChartData.push({ label: `Wk ${i}`, year: now.getFullYear(), matchMonth: now.getMonth(), matchWeek: i, count: 0 });
      }
    }

    const getBoundaries = (type) => {
      let start, end;
      if (type === 'This Month') {
        start = new Date(now.getFullYear(), now.getMonth(), 1); end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      } else if (type === 'This Week') {
        const currentDay = now.getDay(); const dist = currentDay === 0 ? -6 : 1 - currentDay;
        start = new Date(now); start.setDate(now.getDate() + dist); start.setHours(0, 0, 0, 0);
        end = new Date(start); end.setDate(end.getDate() + 7);
      } else if (type === 'Last Week') {
        const currentDay = now.getDay(); const dist = currentDay === 0 ? -6 : 1 - currentDay;
        start = new Date(now); start.setDate(now.getDate() + dist - 7); start.setHours(0, 0, 0, 0);
        end = new Date(start); end.setDate(end.getDate() + 7);
      } else if (type === '6 Months') {
        start = new Date(now.getFullYear(), now.getMonth() - 5, 1); end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      } else if (type === 'Year') {
        start = new Date(now.getFullYear(), now.getMonth() - 11, 1); end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      } else {
        start = new Date(0); end = new Date(now.getFullYear() + 1, 0, 1);
      }
      return { start, end };
    };

    const donutBounds = getBoundaries(donutPeriod);
    const trendingBounds = getBoundaries(period);
    const orderTypesBounds = getBoundaries(orderTypesPeriod);

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    let totalRevenue = 0;
    const uniqueCustomers = new Set();
    const itemAggregator = {};

    let todayOrders = 0, yesterdayOrders = 0;
    let todayRevenue = 0, yesterdayRevenue = 0;
    const todayCustomers = new Set(), yesterdayCustomers = new Set();

    const donutCategoryCount = {};
    const orderTypesCount = { "Dine-In": 0, "Takeaway": 0, "Online": 0 };
    let orderTypesTotal = 0;

    const allOrdersList = [];

    allOrderDocs.forEach(({ id, data }) => {
      const orderDate = new Date(data.receivedAt || new Date());

      allOrdersList.push({ id, ...data, orderDate });

      const status = data.status || "";
      if (status !== 'Paid' && status !== 'Completed') {
        return;
      }

      const orderAmount = data.totalAmount ? Number(data.totalAmount) : 0;
      totalRevenue += orderAmount;

      let customerId = id;
      if (data.customerPhone && data.customerPhone !== "0000000000") customerId = data.customerPhone;
      else if (data.customerName && data.customerName !== "Walk-in Guest") customerId = data.customerName;
      uniqueCustomers.add(customerId);

      if (revenuePeriod === 'This Week') {
        const matchingDay = chartData.find(m => m.matchDate === orderDate.getDate() && m.matchMonth === orderDate.getMonth() && m.year === orderDate.getFullYear());
        if (matchingDay) matchingDay.income += orderAmount;
      } else if (revenuePeriod === 'A Month') {
        if (orderDate.getMonth() === now.getMonth() && orderDate.getFullYear() === now.getFullYear()) {
          const date = orderDate.getDate();
          let week = 1; if (date > 7 && date <= 14) week = 2; else if (date > 14 && date <= 21) week = 3; else if (date > 21) week = 4;
          const matchingWeek = chartData.find(m => m.matchWeek === week);
          if (matchingWeek) matchingWeek.income += orderAmount;
        }
      } else {
        const matchingMonth = chartData.find(m => m.year === orderDate.getFullYear() && m.matchMonth === orderDate.getMonth());
        if (matchingMonth) matchingMonth.income += orderAmount;
      }

      if (ordersPeriod === 'This Week' || ordersPeriod === 'Last Week') {
        const matchingDay = ordersChartData.find(m => m.matchDate === orderDate.getDate() && m.matchMonth === orderDate.getMonth() && m.year === orderDate.getFullYear());
        if (matchingDay) matchingDay.count++;
      } else if (ordersPeriod === 'This Month') {
        if (orderDate.getMonth() === now.getMonth() && orderDate.getFullYear() === now.getFullYear()) {
          const date = orderDate.getDate();
          let week = 1; if (date > 7 && date <= 14) week = 2; else if (date > 14 && date <= 21) week = 3; else if (date > 21) week = 4;
          const matchingWeek = ordersChartData.find(m => m.matchWeek === week);
          if (matchingWeek) matchingWeek.count++;
        }
      }

      if (orderDate >= orderTypesBounds.start && orderDate < orderTypesBounds.end) {
        const oType = String(data.orderType || "dine-in").trim().toLowerCase();
        if (oType === 'takeaway' || oType === 'pickup') orderTypesCount["Takeaway"]++;
        else if (oType === 'online' || oType === 'delivery') orderTypesCount["Online"]++;
        else orderTypesCount["Dine-In"]++;
        orderTypesTotal++;
      }

      if (orderDate >= todayStart) {
        todayOrders++; todayRevenue += orderAmount; todayCustomers.add(customerId);
      } else if (orderDate >= yesterdayStart && orderDate < todayStart) {
        yesterdayOrders++; yesterdayRevenue += orderAmount; yesterdayCustomers.add(customerId);
      }

      if (Array.isArray(data.items)) {
        data.items.forEach(item => {
          const qty = item.quantity || 1;
          const itemId = item.id;
          const normalizedName = String(item.name).trim().toLowerCase();

          let catName = "Others";
          let menuItemData = activeMenuMap[itemId] || Object.values(activeMenuMap).find(m => String(m.name).trim().toLowerCase() === normalizedName);
          if (menuItemData && menuItemData.category && categoryMap[menuItemData.category]) {
            catName = categoryMap[menuItemData.category];
          }

          if (orderDate >= donutBounds.start && orderDate < donutBounds.end) {
            donutCategoryCount[catName] = (donutCategoryCount[catName] || 0) + qty;
          }

          if (orderDate >= trendingBounds.start && orderDate < trendingBounds.end && menuItemData) {
            if (!itemAggregator[normalizedName]) {
              itemAggregator[normalizedName] = {
                title: menuItemData.name || item.name, cat: catName, price: `₹${item.price}`,
                img: menuItemData.imageUrl || menuItemData.image || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=160&h=100&fit=crop",
                rating: 4.8, reviews: 0, qty: 0
              };
            }
            itemAggregator[normalizedName].qty += qty;
            itemAggregator[normalizedName].reviews += 1;
          }
        });
      }
    });

    const trendingMenus = Object.values(itemAggregator).sort((a, b) => b.qty - a.qty).slice(0, 5);

    let topCategories = [];
    const sortedCats = Object.entries(donutCategoryCount).sort((a, b) => b[1] - a[1]);
    if (sortedCats.length > 0) {
      const colors = ["#F97316", "#fed7aa", "#333333", "#D1D5DB"];
      const top4 = sortedCats.slice(0, 4);
      let top4Sum = top4.reduce((sum, [_, count]) => sum + count, 0);
      topCategories = top4.map(([label, count], i) => ({ label, pct: Math.round((count / top4Sum) * 100), color: colors[i % colors.length] }));
      const totalPct = topCategories.reduce((sum, cat) => sum + cat.pct, 0);
      if (totalPct !== 100 && topCategories.length > 0) topCategories[0].pct += (100 - totalPct);
    }

    const orderTypesData = [
      { label: "Dine-In", count: orderTypesCount["Dine-In"], pct: orderTypesTotal > 0 ? Math.round((orderTypesCount["Dine-In"] / orderTypesTotal) * 100) : 0 },
      { label: "Takeaway", count: orderTypesCount["Takeaway"], pct: orderTypesTotal > 0 ? Math.round((orderTypesCount["Takeaway"] / orderTypesTotal) * 100) : 0 },
      { label: "Online", count: orderTypesCount["Online"], pct: orderTypesTotal > 0 ? Math.round((orderTypesCount["Online"] / orderTypesTotal) * 100) : 0 }
    ];

    const recentOrdersData = allOrdersList
      .sort((a, b) => b.orderDate - a.orderDate)
      .slice(0, 5)
      .map(o => {
        const firstItem = Array.isArray(o.items) && o.items.length > 0 ? o.items[0] : null;
        let menuName = "Custom Order";
        let catName = "Various";
        let img = "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=160&h=100&fit=crop";

        if (firstItem) {
          menuName = firstItem.name || "Custom Order";
          let menuItemData = activeMenuMap[firstItem.id] || Object.values(activeMenuMap).find(m => String(m.name).trim().toLowerCase() === String(menuName).trim().toLowerCase());
          if (menuItemData) {
            img = menuItemData.imageUrl || menuItemData.image || img;
            if (menuItemData.category && categoryMap[menuItemData.category]) {
              catName = categoryMap[menuItemData.category];
            }
          }
          if (o.items.length > 1) {
            menuName += ` (+${o.items.length - 1} more)`;
          }
        }

        const totalQty = Array.isArray(o.items) ? o.items.reduce((sum, item) => sum + (item.quantity || 1), 0) : 0;

        return {
          id: o.orderNumber || o.id.substring(0, 8),
          menu: menuName, cat: catName, qty: totalQty,
          amount: `₹${o.totalAmount || 0}`,
          customer: (o.customerName && o.customerName !== 'Walk-in Guest') ? o.customerName : (o.customerPhone || 'Walk-in Guest'),
          status: o.status || 'Received',
          img: img
        };
      });

    const reviewsSnapshot = await db.collection("reviews").where("restaurantId", "==", restId).get();
    const allReviews = [];
    reviewsSnapshot.forEach(doc => { allReviews.push(doc.data()); });

    const recentReviewsData = allReviews
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 3)
      .map(r => ({
        title: r.title || r.itemName || "Customer Review",
        rating: Number(r.rating) || 5,
        img: r.img || r.image || "https://images.unsplash.com/photo-1555949258-eb67b1ef0ceb?w=200&h=130&fit=crop",
        text: r.text || r.comment || "Great food and amazing service!",
        author: r.author || r.customerName || "Valued Customer",
        date: r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : "Recently"
      }));

    const calcDelta = (today, yesterday) => yesterday === 0 ? (today > 0 ? 100 : 0) : ((today - yesterday) / yesterday) * 100;
    chartData.forEach(m => m.expense = m.income > 0 ? m.income * 0.65 : 0);

    return res.json({
      ok: true,
      totalOrders: snapshot.size,
      totalCustomers: uniqueCustomers.size,
      totalRevenue: totalRevenue,
      trendingMenus: trendingMenus,
      revenueChartData: chartData,
      topCategories: topCategories,
      ordersChartData: ordersChartData,
      orderTypesData: orderTypesData,
      recentOrders: recentOrdersData,
      customerReviews: recentReviewsData,
      deltas: {
        orders: { value: Math.abs(calcDelta(todayOrders, yesterdayOrders)).toFixed(2) + "%", positive: calcDelta(todayOrders, yesterdayOrders) >= 0 },
        customers: { value: Math.abs(calcDelta(todayCustomers.size, yesterdayCustomers.size)).toFixed(2) + "%", positive: calcDelta(todayCustomers.size, yesterdayCustomers.size) >= 0 },
        revenue: { value: Math.abs(calcDelta(todayRevenue, yesterdayRevenue)).toFixed(2) + "%", positive: calcDelta(todayRevenue, yesterdayRevenue) >= 0 }
      }
    });

  } catch (err) {
    console.error("🚨 FIREBASE ERROR FETCHING STATS:", err);
    return res.status(500).json({ ok: false, error: "Failed to fetch dashboard stats" });
  }
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", provider: "Firebase Admin SDK" });
});

// ===========================================================================
// 🖼️  GENERIC IMAGE UPLOAD UTILITY — NO DB WRITE (PHASE 3.4)
// Purpose: Upload any image (e.g. bill logo) to Cloudinary WITHOUT creating
//          any Firestore document. Fixes cross-collection data leak where
//          InvoiceDetailsTab was reusing the menu POST route and accidentally
//          creating blank menuItem documents on every logo upload.
// ===========================================================================
app.post("/api/upload/image/:restId", upload.single('image'), httpSecurity.wrap(async (req, res) => {
  const { purpose, commandId } = req.body;
  if (!Object.hasOwn(imagePurposes, purpose) || !req.file || Object.keys(req.body).some(key => !['purpose', 'commandId'].includes(key))) {
    fail(400, 'INVALID_INPUT', 'Choose a supported image purpose and file');
  }
  const actor = req.principal;
  const { capability } = imagePurposes[purpose];
  requireCapability(actor, capability);
  const profile = purpose === 'profile-photo';
  const target = profile ? await db.runTransaction(async tx => (await profileTarget(tx, actor.restaurantId)).id) : actor.restaurantId;
  const result = await mediaUploads.run({ actor, purpose, target, commandId, capability, files: { image: req.file },
    async check(tx, principal) {
      if (profile && (await profileTarget(tx, principal.restaurantId)).id !== target) fail(409, 'UPLOAD_TARGET_CHANGED', 'Profile changed during upload');
    },
  });
  res.json(result);
}));
// ===========================================================================

// ===========================================================================
// 🍽️ MENU MANAGEMENT SECURE CRUD API ENDPOINTS (PHASE 3.3)
// ===========================================================================

app.get("/api/menu/:restId", async (req, res) => {
  try {
    const snapshot = await db.collection("menuItems").where("restaurantId", "==", req.params.restId).get();
    const items = [];
    snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
    res.json({ ok: true, items });
  } catch (err) {
    console.error("GET MENU ERROR:", err);
    res.status(500).json({ error: "Failed to fetch menu items" });
  }
});

function menuMediaFields(req) {
  return Object.fromEntries(['image', 'model'].flatMap(name => req.files?.[name]?.[0] ? [[name, req.files[name][0]]] : []));
}

app.post("/api/menu/:restId", upload.fields([{ name: 'image', maxCount: 1 }, { name: 'model', maxCount: 1 }]), httpSecurity.wrap(async (req, res) => {
  const { commandId, ...body } = req.body;
  const actor = req.principal, restId = actor.restaurantId, files = menuMediaFields(req);
  const docRef = commandId ? db.collection('menuItems').doc(mediaUploads.menuTarget(actor, commandId)) : db.collection('menuItems').doc();
  let ingredients = [];
  if (body.ingredients) { try { ingredients = JSON.parse(body.ingredients); } catch { /* Retain the existing empty default. */ } }
  const newItem = {
    restaurantId: restId, name: body.name || '', category: body.category || '', isVeg: body.dietary === 'veg',
    weight: body.weight || '', price: body.price ? '\u20b9' + body.price : '\u20b90', description: body.description || '',
    inStock: body.inStock === 'true', imageUrl: 'https://via.placeholder.com/160', modelUrl: '',
    ingredients, rating: 0, createdAt: new Date().toISOString(),
  };
  async function check(tx, principal) {
    if (body.category) await httpSecurity.resources.owned('categories', body.category, principal, ref => tx.get(ref));
  }
  function commit(tx, _target, urls) {
    const item = { ...newItem, ...(urls.image ? { imageUrl: urls.image } : {}), ...(urls.model ? { modelUrl: urls.model } : {}) };
    tx.create(docRef, item);
    return { ok: true, item: { id: docRef.id, ...item } };
  }
  const options = { actor, capability: 'catalog.manage', purpose: 'menu-create', target: docRef.id, commandId,
    files, intent: Object.entries(body).sort(), check, commit };
  const result = Object.keys(files).length || commandId ? await mediaUploads.run(options) : await db.runTransaction(async tx => {
    await check(tx, await mediaUploads.fresh(tx, actor, 'catalog.manage'));
    return commit(tx, null, {});
  });
  res.status(201).json(result);
}));

app.put("/api/menu/:restId/:itemId", upload.fields([{ name: 'image', maxCount: 1 }, { name: 'model', maxCount: 1 }]), httpSecurity.wrap(async (req, res) => {
  const actor = req.principal, { itemId } = req.params, { commandId, restaurantId, ...updateData } = req.body;
  const files = menuMediaFields(req);
  if (updateData.dietary) { updateData.isVeg = updateData.dietary === 'veg'; delete updateData.dietary; }
  if (updateData.price && !updateData.price.includes('\u20b9')) updateData.price = '\u20b9' + updateData.price;
  if (updateData.inStock !== undefined) updateData.inStock = updateData.inStock === 'true' || updateData.inStock === true;
  if (updateData.ingredients) { try { updateData.ingredients = JSON.parse(updateData.ingredients); } catch { /* Preserve existing metadata compatibility. */ } }
  async function check(tx, principal) {
    const item = await httpSecurity.resources.owned('menuItems', itemId, principal, ref => tx.get(ref));
    if (updateData.category) await httpSecurity.resources.owned('categories', updateData.category, principal, ref => tx.get(ref));
    for (const field of ['imageUrl', 'modelUrl']) {
      if (updateData[field] && updateData[field] !== item[field]) fail(409, 'UPLOAD_REFERENCE_REQUIRED', 'Select media through the authorized upload form');
    }
    return item;
  }
  async function commit(tx, item, urls) {
    const changes = { ...updateData, ...(urls.image ? { imageUrl: urls.image } : {}), ...(urls.model ? { modelUrl: urls.model } : {}) };
    await mediaUploads.recordDetachments(tx, actor, 'menuItems', itemId, item, { ...item, ...changes });
    tx.update(db.collection('menuItems').doc(itemId), changes);
    return { ok: true };
  }
  const result = Object.keys(files).length ? await mediaUploads.run({ actor, capability: 'catalog.manage',
    purpose: 'menu-update', target: itemId, commandId, files, intent: Object.entries(updateData).sort(), check, commit,
  }) : await db.runTransaction(async tx => {
    const item = await check(tx, await mediaUploads.fresh(tx, actor, 'catalog.manage'));
    return commit(tx, item, {});
  });
  io.to(restaurantRoomName(actor.restaurantId)).emit("menu_updated");
  res.json(result);
}));

async function revalidateCatalogWriter(tx, req) {
  const actor = req.principal;
  const current = await security.revalidate(tx, actor);
  if (current.kind !== 'staff' || current.userId !== actor.userId ||
      current.membershipId !== actor.membershipId || current.restaurantId !== actor.restaurantId) {
    fail(403, 'FORBIDDEN', 'Access denied');
  }
  requireCapability(current, 'catalog.manage');
  httpSecurity.resources.tenantClaims([req.params, req.body, req.query], current);
  return current;
}

function deleteCatalogRecord(collection, idParam) {
  return httpSecurity.wrap(async (req, res) => {
    const ref = db.collection(collection).doc(identifier(req.params[idParam]));
    const restaurantId = await db.runTransaction(async tx => {
      const current = await revalidateCatalogWriter(tx, req);
      const existing = await httpSecurity.resources.owned(collection, ref.id, current, target => tx.get(target));
      if (collection === 'menuItems') await mediaUploads.recordDetachments(tx, current, collection, ref.id, existing, {});
      tx.delete(ref);
      return current.restaurantId;
    });
    io.to(restaurantRoomName(restaurantId)).emit('menu_updated');
    res.json({ ok: true });
  });
}

app.delete("/api/menu/:restId/:itemId", deleteCatalogRecord('menuItems', 'itemId'));

// ===========================================================================
// 📂 CATEGORY MANAGEMENT
// ===========================================================================

app.get("/api/categories/:restId", async (req, res) => {
  try {
    const snapshot = await db.collection("categories").where("restaurantId", "==", req.params.restId).get();
    const categories = [];
    snapshot.forEach(doc => categories.push({ id: doc.id, ...doc.data() }));
    res.json({ ok: true, categories });
  } catch (err) {
    console.error("GET CATEGORIES ERROR:", err);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});

app.post("/api/categories/:restId", httpSecurity.wrap(async (req, res) => {
  const { name, icon, priority } = req.body;
  const ref = db.collection('categories').doc();
  const newCategory = await db.runTransaction(async tx => {
    const current = await revalidateCatalogWriter(tx, req);
    const category = {
      restaurantId: current.restaurantId,
      name: name || "",
      icon: icon || "Utensils",
      priority: priority ? parseInt(priority) : 99,
      createdAt: new Date().toISOString()
    };
    tx.create(ref, category);
    return category;
  });
  io.to(restaurantRoomName(newCategory.restaurantId)).emit('menu_updated');
  res.status(201).json({ ok: true, category: { id: ref.id, ...newCategory } });
}));

app.put("/api/categories/:restId/:categoryId", httpSecurity.wrap(async (req, res) => {
  const ref = db.collection('categories').doc(identifier(req.params.categoryId));
  const { name, icon, priority } = req.body;
  const updateData = {};
  if (name !== undefined) updateData.name = name;
  if (icon !== undefined) updateData.icon = icon;
  if (priority !== undefined) updateData.priority = parseInt(priority);
  const restaurantId = await db.runTransaction(async tx => {
    const current = await revalidateCatalogWriter(tx, req);
    await httpSecurity.resources.owned('categories', ref.id, current, target => tx.get(target));
    tx.update(ref, updateData);
    return current.restaurantId;
  });
  io.to(restaurantRoomName(restaurantId)).emit('menu_updated');
  res.json({ ok: true });
}));

app.delete("/api/categories/:restId/:categoryId", deleteCatalogRecord('categories', 'categoryId'));

app.get("/api/analytics/item/:restId/:itemName", async (req, res) => {
  try {
    const { restId, itemName } = req.params;
    const period = req.query.period || 'This Week';

    const now = new Date();
    const currentDay = now.getDay();
    const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;

    let startOfWeek = new Date(now.setDate(now.getDate() + distanceToMonday));
    startOfWeek.setHours(0, 0, 0, 0);

    let endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 7);

    if (period === 'Last Week') {
      startOfWeek.setDate(startOfWeek.getDate() - 7);
      endOfWeek.setDate(endOfWeek.getDate() - 7);
    }

    const snapshot = await db.collection("orders")
      .where("restaurantId", "==", restId)
      .where("status", "==", "Paid")
      .get();

    const analyticsMap = { 'Mon': 0, 'Tue': 0, 'Wed': 0, 'Thu': 0, 'Fri': 0, 'Sat': 0, 'Sun': 0 };
    const daysLookup = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    snapshot.forEach(doc => {
      const order = doc.data();
      const orderDate = new Date(order.receivedAt);

      if (orderDate >= startOfWeek && orderDate < endOfWeek) {
        const dayName = daysLookup[orderDate.getDay()];
        if (Array.isArray(order.items)) {
          order.items.forEach(item => {
            if (String(item.name).trim().toLowerCase() === String(itemName).trim().toLowerCase()) {
              analyticsMap[dayName] += Number(item.quantity || 1);
            }
          });
        }
      }
    });

    const chartData = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => ({
      day,
      count: analyticsMap[day]
    }));

    res.json({ ok: true, chartData });
  } catch (err) {
    console.error("ITEM ANALYTICS ROUTE ERROR:", err);
    res.status(500).json({ error: "Failed to compile item analytics data" });
  }
});

// ===========================================================================
// 🪑 TABLE & AREA MANAGEMENT API (SaaS Multi-Tenant)
// ===========================================================================

// 1. GET ALL AREAS
app.get("/api/areas/:restId", async (req, res) => {
  try {
    // 🚀 FIXED: Removed orderBy to prevent Firebase Index crashes
    const snapshot = await db.collection("areas")
      .where("restaurantId", "==", req.params.restId)
      .get();

    const areas = [];
    snapshot.forEach(doc => areas.push({ id: doc.id, ...doc.data() }));

    // 🚀 FIXED: Sort in memory instead
    areas.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    res.json({ ok: true, areas });
  } catch (err) {
    console.error("GET AREAS ERROR:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 2. CREATE AREA
app.post("/api/areas/:restId", async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "Area name is required" });
    const newArea = {
      restaurantId: req.params.restId,
      name: name.trim(),
      createdAt: new Date().toISOString() // 🚀 FIXED: Safest timestamp method
    };
    const docRef = db.collection("areas").doc();
    await db.runTransaction(async tx => {
      const principal = await security.revalidate(tx, req.principal);
      require("./security").requireCapability(principal, "layout.manage");
      if (principal.restaurantId !== req.params.restId) require("./security").fail(403, "FORBIDDEN", "Access denied");
      tx.create(docRef, newArea);
    });

    io.to(restaurantRoomName(req.params.restId)).emit("layout_updated"); // 🚀 NEW: Update Staff instantly

    res.status(201).json({ ok: true, area: { id: docRef.id, ...newArea } });
  } catch (err) {
    next(err);
  }
});

// 3. DELETE AREA
app.delete("/api/areas/:restId/:areaId", async (req, res, next) => {
  try {
    await db.runTransaction(async tx => {
      const principal = await security.revalidate(tx, req.principal);
      require("./security").requireCapability(principal, "layout.manage");
      httpSecurity.resources.tenantClaims([req.params], principal);
      await httpSecurity.resources.owned('areas', req.params.areaId, principal, ref => tx.get(ref));
      tx.delete(db.collection("areas").doc(req.params.areaId));
    });

    io.to(restaurantRoomName(req.params.restId)).emit("layout_updated"); // 🚀 NEW: Update Staff instantly

    res.json({ ok: true });
  } catch (err) {
    if (err instanceof require("./security").SecurityError) return next(err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

async function revalidateTableManager(tx, req) {
  const actor = req.principal;
  const current = await security.revalidate(tx, actor);
  if (current.kind !== 'staff' || current.userId !== actor.userId ||
      current.membershipId !== actor.membershipId || current.restaurantId !== actor.restaurantId) {
    fail(403, 'FORBIDDEN', 'Access denied');
  }
  requireCapability(current, 'layout.manage');
  httpSecurity.resources.tenantClaims([req.params, req.body, req.query], current);
  return current;
}

async function backfillTableQrCodes(req, query) {
  return db.runTransaction(async tx => {
    const { restaurantId } = await revalidateTableManager(tx, req);
    const snapshot = await tx.get(query);
    const tokens = new Map();
    const missing = snapshot.docs.filter(doc => {
      const table = doc.data();
      return !table.disabled && !table.deletedAt && !table.activeSessionId &&
        (table.qrToken === undefined || table.qrToken === null || table.qrToken === '');
    });
    if (!missing.length) return { snapshot, tokens };

    const [areas, activeSittings] = await Promise.all([
      tx.get(db.collection('areas').where('restaurantId', '==', restaurantId)),
      tx.get(db.collection('tableSessions').where('restaurantId', '==', restaurantId).where('status', '==', 'active')),
    ]);
    const areaNames = new Set(areas.docs.map(doc => doc.data().name));
    const occupiedTableIds = new Set(activeSittings.docs.map(doc => doc.data().tableDocId));
    for (const doc of missing) {
      // Leave unresolved layouts and existing sittings to the explicit recovery flow.
      if (!areaNames.has(doc.data().area) || occupiedTableIds.has(doc.id)) continue;
      const qrToken = crypto.randomBytes(16).toString('hex');
      tx.update(doc.ref, { qrToken });
      tokens.set(doc.id, qrToken);
    }
    return { snapshot, tokens };
  });
}

// 4. GET ALL TABLES
app.get("/api/tables/all/:restId", httpSecurity.wrap(async (req, res) => {
  const query = db.collection('tables').where('restaurantId', '==', req.principal.restaurantId);
  const { snapshot, tokens } = req.allowQrBackfill ?
    await backfillTableQrCodes(req, query) : { snapshot: await query.get(), tokens: new Map() };
  const tables = snapshot.docs.flatMap(doc => {
    const table = doc.data();
    if (table.disabled || table.deletedAt) return [];
    return [{ ...table, id: doc.id, ...(tokens.has(doc.id) ? { qrToken: tokens.get(doc.id) } : {}) }];
  });
  if (tokens.size) io.to(restaurantRoomName(req.principal.restaurantId)).emit('layout_updated');
  tables.sort((a, b) => (a.tableName || '').localeCompare(b.tableName || ''));
  res.json({ ok: true, tables });
}));


app.post("/api/tables/:restId/:tableId/regenerate-qr", async (req, res, next) => {
  try {
    const result = await sessions.rotate({ restaurantId: req.principal.restaurantId, tableDocId: req.params.tableId,
      actor: req.principal, reason: req.body.reason, commandId: req.body.commandId });
    if (result.sessionId) io.to(restaurantRoomName(req.principal.restaurantId)).emit('session_closed', { sessionId: result.sessionId });
    if (!result.replayed) io.to(restaurantRoomName(req.principal.restaurantId)).emit('layout_updated');
    res.json({ ok: true, ...result });
  } catch (error) { next(error); }
});

// 5. CREATE TABLE
app.post("/api/tables/:restId", httpSecurity.wrap(async (req, res) => {
  const { tableName, capacity, area } = req.body || {};
  if (typeof tableName !== 'string' || !tableName.trim() || typeof area !== 'string' || !area.trim()) {
    fail(400, 'INVALID_INPUT', 'Name and Area required');
  }
  const ref = db.collection('tables').doc();
  const qrToken = crypto.randomBytes(16).toString('hex');
  const newTable = await db.runTransaction(async tx => {
    const { restaurantId } = await revalidateTableManager(tx, req);
    let areaId = req.body.areaId;
    if (areaId === undefined) {
      const matches = await tx.get(db.collection('areas').where('restaurantId', '==', restaurantId)
        .where('name', '==', area.trim()).limit(2));
      if (matches.size !== 1) fail(403, 'FORBIDDEN', 'Select an unambiguous area in this restaurant');
      areaId = matches.docs[0].id;
    }
    const ownedArea = await httpSecurity.resources.owned('areas', areaId, { restaurantId }, ref => tx.get(ref));
    if (ownedArea.name !== area.trim()) fail(403, 'FORBIDDEN', 'Refresh the selected area');
    const table = { restaurantId, tableName: tableName.trim(), capacity: Number(capacity) || 2,
      areaId, area: ownedArea.name, qrToken, createdAt: new Date().toISOString() };
    tx.create(ref, table);
    return table;
  });
  io.to(restaurantRoomName(newTable.restaurantId)).emit('layout_updated');
  res.status(201).json({ ok: true, table: { id: ref.id, ...newTable } });
}));

app.patch("/api/tables/:restId/:tableId", httpSecurity.wrap(async (req, res) => {
  const name = req.body?.tableName;
  if (typeof name !== 'string' || !name.trim() || Object.keys(req.body).some(key => key !== 'tableName')) {
    fail(400, 'INVALID_INPUT', 'Provide the new table name');
  }
  const ref = db.collection('tables').doc(identifier(req.params.tableId));
  await db.runTransaction(async tx => {
    const current = await revalidateTableManager(tx, req);
    const table = await httpSecurity.resources.owned('tables', ref.id, current, target => tx.get(target));
    if (table.disabled || table.deletedAt) fail(409, 'TABLE_UNAVAILABLE', 'This table is archived');
    if (table.tableName === name.trim()) return;
    tx.update(ref, { tableName: name.trim() });
    tx.create(ref.collection('renames').doc(), { restaurantId: current.restaurantId, previousName: table.tableName,
      newName: name.trim(), actorId: current.userId, createdAt: new Date().toISOString() });
  });
  io.to(restaurantRoomName(req.principal.restaurantId)).emit('layout_updated');
  res.json({ ok: true });
}));

// 6. DELETE TABLE
app.delete("/api/tables/:restId/:tableId", async (req, res, next) => {
  try {
    const result = await sessions.deactivate({ restaurantId: req.principal.restaurantId, tableDocId: req.params.tableId, actor: req.principal });
    if (result.sessionId) io.to(restaurantRoomName(req.principal.restaurantId)).emit('session_closed', { sessionId: result.sessionId });
    if (result.changed) io.to(restaurantRoomName(req.principal.restaurantId)).emit('layout_updated');
    res.json({ ok: true });
  } catch (error) { next(error); }
});
// ===========================================================================
// 🎁 PROMOTIONS, LOYALTY & BANNERS API (SaaS Multi-Tenant)
// ===========================================================================

// --- Banners ---
app.get("/api/banners/:restId", async (req, res) => {
  try {
    const snapshot = await db.collection("banners").where("restaurantId", "==", req.params.restId).get();
    const banners = [];
    snapshot.forEach(doc => banners.push({ id: doc.id, ...doc.data() }));
    res.json({ ok: true, banners });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/banners/:restId", async (req, res) => {
  try {
    const newBanner = { restaurantId: req.params.restId, ...req.body, createdAt: new Date().toISOString() };
    const docRef = await db.collection("banners").add(newBanner);

    // 🚀 NEW: Instantly update the customer menu without refresh!
    io.to(restaurantRoomName(req.params.restId)).emit("menu_updated");

    res.status(201).json({ ok: true, banner: { id: docRef.id, ...newBanner } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.put("/api/banners/:id", async (req, res) => {
  try {
    const docRef = db.collection("banners").doc(req.params.id);
    const bannerSnap = await docRef.get();
    if (bannerSnap.exists) {
      await docRef.update(req.body);
      // 🚀 NEW: Instantly update the customer menu
      io.to(restaurantRoomName(bannerSnap.data().restaurantId)).emit("menu_updated");
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/banners/:id", async (req, res) => {
  try {
    const docRef = db.collection("banners").doc(req.params.id);
    const bannerSnap = await docRef.get();
    if (bannerSnap.exists) {
      const restId = bannerSnap.data().restaurantId;
      await docRef.delete();
      // 🚀 NEW: Instantly update the customer menu
      io.to(restaurantRoomName(restId)).emit("menu_updated");
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});
// --- Promos ---
app.get("/api/promos/:restId", async (req, res) => {
  try {
    const snapshot = await db.collection("promos").where("restaurantId", "==", req.params.restId).get();
    const promos = [];
    snapshot.forEach(doc => promos.push({ id: doc.id, ...doc.data() }));
    res.json({ ok: true, promos });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});



// ─── APPLY PROMO CODE (validate + one-time-per-customer consume) ───────
// Finds the promo by code (case-insensitive), checks expiry + minOrder,
// and — critically — checks whether this customer (by phone) has already
// used this exact code before. If everything passes, atomically marks the
// promo as used by this phone so it can never be reused by them again,
// even while the code itself is still valid/unexpired for other customers.
//
// 🚀 FIX (route-order bug): this route is now registered BEFORE the wildcard
// "POST /api/promos/:restId" route below. Express matches routes in the
// order they are registered, and ":restId" is a wildcard that used to match
// the literal path segment "apply" — so every "Apply" click was silently
// hitting the wrong handler and creating a blank junk promo document instead
// of validating and returning a discount. No other logic was changed; only
// this route's position in the file moved.
app.post("/api/promos/apply", async (req, res) => {
  try {
    const { restaurantId, phone, code, orderAmount, tableNumber } = req.body ?? {};
    const restId = String(restaurantId ?? "").trim();
    const cleanPhone = normalizePhone(phone);
    const cleanCode = String(code ?? "").trim();
    const amount = Number(orderAmount) || 0;

    if (!restId || !cleanPhone) return res.status(400).json({ ok: false, error: "restaurantId and phone are required" });
    if (!cleanCode) return res.status(400).json({ ok: false, error: "Please enter a promo code" });

    const snapshot = await db.collection('promos').where('restaurantId', '==', restId).get();
    let matchDoc = null;
    snapshot.forEach(doc => {
      const d = doc.data();
      if (String(d.code || "").trim().toUpperCase() === cleanCode.toUpperCase()) {
        matchDoc = { id: doc.id, ...d };
      }
    });

    if (!matchDoc) {
      return res.status(404).json({ ok: false, error: "Invalid promo code" });
    }

    if (rewardsEngine.isPromoExpiredServer(matchDoc)) {
      return res.status(400).json({ ok: false, error: "This promo code has expired" });
    }

    const minOrder = Number(matchDoc.minOrder) || 0;
    if (amount < minOrder) {
      return res.status(400).json({ ok: false, error: `Minimum order of ₹${minOrder} required for this code` });
    }

    const usedByPhones = Array.isArray(matchDoc.usedByPhones) ? matchDoc.usedByPhones : [];
    if (usedByPhones.includes(cleanPhone)) {
      return res.status(400).json({ ok: false, error: "You've already used this promo code" });
    }

    const percent = Number(matchDoc.percent);
    if (!Number.isFinite(percent) || percent <= 0) {
      return res.status(400).json({ ok: false, error: "This promo is misconfigured (invalid discount %). Please contact the restaurant." });
    }

    const discountAmount = Math.round((amount * percent) / 100 * 100) / 100;
    if (!Number.isFinite(discountAmount)) {
      return res.status(400).json({ ok: false, error: "Could not calculate discount for this promo." });
    }



    // Atomically mark this customer as having used this code AND write a
    // "Redeemed" order doc so getActiveTableDiscount() (rewardsEngine.js) —
    // the same source of truth the staff dashboard reads — picks this up,
    // exactly the way /api/loyalty/redeem already does for LP redemptions.
    const promoBatch = db.batch();
    promoBatch.update(db.collection('promos').doc(matchDoc.id), {
      usedByPhones: admin.firestore.FieldValue.arrayUnion(cleanPhone)
    });

    const promoOrderRef = db.collection('orders').doc();
    const promoOrder = {
      restaurantId: restId,
      tableNumber: String(tableNumber || ""),
      customerPhone: cleanPhone,
      orderNumber: `PROMO-${matchDoc.code}`,
      items: [],
      totalAmount: 0,
      status: "Redeemed",
      pointsEarned: 0,
      pointsRedeemed: 0,
      discountApplied: discountAmount,
      pointsRedeemedFromThis: 0,
      pointsRedeemedBreakdown: [],
      promoCode: matchDoc.code,
      consumed: false,
      receivedAt: new Date().toISOString()
    };

    promoBatch.set(promoOrderRef, { ...promoOrder, [HISTORY_INDEX_FIELD]: historyMetadata(promoOrder) });
    await promoBatch.commit();

    if (restId) io.to(restaurantRoomName(restId)).emit("offers_updated");

    return res.json({
      ok: true,
      code: matchDoc.code,
      percent,
      discountAmount,
      redemptionId: promoOrderRef.id
    });
  } catch (err) {
    console.error("PROMO APPLY ERROR:", err);
    return res.status(500).json({ ok: false, error: "Failed to apply promo code" });
  }
});

// This already handles the new scheduledDate perfectly!
app.post("/api/promos/:restId", async (req, res) => {
  try {
    const newPromo = { restaurantId: req.params.restId, ...req.body, createdAt: new Date().toISOString() };
    const docRef = await db.collection("promos").add(newPromo);
    io.to(restaurantRoomName(req.params.restId)).emit("offers_updated"); // 🆕 NEW: live-update customer Offers tab instantly
    res.status(201).json({ ok: true, promo: { id: docRef.id, ...newPromo } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/promos/:id", async (req, res) => {
  try {
    const docRef = db.collection("promos").doc(req.params.id);
    const promoSnap = await docRef.get(); // 🆕 NEW: read first so we know which restaurant room to notify
    const restId = promoSnap.exists ? promoSnap.data().restaurantId : null;
    await docRef.delete();
    if (restId) io.to(restaurantRoomName(restId)).emit("offers_updated"); // 🆕 NEW: live-update customer Offers tab instantly
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// --- Loyalty ---
app.get("/api/loyalty/:restId", async (req, res) => {
  try {
    const docRef = await db.collection("marketing").doc(`${req.params.restId}_loyalty`).get();
    if (docRef.exists) {
      res.json({ ok: true, loyalty: docRef.data() });
    } else {
      res.json({ ok: true, loyalty: { earnRules: [], redeemRules: [], unlockRules: [] } });
    }
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.put("/api/loyalty/:restId", async (req, res) => {
  try {
    await db.collection("marketing").doc(`${req.params.restId}_loyalty`).set(req.body, { merge: true });
    io.to(restaurantRoomName(req.params.restId)).emit("offers_updated"); // 🆕 NEW: live-update customer Offers tab instantly
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ===========================================================================
// 📅 CALENDAR & RESERVATION API (SaaS Multi-Tenant)
// ===========================================================================
app.get("/api/calendar/:restId", async (req, res) => {
  try {
    const snapshot = await db.collection("calendar").where("restaurantId", "==", req.params.restId).get();
    const events = [];
    snapshot.forEach(doc => events.push({ id: doc.id, ...doc.data() }));
    res.json({ ok: true, events });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/calendar/:restId", async (req, res) => {
  try {
    const newEvent = {
      restaurantId: req.params.restId,
      ...req.body,
      createdAt: new Date().toISOString()
    };
    const docRef = await db.collection("calendar").add(newEvent);
    res.status(201).json({ ok: true, event: { id: docRef.id, ...newEvent } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/calendar/:id", async (req, res) => {
  try {
    await db.collection("calendar").doc(req.params.id).delete();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ===========================================================================
// 🧑‍🍳 STAFF MANAGEMENT & HELPER API (SaaS Multi-Tenant)
// ===========================================================================

app.get("/api/staff/:restId", async (req, res) => {
  try {
    const snap = await db.collection("staff").where("restaurantId", "==", req.params.restId).get();
    const staff = [];
    snap.forEach(doc => staff.push({ ...doc.data(), id: doc.id }));
    res.json({ ok: true, staff });
  } catch (err) { res.status(500).json({ ok: false, error: err.message }); }
});

app.get('/api/staff-presence/:restId', (req, res) => {
  res.set('Cache-Control', 'no-store').json(employeePresence.snapshot(req.principal.restaurantId));
});

async function revalidateStaffProfileWriter(tx, req) {
  const actor = req.principal;
  const current = await security.revalidate(tx, actor);
  if (current.kind !== 'staff' || current.userId !== actor.userId ||
      current.membershipId !== actor.membershipId || current.restaurantId !== actor.restaurantId) {
    fail(403, 'FORBIDDEN', 'Access denied');
  }
  requireCapability(current, 'staff.manage');
  httpSecurity.resources.tenantClaims([req.params, req.body, req.query], current);
  return current;
}

app.post("/api/staff/:restId", httpSecurity.wrap(async (req, res) => {
  const ref = db.collection('staff').doc();
  const newStaff = await db.runTransaction(async tx => {
    const current = await revalidateStaffProfileWriter(tx, req);
    const { reviewedLatinName, ...input } = req.body;
    const employeeAlias = await publicIds.allocate(tx, publicIds.scope(db, current.restaurantId, ref.id), null, input.name, reviewedLatinName);
    const profile = { ...input, employeeAlias, restaurantId: current.restaurantId, isActive: false, createdAt: new Date().toISOString() };
    tx.create(ref, profile);
    return profile;
  });
  io.to(restaurantRoomName(newStaff.restaurantId)).emit('staff_updated');
  res.status(201).json({ ok: true, staff: { id: ref.id, ...newStaff } });
}));

app.delete("/api/staff/:id", httpSecurity.wrap(async (req, res) => {
  const actor = req.principal;
  const ref = db.collection('staff').doc(identifier(req.params.id));
  const restaurantId = await db.runTransaction(async tx => {
    const current = await security.revalidate(tx, actor);
    if (current.kind !== 'staff' || current.userId !== actor.userId ||
        current.membershipId !== actor.membershipId || current.restaurantId !== actor.restaurantId) {
      fail(403, 'FORBIDDEN', 'Access denied');
    }
    requireCapability(current, 'staff.manage');
    await httpSecurity.resources.owned('staff', ref.id, current, target => tx.get(target));
    tx.delete(ref);
    return current.restaurantId;
  });
  io.to(restaurantRoomName(restaurantId)).emit('staff_updated');
  res.json({ ok: true });
}));

// 🚀 BOTH Login routes now securely set isActive to true AND broadcast live updates!
app.post("/api/auth/staff-login", async (req, res) => {
  try {
    const { restaurantId, phone } = req.body;
    const snap = await db.collection("staff").where("restaurantId", "==", restaurantId).where("phone", "==", phone).get();
    if (snap.empty) return res.status(401).json({ ok: false, error: "Staff not found. Access Denied." });

    const staffData = snap.docs[0].data();
    await db.collection("staff").doc(snap.docs[0].id).update({ isActive: true, lastLogin: new Date().toISOString() });

    io.to(restaurantRoomName(restaurantId)).emit("staff_updated"); // 🚀 LIVE UPDATE
    res.json({ ok: true, staff: { id: snap.docs[0].id, ...staffData } });
  } catch (err) { res.status(500).json({ ok: false, error: err.message }); }
});

// ─── NEW: VERIFY SESSION ENDPOINT ─────────────────────────────────────
app.post("/api/auth/verify-session", async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(401).json({ ok: false, error: "No token" });
    const decoded = jwt.verify(token, JWT_SECRET);
    return res.json({ ok: true, decoded });
  } catch (err) {
    return res.status(401).json({ ok: false, error: "Invalid token" });
  }
});
// ───────────────────────────────────────────────────────────────────────

app.post("/api/auth/staff-verify", async (req, res) => {
  try {
    const { restaurantId, name, phone, employeeId } = req.body;

    // --- 🚀 NEW SECURITY: IP + Credentials Rate Limiter ---
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    const limitKey = `${clientIp}_${restaurantId}_${employeeId}`;
    const now = Date.now();
    if (staffAuthRateLimit.has(limitKey)) {
      const attempt = staffAuthRateLimit.get(limitKey);
      if (now - attempt.firstTry < 10 * 60 * 1000) { // 10 minutes window
        if (attempt.count >= 5) {
          return res.status(429).json({ ok: false, error: "Too many login attempts. Please try again in 10 minutes." });
        }
        attempt.count++;
      } else {
        staffAuthRateLimit.set(limitKey, { count: 1, firstTry: now }); // reset window
      }
    } else {
      staffAuthRateLimit.set(limitKey, { count: 1, firstTry: now });
    }
    // ------------------------------------------------------

    const snap = await db.collection("staff").where("restaurantId", "==", restaurantId).where("name", "==", name).where("phone", "==", phone).where("employeeId", "==", employeeId).get();
    if (snap.empty) return res.status(401).json({ ok: false, error: "Authentication failed. Check your credentials." });

    const staffDoc = snap.docs[0];
    await db.collection("staff").doc(staffDoc.id).update({ isActive: true, lastLogin: new Date().toISOString() });

    io.to(restaurantRoomName(restaurantId)).emit("staff_updated"); // 🚀 LIVE UPDATE

    // --- 🚀 NEW SECURITY: Generate JWT Session Token ---
    const token = jwt.sign(
      { staffDocId: staffDoc.id, restaurantId, employeeId, loginAt: now },
      JWT_SECRET,
      { expiresIn: '4h' }
    );
    // ----------------------------------------------------

    res.json({ ok: true, staff: { id: staffDoc.id, ...staffDoc.data() }, token, loginAt: now });
  } catch (err) { res.status(500).json({ ok: false, error: err.message }); }
});

// 🚀 Modified to grab all assignments so admin can see future tasks
app.get("/api/staff-assignments/:restId", async (req, res) => {
  try {
    const snap = await db.collection("staffAssignments").where("restaurantId", "==", req.params.restId).get();
    const assignments = [];
    snap.forEach(doc => assignments.push({ id: doc.id, ...doc.data() }));
    assignments.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    res.json({ ok: true, assignments });
  } catch (err) { res.status(500).json({ ok: false, error: err.message }); }
});

// 🚀 NEW: Fetch Active Helper Sessions for a specific staff member
app.get("/api/helper-sessions/:restId/:staffId", async (req, res) => {
  try {
    const { restId, staffId } = req.params;

    // Check if they are the requester
    const snapAsRequester = await db.collection("helperSessions")
      .where("restaurantId", "==", restId)
      .where("requesterStaffId", "==", staffId)
      .where("status", "==", "active")
      .get();

    // Check if they are the acceptor
    const snapAsAcceptor = await db.collection("helperSessions")
      .where("restaurantId", "==", restId)
      .where("acceptorStaffDocId", "==", staffId)
      .where("status", "==", "active")
      .get();

    const sessions = [];
    snapAsRequester.forEach(doc => sessions.push({ id: doc.id, ...doc.data() }));
    snapAsAcceptor.forEach(doc => sessions.push({ id: doc.id, ...doc.data() }));

    res.json({ ok: true, sessions });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

function staffAssignmentMutation(operation) {
  return httpSecurity.wrap(async (req, res) => {
    const actor = req.principal;
    const creating = operation === 'create';
    const assignments = db.collection('staffAssignments');
    const ref = creating ? assignments.doc() : assignments.doc(identifier(req.params.id));
    const result = await db.runTransaction(async tx => {
      const current = await security.revalidate(tx, actor);
      const restaurantId = current.restaurantId;
      if (current.kind !== 'staff' || current.userId !== actor.userId ||
          current.membershipId !== actor.membershipId || restaurantId !== actor.restaurantId) {
        fail(403, 'FORBIDDEN', 'Access denied');
      }
      requireCapability(current, 'assignment.manage');
      const resources = httpSecurity.resources;
      resources.tenantClaims([req.params, req.body, req.query], current);
      const read = ref => tx.get(ref);
      const existing = creating ? null : (await read(ref)).data();
      if (!creating && existing?.restaurantId !== restaurantId) fail(403, 'FORBIDDEN', 'Access denied');

      if (operation === 'delete') {
        // Removing an owned grant is safe even if its staff or layout is gone.
        tx.delete(ref);
        return { restaurantId };
      }
      if (existing?.isHelper || existing?.sessionId) fail(403, 'FEATURE_DISABLED', 'Helper automation is unavailable');
      const { confirmAreaBinding, ...fields } = req.body;
      const changes = { ...fields, restaurantId };
      const grant = { ...existing, ...changes };
      await resources.owned('staff', grant.staffId, current, read);
      const area = await resources.owned('areas', grant.areaId, current, read);
      // A name-only legacy grant needs an explicit selection by the manager.
      if (!['area', 'table'].includes(grant.scopeType)) fail(400, 'INVALID_INPUT', 'Select the assignment scope');
      if (grant.scopeType === 'table') {
        const table = await resources.owned('tables', grant.tableDocId, current, read);
        if (table.disabled || table.deletedAt) {
          fail(403, 'FORBIDDEN', 'Select an active table in the selected area');
        }
        if (table.areaId !== area._id) {
          if (table.areaId != null && (!isIdentifier(table.areaId) ||
              (await read(db.collection('areas').doc(table.areaId))).exists)) {
            fail(403, 'FORBIDDEN', 'This table belongs to another area');
          }
          requireCapability(current, 'layout.manage');
          if (confirmAreaBinding !== true || req.body.tableDocId !== table._id || req.body.areaId !== area._id) {
            fail(409, 'SCOPE_CONFIGURATION_REQUIRED', 'Confirm the physical table and its area before saving');
          }
          tx.update(db.collection('tables').doc(table._id), { areaId: area._id, area: area.name });
          tx.create(db.collection('securityAudit').doc(), { event: 'table_area_bound', restaurantId,
            actorId: current.userId, tableDocId: table._id, areaId: area._id, previousAreaId: table.areaId ?? null,
            previousAreaLabel: table.area ?? null, createdAt: new Date().toISOString() });
        }
        changes.tableId = table.tableName;
      } else {
        if (grant.tableDocId != null) fail(400, 'INVALID_INPUT', 'An area assignment cannot include a table');
        changes.tableId = 'All';
      }
      changes.area = area.name;
      if (existing && !existing.scopeType) {
        tx.create(db.collection('securityAudit').doc(), { restaurantId, actorId: current.userId,
          event: 'legacy_assignment_rebound', assignmentId: ref.id, previous: existing, createdAt: new Date().toISOString() });
      }
      if (!creating) {
        tx.update(ref, changes);
        return { restaurantId };
      }
      const assignment = { ...changes, assignedAt: new Date().toISOString() };
      tx.create(ref, assignment);
      return { restaurantId, assignment: { id: ref.id, ...assignment } };
    });
    io.to(restaurantRoomName(result.restaurantId)).emit('staff_updated');
    if (creating) return res.status(201).json({ ok: true, assignment: result.assignment });
    res.json({ ok: true });
  });
}

app.post("/api/staff-assignments/:restId", staffAssignmentMutation('create'));

app.post("/api/auth/staff-verify", async (req, res) => {
  try {
    const { restaurantId, name, phone, employeeId } = req.body;

    // Strict 4-point match query
    const snap = await db.collection("staff")
      .where("restaurantId", "==", restaurantId)
      .where("name", "==", name)
      .where("phone", "==", phone)
      .where("employeeId", "==", employeeId)
      .get();

    if (snap.empty) {
      return res.status(401).json({ ok: false, error: "Authentication failed. Check your credentials." });
    }

    const staffDoc = snap.docs[0];
    res.json({ ok: true, staff: { id: staffDoc.id, ...staffDoc.data() } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/staff-assignments/:id", staffAssignmentMutation('delete'));

// 🚀 NEW: Update Staff Member
app.put("/api/staff/:id", httpSecurity.wrap(async (req, res) => {
  const ref = db.collection('staff').doc(identifier(req.params.id));
  const restaurantId = await db.runTransaction(async tx => {
    const current = await revalidateStaffProfileWriter(tx, req);
    await httpSecurity.resources.owned('staff', ref.id, current, target => tx.get(target));
    tx.update(ref, req.body);
    return current.restaurantId;
  });
  io.to(restaurantRoomName(restaurantId)).emit('staff_updated');
  res.json({ ok: true });
}));

app.put("/api/staff-assignments/:id", staffAssignmentMutation('update'));


// ===========================================================================
// 📦 INVENTORY API
// ===========================================================================

app.get("/api/inventory/:restId", async (req, res) => {
  try {
    const snap = await db.collection("inventory").where("restaurantId", "==", req.params.restId).get();
    const items = [];
    snap.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
    items.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    res.json({ ok: true, items });
  } catch (err) { res.status(500).json({ ok: false, error: err.message }); }
});

app.post("/api/inventory/:restId", async (req, res) => {
  try {
    const qty = Number(req.body.quantity) || 0;
    const duration = Number(req.body.duration) || 0;
    const cost = Number(req.body.unitCost) || 0;

    const newItem = {
      restaurantId: req.params.restId, name: req.body.name, category: req.body.category,
      currentStock: qty, totalReceived: qty, duration: duration, unit: req.body.unit || 'kg',
      unitCost: cost, parLevel: Number(req.body.parLevel) || 5,
      isPerishable: req.body.isPerishable === true || req.body.isPerishable === "true",
      status: "Active", createdAt: new Date().toISOString()
    };
    const docRef = await db.collection("inventory").add(newItem);

    if (qty > 0 || duration > 0) {
      await db.collection("inventoryLogs").add({
        restaurantId: req.params.restId, itemId: docRef.id, itemName: newItem.name, unit: newItem.unit,
        type: "INWARD", quantity: qty, unitCost: cost, duration: duration, date: new Date().toISOString()
      });
    }
    res.status(201).json({ ok: true, item: { id: docRef.id, ...newItem } });
  } catch (err) { res.status(500).json({ ok: false, error: err.message }); }
});

app.post("/api/inventory/inward/:restId", async (req, res) => {
  try {
    const { itemId, quantityReceived, unitCost } = req.body;
    const qty = Number(quantityReceived);
    const cost = Number(unitCost);

    const docRef = db.collection("inventory").doc(itemId);
    const docSnap = await docRef.get();
    if (!docSnap.exists) return res.status(404).json({ ok: false, error: "Item not found" });
    const item = docSnap.data();

    const oldTotalValue = item.currentStock * (item.unitCost || cost);
    const newTotalValue = qty * cost;
    const newStock = item.currentStock + qty;
    const newUnitCost = newStock > 0 ? (oldTotalValue + newTotalValue) / newStock : cost;

    await docRef.update({
      currentStock: newStock, totalReceived: (item.totalReceived || item.currentStock) + qty,
      unitCost: newUnitCost, lastRestocked: new Date().toISOString()
    });

    if (qty > 0) {
      await db.collection("inventoryLogs").add({
        restaurantId: req.params.restId, itemId: itemId, itemName: item.name, unit: item.unit,
        type: "INWARD", quantity: qty, unitCost: cost, duration: 0, date: new Date().toISOString()
      });
    }
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ ok: false, error: err.message }); }
});

app.put("/api/inventory/:id", async (req, res) => {
  try {
    const docRef = db.collection("inventory").doc(req.params.id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) return res.status(404).json({ ok: false, error: "Not found" });
    const item = docSnap.data();

    // 🚀 FIXED: Capturing Add-on Payload correctly
    const addOnQty = Number(req.body.addOnQuantity) || 0;
    const addOnDur = Number(req.body.addOnDuration) || 0;
    const cost = Number(req.body.unitCost) || item.unitCost;

    const updateData = {
      name: req.body.name, category: req.body.category, unit: req.body.unit, unitCost: cost,
      isPerishable: req.body.isPerishable === true || req.body.isPerishable === "true",
      currentStock: item.currentStock + addOnQty,
      totalReceived: (item.totalReceived || item.currentStock) + addOnQty,
      duration: (item.duration || 0) + addOnDur
    };

    await docRef.update(updateData);

    if (addOnQty > 0 || addOnDur > 0 || cost !== item.unitCost) {
      await db.collection("inventoryLogs").add({
        restaurantId: item.restaurantId, itemId: req.params.id, itemName: item.name, unit: item.unit,
        type: "INWARD", quantity: addOnQty, unitCost: cost, duration: addOnDur, date: new Date().toISOString()
      });
    }
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ ok: false, error: err.message }); }
});

app.delete("/api/inventory/:id", async (req, res) => {
  try {
    await db.collection("inventory").doc(req.params.id).delete();
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ ok: false, error: err.message }); }
});

app.get("/api/inventory-logs/:restId", async (req, res) => {
  try {
    const snap = await db.collection("inventoryLogs").where("restaurantId", "==", req.params.restId).get();
    const logs = [];
    snap.forEach(doc => logs.push({ id: doc.id, ...doc.data() }));
    res.json({ ok: true, logs });
  } catch (err) { res.status(500).json({ ok: false, error: err.message }); }
});

// ─── INVENTORY HIGH-PERFORMANCE ANALYTICS ────────────────────────────────
app.get("/api/inventory/analytics/top-used/:restId", async (req, res) => {
  try {
    const period = req.query.period || 'Today';
    const data = await inventoryEngine.getTopUsedAnalytics(db, req.params.restId, period);
    res.json({ ok: true, data });
  } catch (err) {
    console.error("TOP INVENTORY ANALYTICS ERROR:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ===========================================================================
// 🧾 BILLING & TAX CONFIGURATION API (Indian GST / CGST / SGST Support)
// ===========================================================================

// Default config shape — used as a safe merge base on GET
const DEFAULT_BILLING_CONFIG = {
  header: { logoUrl: '', storeName: '', address: '', phone: '', gstin: '', fssai: '', upiId: '', upiQrUrl: '' },
  footer: { customMessage: 'Thank you for dining with us!', termsAndConditions: '' },
  taxSettings: {
    gstMode: 'exclusive',       // 'inclusive' | 'exclusive'
    defaultGstRate: 5,          // 5% standard Indian restaurant GST
    applyServiceCharge: false,
    serviceChargePct: 0
  },
  extraCharges: { packingFee: 0, deliveryFee: 0 }
};

// GET /api/billing-config/:restId — Fetch this restaurant's billing config
app.get("/api/billing-config/:restId", async (req, res, next) => {
  try {
    const restId = String(req.params.restId ?? "").trim();
    if (!restId) return res.status(400).json({ ok: false, error: "restId is required" });

    const docRef = db.collection("billingConfig").doc(restId);
    const doc = await docRef.get();

    // Deep-merge with defaults so new fields are always present
    const stored = ownedBillingConfig(doc);
    const config = {
      header: { ...DEFAULT_BILLING_CONFIG.header, ...(stored.header || {}) },
      footer: { ...DEFAULT_BILLING_CONFIG.footer, ...(stored.footer || {}) },
      taxSettings: { ...DEFAULT_BILLING_CONFIG.taxSettings, ...(stored.taxSettings || {}) },
      extraCharges: { ...DEFAULT_BILLING_CONFIG.extraCharges, ...(stored.extraCharges || {}) }
    };

    return res.json({ ok: true, config });
  } catch (err) {
    if (err instanceof SecurityError) return next(err);
    console.error("GET BILLING CONFIG ERROR:", err);
    return res.status(500).json({ ok: false, error: "Failed to fetch billing configuration" });
  }
});

// PUT /api/billing-config/:restId — Update this restaurant's billing config
app.put("/api/billing-config/:restId", async (req, res, next) => {
  try {
    const restId = String(req.params.restId ?? "").trim();
    if (!restId) return res.status(400).json({ ok: false, error: "restId is required" });

    const { header, footer, taxSettings, extraCharges } = req.body ?? {};

    // Server-side whitelist validation — never blindly spread user input
    const safeUpdate = {};

    if (header && typeof header === "object") {
      const changes = {};
      for (const key of ['logoUrl', 'storeName', 'address', 'phone', 'gstin', 'fssai', 'upiId', 'upiQrUrl']) {
        if (!Object.hasOwn(header, key)) continue;
        if (typeof header[key] !== 'string') fail(400, 'INVALID_INPUT', 'Billing header fields must be text');
        const value = header[key].trim();
        changes[key] = key === 'gstin' ? value.toUpperCase() : value;
      }
      if (Object.keys(changes).length) safeUpdate.header = changes;
    }

    if (footer && typeof footer === "object") {
      safeUpdate.footer = {
        customMessage: typeof footer.customMessage === "string" ? footer.customMessage.trim() : "",
        termsAndConditions: typeof footer.termsAndConditions === "string" ? footer.termsAndConditions.trim() : "",
      };
    }

    if (taxSettings && typeof taxSettings === "object") {
      const gstMode = taxSettings.gstMode === "inclusive" ? "inclusive" : "exclusive";
      const gstRate = Math.min(28, Math.max(0, Number(taxSettings.defaultGstRate) || 5)); // clamp 0–28%
      safeUpdate.taxSettings = {
        gstMode,
        defaultGstRate: gstRate,
        applyServiceCharge: Boolean(taxSettings.applyServiceCharge),
        serviceChargePct: Math.min(20, Math.max(0, Number(taxSettings.serviceChargePct) || 0)),
      };
    }

    if (extraCharges && typeof extraCharges === "object") {
      safeUpdate.extraCharges = {
        packingFee: Math.max(0, Number(extraCharges.packingFee) || 0),
        deliveryFee: Math.max(0, Number(extraCharges.deliveryFee) || 0),
      };
    }

    if (Object.keys(safeUpdate).length === 0) {
      return res.status(400).json({ ok: false, error: "No valid fields provided for update" });
    }

    safeUpdate.updatedAt = new Date().toISOString();

    await db.runTransaction(async tx => {
      const principal = await mediaUploads.fresh(tx, req.principal, 'billing.manage');
      const ref = db.collection('billingConfig').doc(principal.restaurantId);
      const stored = ownedBillingConfig(await tx.get(ref));
      const refs = safeUpdate.header ? await mediaUploads.attachments(tx, principal, principal.restaurantId, [
        { purpose: 'invoice-logo', uploadId: header.logoUploadId, previous: stored?.header?.logoUrl, next: safeUpdate.header.logoUrl },
        { purpose: 'upi-qr', uploadId: header.upiQrUploadId, previous: stored?.header?.upiQrUrl, next: safeUpdate.header.upiQrUrl },
      ]) : [];
      if (safeUpdate.header) await mediaUploads.recordDetachments(tx, principal, 'billingConfig', ref.id, stored?.header,
        { ...stored?.header, ...safeUpdate.header });
      tx.set(ref, safeUpdate, { merge: true });
      mediaUploads.link(tx, refs);
    });

    console.log(`✅ Billing config updated for restaurantId: ${restId}`);
    return res.json({ ok: true, message: "Billing configuration saved successfully" });
  } catch (err) {
    if (err instanceof SecurityError) return next(err);
    console.error("PUT BILLING CONFIG ERROR:", err);
    return res.status(500).json({ ok: false, error: "Failed to save billing configuration" });
  }
});

// ===========================================================================

// POST /api/payments/:restaurantId — Record payment and mark orders as Paid
app.post("/api/payments/:restaurantId", httpSecurity.wrap(async (req, res) => {
  res.json(await confirmPayment(req.body, req.principal));
}));

app.post("/api/payments/:restaurantId/checkout", httpSecurity.wrap(async (req, res) => {
  res.json(await payments.checkout(req.principal, req.body));
}));

app.get("/api/payments/:restaurantId/:commandId", httpSecurity.wrap(async (req, res) => {
  res.json(await payments.recover(req.principal, req.params.commandId));
}));

app.get("/api/payments/:restaurantId/review/:reviewId", httpSecurity.wrap(async (req, res) => {
  res.json(await payments.review(req.principal, req.params.reviewId));
}));

// ===========================================================================
// 🏦 LOYALTY LEDGER API — New Endpoints (Single Source of Truth)
// ===========================================================================

// ─── LOYALTY BALANCE (Single Source of Truth for any customer) ──────────
// Both the customer app AND the admin CRM call this ONE endpoint.
// No more client-side recalculation. Balance = sum of non-expired (earned - redeemedFromThis).
app.get("/api/loyalty/balance/:restId/:phone", async (req, res) => {
  try {
    const restId = String(req.params.restId ?? "").trim();
    const phone = normalizePhone(req.params.phone);

    if (!restId || !phone) return res.status(400).json({ error: "restId and phone are required" });

    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Fetch ALL orders for this customer
    const snapshot = await db.collection('orders')
      .where('restaurantId', '==', restId)
      .where('customerPhone', '==', phone)
      .get();

    let totalEverEarned = 0;
    let totalEverRedeemed = 0;
    let availableBalance = 0;
    let expiringSoon = 0; // Points expiring in next 7 days
    const earnHistory = []; // Full ledger for history view

    snapshot.forEach(doc => {
      const data = doc.data();
      const earned = Number(data.pointsEarned) || 0;
      const redeemedFromThis = Number(data.pointsRedeemedFromThis) || 0;
      const expireAt = data.pointsExpireAt ? new Date(data.pointsExpireAt) : null;
      const isRedemptionOrder = earned === 0 && (Number(data.pointsRedeemed) || 0) > 0;

      if (isRedemptionOrder) {
        // This order represents a redemption event
        totalEverRedeemed += Number(data.pointsRedeemed) || 0;
        earnHistory.push({
          orderId: doc.id,
          orderNumber: data.orderNumber || '',
          type: 'redeem',
          amount: -(Number(data.pointsRedeemed) || 0),
          discount: Number(data.discountApplied) || 0,
          date: data.receivedAt || '',
          breakdown: data.pointsRedeemedBreakdown || []
        });
        return;
      }

      if (earned <= 0) return; // Pre-ledger order (before system was active)

      totalEverEarned += earned;

      const isExpired = expireAt && expireAt <= now;
      const isExpiringSoon = expireAt && expireAt > now && expireAt <= sevenDaysFromNow;
      const available = earned - redeemedFromThis;

      if (!isExpired && available > 0) {
        availableBalance += available;
        if (isExpiringSoon) {
          expiringSoon += available;
        }
      }

      earnHistory.push({
        orderId: doc.id,
        orderNumber: data.orderNumber || '',
        type: 'earn',
        amount: earned,
        available: Math.max(0, available),
        expired: isExpired,
        expireAt: data.pointsExpireAt || null,
        ruleSnapshot: data.pointsEarnedRuleSnapshot || null,
        date: data.receivedAt || ''
      });
    });

    // Sort history by date descending (newest first)
    earnHistory.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return res.json({
      ok: true,
      balance: availableBalance,
      expiringSoon,
      expiringSoonDate: sevenDaysFromNow.toISOString(),
      totalEverEarned,
      totalEverRedeemed,
      history: earnHistory
    });

  } catch (err) {
    console.error("LOYALTY BALANCE ERROR:", err);
    return res.status(500).json({ ok: false, error: "Failed to fetch loyalty balance" });
  }
});

// ─── REDEEM PREVIEW (Calculate discount WITHOUT consuming points) ──────
// Frontend calls this to show "you'll get ₹X off" before customer confirms.
// No state is modified — purely a calculation + validation endpoint.
app.post("/api/loyalty/redeem-preview", async (req, res) => {
  try {
    const { restaurantId, phone, pointsToRedeem } = req.body ?? {};
    const restId = String(restaurantId ?? "").trim();
    const cleanPhone = normalizePhone(phone);
    const pts = Number(pointsToRedeem);

    if (!restId || !cleanPhone) return res.status(400).json({ error: "restaurantId and phone are required" });
    if (!pts || pts <= 0) return res.status(400).json({ error: "pointsToRedeem must be a positive number" });

    const fifoQueue = await rewardsEngine.buildFifoQueue(db, restId, cleanPhone);
    const totalAvailable = fifoQueue.reduce((sum, item) => sum + item.available, 0);

    if (pts > totalAvailable) {
      return res.json({
        ok: false,
        error: `Insufficient points. Available: ${totalAvailable}, Requested: ${pts}`,
        availableBalance: totalAvailable
      });
    }

    // Calculate discount using current redeem rules
    const loyDoc = await db.collection('marketing').doc(`${restId}_loyalty`).get();
    const redeemRules = loyDoc.exists ? (loyDoc.data().redeemRules || []) : [];
    const discount = rewardsEngine.calculateDiscountForPoints(pts, redeemRules);

    // Build preview breakdown (no state changes — just showing what WOULD happen)
    let remaining = pts;
    const previewBreakdown = [];
    for (const item of fifoQueue) {
      if (remaining <= 0) break;
      const consume = Math.min(remaining, item.available);
      previewBreakdown.push({ sourceOrderId: item.orderId, amount: consume });
      remaining -= consume;
    }

    return res.json({
      ok: true,
      pointsToRedeem: pts,
      discountApplied: discount,
      availableBalance: totalAvailable,
      breakdown: previewBreakdown
    });

  } catch (err) {
    console.error("REDEEM PREVIEW ERROR:", err);
    return res.status(500).json({ ok: false, error: "Failed to preview redemption" });
  }
});

// ─── CRM BULK BALANCE (For Admin Dashboard — single query, all customers) ─
// Replaces the client-side processCrmData recalculation with one server call.
// Returns per-customer: balance, expiring soon, total spent, order count.
app.get("/api/loyalty/crm-balances/:restId", async (req, res) => {
  try {
    const restId = String(req.params.restId ?? "").trim();
    if (!restId) return res.status(400).json({ error: "restId is required" });

    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Fetch ALL orders for this restaurant (single query)
    const snapshot = await db.collection('orders')
      .where('restaurantId', '==', restId)
      .get();

    // Build per-customer ledger in one pass
    const customerLedger = {};

    snapshot.forEach(doc => {
      const data = doc.data();
      const phone = data.customerPhone;
      if (!phone || phone === "0000000000" || phone === "N/A") return;

      if (!customerLedger[phone]) {
        customerLedger[phone] = {
          name: data.customerName || "Guest",
          phone: phone,
          totalSpent: 0,
          availableBalance: 0,
          expiringSoon: 0,
          totalEverEarned: 0,
          totalEverRedeemed: 0,
          orderCount: 0
        };
      }

      const entry = customerLedger[phone];

      // Track spending for paid/completed orders
      if (data.status === 'Paid' || data.status === 'Completed') {
        entry.totalSpent += Number(data.totalAmount) || 0;
        entry.orderCount++;
      }

      // Ledger-based points calculation
      const earned = Number(data.pointsEarned) || 0;
      const isRedemptionOrder = earned === 0 && (Number(data.pointsRedeemed) || 0) > 0;

      if (isRedemptionOrder) {
        entry.totalEverRedeemed += Number(data.pointsRedeemed) || 0;
        return;
      }

      if (earned <= 0) return; // Pre-ledger order

      entry.totalEverEarned += earned;

      const redeemedFromThis = Number(data.pointsRedeemedFromThis) || 0;
      const available = earned - redeemedFromThis;
      const expireAt = data.pointsExpireAt ? new Date(data.pointsExpireAt) : null;
      const isExpired = expireAt && expireAt <= now;
      const isExpiringSoon = expireAt && expireAt > now && expireAt <= sevenDaysFromNow;

      if (!isExpired && available > 0) {
        entry.availableBalance += available;
        if (isExpiringSoon) entry.expiringSoon += available;
      }
    });

    const customers = Object.values(customerLedger).sort((a, b) => b.totalSpent - a.totalSpent);

    return res.json({ ok: true, customers });

  } catch (err) {
    console.error("CRM BALANCES ERROR:", err);
    return res.status(500).json({ ok: false, error: "Failed to fetch CRM balances" });
  }
});

// ─── REDEEM CONFIRM (Actually consumes points — call this when customer taps Claim) ──
// Unlike redeem-preview, this WRITES: it consumes FIFO batches and records a
// zero-amount "redemption order" so /api/loyalty/balance picks it up correctly
// (same shape as isRedemptionOrder check: pointsEarned === 0 && pointsRedeemed > 0).
app.post("/api/loyalty/redeem", async (req, res) => {
  try {
    const { restaurantId, phone, pointsToRedeem, tableNumber } = req.body ?? {};
    const restId = String(restaurantId ?? "").trim();
    const cleanPhone = normalizePhone(phone);
    const pts = Number(pointsToRedeem);

    if (!restId || !cleanPhone) return res.status(400).json({ ok: false, error: "restaurantId and phone are required" });
    if (!pts || pts <= 0) return res.status(400).json({ ok: false, error: "pointsToRedeem must be a positive number" });

    const fifoQueue = await rewardsEngine.buildFifoQueue(db, restId, cleanPhone);
    const totalAvailable = fifoQueue.reduce((sum, item) => sum + item.available, 0);

    if (pts > totalAvailable) {
      return res.status(400).json({
        ok: false,
        error: `Insufficient points. Available: ${totalAvailable}, Requested: ${pts}`,
        availableBalance: totalAvailable
      });
    }

    const loyDoc = await db.collection('marketing').doc(`${restId}_loyalty`).get();
    const redeemRules = loyDoc.exists ? (loyDoc.data().redeemRules || []) : [];
    const discount = rewardsEngine.calculateDiscountForPoints(pts, redeemRules);

    if (discount <= 0) {
      return res.status(400).json({ ok: false, error: "No matching redeem rule for this point amount" });
    }

    // Drain soonest-expiring batches first (same FIFO logic as order creation)
    let remaining = pts;
    const redemptionBreakdown = [];
    for (const item of fifoQueue) {
      if (remaining <= 0) break;
      const consume = Math.min(remaining, item.available);
      redemptionBreakdown.push({ sourceOrderId: item.orderId, amount: consume });
      remaining -= consume;
    }

    // A zero-amount, non-active "redemption order" — recognized by the balance/CRM
    // endpoints via: earned === 0 && pointsRedeemed > 0. status "Redeemed" keeps it
    // out of ACTIVE_ORDER_STATUSES so it never shows up on the live table/KDS views.
    const redemptionRecord = {
      restaurantId: restId,
      tableNumber: tableNumber || "",
      customerPhone: cleanPhone,
      orderNumber: `RDM-${Math.floor(1000 + Math.random() * 9000)}`,
      items: [],
      totalAmount: 0,
      status: "Redeemed",
      pointsEarned: 0,
      pointsRedeemed: pts,
      discountApplied: discount,
      pointsRedeemedFromThis: 0,
      pointsRedeemedBreakdown: [],
      consumed: false,
      receivedAt: new Date().toISOString()
    };

    const batch = db.batch();
    const redemptionRef = db.collection('orders').doc();
    batch.set(redemptionRef, { ...redemptionRecord, [HISTORY_INDEX_FIELD]: historyMetadata(redemptionRecord) });
    for (const entry of redemptionBreakdown) {
      batch.update(db.collection('orders').doc(entry.sourceOrderId), {
        pointsRedeemedFromThis: admin.firestore.FieldValue.increment(entry.amount)
      });
    }
    await batch.commit();

    io.to(restaurantRoomName(restId)).emit("offers_updated"); // live-refresh Offers/loyalty data everywhere

    return res.json({ ok: true, pointsRedeemed: pts, discountApplied: discount, redemptionId: redemptionRef.id });
  } catch (err) {
    console.error("LOYALTY REDEEM ERROR:", err);
    return res.status(500).json({ ok: false, error: "Failed to redeem points" });
  }
});

app.delete("/api/calendar/:id", async (req, res) => {
  try {
    await db.collection("calendar").doc(req.params.id).delete();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});


// ===========================================================================



app.get("/api/notifications/:restId", async (req, res) => {
  try {
    const restId = String(req.params.restId ?? "").trim();
    if (!restId) return res.status(400).json({ ok: false, error: "restId is required" });
    const limit = Number(req.query.limit) || 30;
    const [notifications, unreadCount] = await Promise.all([
      notificationEngine.getNotifications(db, restId, limit),
      notificationEngine.getUnreadCount(db, restId)
    ]);
    return res.json({ ok: true, notifications, unreadCount });
  } catch (err) {
    console.error("GET NOTIFICATIONS ERROR:", err);
    return res.status(500).json({ ok: false, error: "Failed to fetch notifications" });
  }
});

function notificationMutation(operation) {
  return httpSecurity.wrap(async (req, res) => {
    await notificationEngine.updateNotifications(db, security, req.principal, operation, req.params);
    res.json({ ok: true });
  });
}
app.put("/api/notifications/:id/read", notificationMutation('read'));
app.put("/api/notifications/:restId/mark-all-read", notificationMutation('read-all'));
app.delete("/api/notifications/:id", notificationMutation('delete'));

app.use((_req, res) => res.status(404).json({ ok: false, code: "NOT_FOUND", error: "Unknown endpoint" }));
app.use(httpSecurity.errorResponse);

return {
  app, httpServer, io,
  background: { orderProjectionTask, idleSessionTask, kitchenProjectionTask },
  close: async () => {
    for (const timer of timers) { clearInterval(timer); clearTimeout(timer); }
    timers.clear();
    await new Promise(resolve => io.close(resolve));
  },
};
}

module.exports = { createApplication, createBackgroundTask };

if (require.main === module) {
  // Test scripts do not enter this branch or read the application's .env.
  if (process.env.NODE_ENV !== 'test' && !process.env.NODE_TEST_CONTEXT) {
    require('dotenv').config({ path: require('path').join(__dirname, '.env') });
  }
  const { loadRuntimeConfig, initializeDatabase } = require('./config/runtime');
  const config = loadRuntimeConfig();
  const database = initializeDatabase(config);
  const application = createApplication({ db: database.db, config, backgroundTasks: config.mode !== 'test' });
  application.httpServer.listen(config.port, config.host, () => {
    console.log(`Reztro API listening in ${config.mode} mode on ${config.host}:${config.port}`);
  });
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await application.close();
    await database.close();
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
