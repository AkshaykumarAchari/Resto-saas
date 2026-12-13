'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const { compileFunction } = require('node:vm');

const backend = path.resolve(__dirname, '../../../backend');
const file = path.join(backend, 'scripts/run-emulator.cjs');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'reztro-4b00-history-'));
const fixture = path.join(__dirname, 'history-cap.cjs').split(path.sep).join('/');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:28085');
const changes = [
  ['Number(port) === 18085', 'Number(port) === 28085', 1],
  ['websocketPort = 19150', 'websocketPort = 29150', 1],
  ['port: 14400', 'port: 24400', 1],
  ['port: 14500', 'port: 24500', 1],
  ["'demo-reztro-test'", '"demo-reztro-4b00-history"', 3],
  ["cwd: path.resolve(__dirname, '..')", 'cwd: ' + JSON.stringify(scratch), 1],
  ['node scripts/emulator-child.cjs --emulator', 'node ' + JSON.stringify(fixture), 1],
];
let source = fs.readFileSync(file, 'utf8');
for (const [original, replacement, count] of changes) {
  assert.equal(source.split(original).length - 1, count, original);
  source = source.replaceAll(original, replacement);
}
compileFunction(source, ['require', '__dirname'], { filename: file })(createRequire(file), path.dirname(file));