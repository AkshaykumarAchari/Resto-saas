'use strict';

// No dotenv, credentials, network, timers or Firebase initialization on import.
function assertEmulatorEnvironment(env) {
  const projectId = env.FIREBASE_PROJECT_ID;
  if (!/^demo-reztro-[a-z0-9-]+$/.test(projectId || '')) {
    throw new Error('Local/test Firestore requires a disposable demo-reztro-* project');
  }
  if (!/^(127\.0\.0\.1|localhost):[1-9]\d{0,4}$/.test(env.FIRESTORE_EMULATOR_HOST || '') ||
      Number(env.FIRESTORE_EMULATOR_HOST.split(':')[1]) > 65535) {
    throw new Error('Local/test Firestore requires an explicit loopback FIRESTORE_EMULATOR_HOST');
  }
  for (const key of ['GOOGLE_APPLICATION_CREDENTIALS', 'FIREBASE_CONFIG', 'FIREBASE_TOKEN']) {
    if (env[key]) throw new Error(`Remove ${key} from the disposable test environment`);
  }
  for (const key of ['GCLOUD_PROJECT', 'GOOGLE_CLOUD_PROJECT']) {
    if (env[key] && env[key] !== projectId) throw new Error(`Conflicting ${key}`);
  }
  return projectId;
}

function loadRuntimeConfig(env = process.env) {
  const mode = env.REZTRO_ENV || 'local';
  if (!['local', 'test', 'staging', 'production'].includes(mode)) throw new Error('Invalid REZTRO_ENV');
  if (env.NODE_TLS_REJECT_UNAUTHORIZED === '0') throw new Error('TLS certificate verification must remain enabled');
  const local = mode === 'local' || mode === 'test';
  if ((env.NODE_ENV === 'test' || env.NODE_TEST_CONTEXT) && !local) {
    throw new Error('Test processes cannot use staging/production Firestore');
  }
  let projectId;
  if (local) {
    projectId = assertEmulatorEnvironment(env);
  } else {
    projectId = env.FIREBASE_PROJECT_ID;
    if (!projectId || projectId.startsWith('demo-') || env.FIRESTORE_EMULATOR_HOST) {
      throw new Error('Cloud mode requires an explicit non-demo FIREBASE_PROJECT_ID and no emulator');
    }
    if (!env.GOOGLE_APPLICATION_CREDENTIALS) throw new Error('Cloud credentials must be explicitly configured outside source');
  }
  const jwtSecret = env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32 || /default-secret|change-me|replace-me/i.test(jwtSecret)) {
    throw new Error('JWT_SECRET must be explicitly set to a strong secret of at least 32 characters');
  }
  const origins = (env.ALLOWED_ORIGINS || (local ? 'http://localhost:5173' : '')).split(',').map(s => s.trim()).filter(Boolean);
  if (!origins.length) throw new Error('ALLOWED_ORIGINS is required');
  for (const origin of origins) {
    let url;
    try { url = new URL(origin); } catch { throw new Error('Invalid ALLOWED_ORIGINS URL'); }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin || url.username || url.password || (!local && url.protocol !== 'https:')) {
      throw new Error('Allowed origins must be exact HTTP(S) origins; cloud requires HTTPS');
    }
  }
  const port = Number(env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  const presenceScope = env.REZTRO_PRESENCE_SCOPE || (local ? 'single-instance' : 'unavailable');
  if (!['single-instance', 'unavailable'].includes(presenceScope)) throw new Error('Invalid REZTRO_PRESENCE_SCOPE');
  return Object.freeze({ mode, projectId, local, jwtSecret, origins, port, presenceScope, host: env.HOST || '127.0.0.1' });
}

function initializeDatabase(config, env = process.env, admin = require('firebase-admin')) {
  // Recheck at connection time. Never fall through to ADC if the emulator is absent.
  const checked = loadRuntimeConfig(env);
  if ((process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) && !checked.local) {
    throw new Error('A test process cannot initialize cloud Firestore even with an injected environment');
  }
  if (checked.projectId !== config.projectId || checked.mode !== config.mode) throw new Error('Runtime/database configuration mismatch');
  const options = { projectId: checked.projectId };
  if (!checked.local) options.credential = admin.credential.applicationDefault();
  const firebaseApp = admin.initializeApp(options, `reztro-${require('crypto').randomUUID()}`);
  const db = firebaseApp.firestore();
  // The installed REST fallback requests ADC even for an emulator. Local gRPC
  // uses an explicit insecure loopback channel; cloud retains verified REST/TLS.
  db.settings({ preferRest: !checked.local, ...(checked.local ? { host: env.FIRESTORE_EMULATOR_HOST, ssl: false } : {}) });
  return { db, close: () => firebaseApp.delete() };
}

async function checkLocalDatabase(config, env = process.env) {
  if (!config.local) return; // Cloud diagnosis uses the actual SDK error, never a local fallback.
  assertEmulatorEnvironment(env);
  const [host, port] = env.FIRESTORE_EMULATOR_HOST.split(':');
  await new Promise((resolve, reject) => {
    const socket = require('node:net').connect({ host, port: Number(port) });
    socket.setTimeout(2000);
    socket.once('connect', () => { socket.destroy(); resolve(); });
    socket.once('error', reject);
    socket.once('timeout', () => { socket.destroy(); const error = new Error('Local emulator connection timeout'); error.code = 'ETIMEDOUT'; reject(error); });
  });
}

module.exports = { assertEmulatorEnvironment, loadRuntimeConfig, initializeDatabase, checkLocalDatabase };
