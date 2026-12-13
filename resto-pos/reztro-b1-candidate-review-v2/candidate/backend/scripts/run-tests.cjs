'use strict';
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { assertEmulatorEnvironment } = require('../config/runtime');
const emulator = process.argv[2] === '--emulator';
const tableBrowser = emulator && process.argv[3] === '--tables-browser';
const tableScope = emulator && process.argv[3] === '--tables';
const browser = tableBrowser || (emulator && process.argv[3] === '--browser');
const platform = emulator && process.argv[3] === '--platform';
const socket = emulator && process.argv[3] === '--socket';
const area = emulator && process.argv[3] === '--area';
const writeAudit = emulator && process.argv[3] === '--write-audit';
const lifecycle = emulator && process.argv[3] === '--lifecycle';
if (process.argv[3] && !tableScope && !socket && !browser && !platform && !area && !lifecycle && !writeAudit) throw new Error('Unknown integration mode');
if (process.argv[2] && !emulator) throw new Error('Unknown test mode');
// Fail before launching a test if the caller supplied cloud credentials/targets.
if (process.env.REZTRO_ENV && !['local', 'test'].includes(process.env.REZTRO_ENV)) {
  throw new Error('Automated tests refuse staging/production mode');
}
// Integration tests must receive the explicit target from the emulator launcher.
// Only the no-network baseline suite may supply its own disposable defaults.
const candidate = emulator ? { ...process.env } : {
  ...process.env,
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || 'demo-reztro-test',
  FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085',
};
assertEmulatorEnvironment(candidate);
if (candidate.NODE_TLS_REJECT_UNAUTHORIZED === '0') throw new Error('Tests refuse disabled TLS verification');
const env = {};
for (const key of ['PATH', 'HOME', 'TMPDIR', 'TEMP', 'SystemRoot', 'JAVA_HOME']) {
  if (process.env[key]) env[key] = process.env[key];
}
Object.assign(env, {
  NODE_ENV: 'test', REZTRO_ENV: 'test', METADATA_SERVER_DETECTION: 'none',
  FIREBASE_PROJECT_ID: candidate.FIREBASE_PROJECT_ID,
  FIRESTORE_EMULATOR_HOST: candidate.FIRESTORE_EMULATOR_HOST,
  JWT_SECRET: randomBytes(32).toString('hex'),
  ALLOWED_ORIGINS: 'http://localhost:5173',
});
if (tableBrowser) env.REZTRO_BROWSER_WORKFLOW = 'tables';
const tableTests = ['test/write-suspension-audit.test.cjs', 'test/security.test.cjs', 'test/session-lifecycle.test.cjs',
  'test/ordering.test.cjs', 'test/socket-security.test.cjs'];
const args = ['--require', path.resolve(__dirname, '../test/network-guard.cjs'), '--test',
  // Isolate suites sharing one emulator; explicit transaction races within suites remain concurrent.
  ...(emulator ? ['--test-concurrency=1'] : []),
  ...(tableScope ? tableTests : socket ? ['test/socket-security.test.cjs'] : writeAudit ? ['test/write-suspension-audit.test.cjs'] : lifecycle ? ['test/area-suspension.test.cjs', 'test/session-lifecycle.test.cjs', 'test/ordering.test.cjs', 'test/platform.test.cjs', 'test/socket-security.test.cjs'] : area ? ['test/area-suspension.test.cjs'] : platform ? ['test/platform.test.cjs'] : browser ? ['test/frontend-security.test.cjs'] : emulator ? ['test/write-suspension-audit.test.cjs', 'test/area-suspension.test.cjs', 'test/emulator.test.cjs', 'test/security.test.cjs', 'test/socket-security.test.cjs', 'test/session-lifecycle.test.cjs', 'test/ordering.test.cjs', 'test/platform.test.cjs'] : ['test/baseline.test.cjs', 'test/deferred-integrity.test.cjs'])];
const result = spawnSync(process.execPath, args, { cwd: path.resolve(__dirname, '..'), env, stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
