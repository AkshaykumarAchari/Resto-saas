'use strict';

const { performance } = require('node:perf_hooks');
const { fail } = require('./security');

const PROCESS_CONCURRENCY = 8;
const TENANT_CONCURRENCY = 2;
const MAX_TRACKED_TENANTS = 2048;
const TENANT_BURST = 16;
const PROCESS_BURST = 48;
const TENANT_REFILL_PER_MS = 8 / 1000;
const PROCESS_REFILL_PER_MS = 32 / 1000;
const IDLE_MS = 60_000;

function busy() {
  fail(429, 'KITCHEN_HISTORY_BUSY', 'History is busy. Try again shortly');
}

function refill(bucket, time, capacity, rate) {
  return Math.min(capacity, bucket.tokens + (time - bucket.time) * rate);
}

function createHistoryAdmission(clock = () => performance.now()) {
  const tenants = new Map();
  const sessions = new Set();
  const global = { tokens: PROCESS_BURST, time: clock() };
  let nextCleanup = global.time + IDLE_MS;

  return (tenant, session) => {
    if (sessions.size >= PROCESS_CONCURRENCY || sessions.has(session)) busy();
    const time = clock();
    if (time >= nextCleanup) {
      for (const [id, entry] of tenants) {
        if (!entry.pending && time - entry.time >= IDLE_MS) tenants.delete(id);
      }
      nextCleanup = time + IDLE_MS;
    }
    let entry = tenants.get(tenant);
    if (!entry) {
      if (tenants.size >= MAX_TRACKED_TENANTS) busy();
      entry = { pending: 0, tokens: TENANT_BURST, time };
      tenants.set(tenant, entry);
    }
    const tenantTokens = refill(entry, time, TENANT_BURST, TENANT_REFILL_PER_MS);
    const processTokens = refill(global, time, PROCESS_BURST, PROCESS_REFILL_PER_MS);
    if (entry.pending >= TENANT_CONCURRENCY || tenantTokens < 1 || processTokens < 1) busy();

    entry.tokens = tenantTokens - 1;
    entry.time = time;
    global.tokens = processTokens - 1;
    global.time = time;
    entry.pending++;
    sessions.add(session);
    return () => {
      entry.pending--;
      sessions.delete(session);
    };
  };
}

module.exports = { createHistoryAdmission };
