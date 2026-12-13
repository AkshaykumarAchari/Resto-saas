'use strict';
// Reuse the repository launcher and its safety checks on dedicated loopback ports.
const assert = require('node:assert/strict');
const { readFileSync, mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const { compileFunction } = require('node:vm');
const backend = path.resolve(__dirname, '../../../backend');
const launcher = path.join(backend, 'scripts/run-emulator.cjs');
const fixture = path.join(__dirname, 'history-scale.cjs').split(path.sep).join('/');
const scratch = mkdtempSync(path.join(tmpdir(), 'reztro-4b01-scale-'));
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:58085');
const changes = [
  ['Number(port) === 18085', 'Number(port) === 58085', 1],
  ['websocketPort = 19150', 'websocketPort = 59150', 1],
  ['port: 14400', 'port: 54400', 1],
  ['port: 14500', 'port: 54500', 1],
  ["'demo-reztro-test'", "'demo-reztro-4b01-scale'", 3],
  ["cwd: path.resolve(__dirname, '..')", 'cwd: ' + JSON.stringify(scratch), 1],
  ['node scripts/emulator-child.cjs --emulator', 'node ' + JSON.stringify(fixture), 1],
];
let source = readFileSync(launcher, 'utf8');
for (const [old, replacement, count] of changes) {
  assert.equal(source.split(old).length - 1, count, old);
  source = source.replaceAll(old, replacement);
}
compileFunction(source, ['require', '__dirname'], { filename: launcher })(createRequire(launcher), path.dirname(launcher));