'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const backend = path.resolve(__dirname, '../../../backend');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:58085');
assert.equal(process.env.FIREBASE_PROJECT_ID, 'demo-reztro-4b01r1-capacity');
require(path.join(backend, 'scripts/emulator-child.cjs')).stripDemoCliConfig(process.env);
const env = { ...process.env, JWT_SECRET: randomBytes(32).toString('hex'), ALLOWED_ORIGINS: 'http://localhost:5173',
  METADATA_SERVER_DETECTION: 'none' };
const result = spawnSync(process.execPath, ['--require', path.join(backend, 'test/network-guard.cjs'),
  '--test', path.join(__dirname, 'capacity.cjs')], { cwd: backend, env, stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
