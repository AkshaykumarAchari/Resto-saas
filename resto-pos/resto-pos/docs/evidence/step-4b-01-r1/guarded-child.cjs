'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const backend = path.resolve(__dirname, '../../../backend');
const mode = process.argv[2];
assert.ok(['integration','browser','browser-indexed'].includes(mode));
assert.equal(process.env.FIREBASE_PROJECT_ID, 'demo-reztro-4b01r1-' + mode);
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:48085');
require(path.join(backend, 'scripts/emulator-child.cjs')).stripDemoCliConfig(process.env);
Object.assign(process.env, { JWT_SECRET: randomBytes(32).toString('hex'), ALLOWED_ORIGINS: 'http://localhost:5173',
  METADATA_SERVER_DETECTION: 'none', REZTRO_KITCHEN_EVIDENCE: __dirname });
const file = mode === 'browser' ? 'kitchen-paging-browser.cjs' : 'kitchen-paging-integration.cjs';
const result = spawnSync(process.execPath, ['--require', path.join(backend, 'test/network-guard.cjs'),
  '--test', mode === 'browser-indexed' ? path.join(__dirname, 'browser-indexed.cjs') : path.join(backend, 'test', file)], { cwd: backend, env: process.env, stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;