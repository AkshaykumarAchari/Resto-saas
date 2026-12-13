'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const { compileFunction } = require('node:vm');

const backend = path.resolve(__dirname, '../../../backend');
const file = path.join(backend, 'scripts/run-emulator.cjs');
const host = '127.0.0.1:48085';
const mode = process.argv[2];
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, host);
assert.ok(['integration','browser','review'].includes(mode));
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'reztro-4b01r-bounded-' + mode + '-'));
const child = path.join(__dirname, 'bounded-child.cjs').split(path.sep).join('/');
const transforms = [
  ['Number(port) === 18085', 'Number(port) === 48085', 1],
  ['websocketPort = 19150', 'websocketPort = 49150', 1],
  ['port: 14400', 'port: 44400', 1],
  ['port: 14500', 'port: 44500', 1],
  ["'demo-reztro-test'", "'demo-reztro-4b01r-bounded-" + mode + "'", 3],
  ["cwd: path.resolve(__dirname, '..')", 'cwd: ' + JSON.stringify(scratch), 1],
  ['node scripts/emulator-child.cjs --emulator', 'node ' + JSON.stringify(child) + ' ' + mode, 1],
];
let source = fs.readFileSync(file, 'utf8');
for (const [old, updated, count] of transforms) {
  assert.equal(source.split(old).length - 1, count, old);
  source = source.replaceAll(old, updated);
}
process.argv.length = 2;
compileFunction(source, ['require', '__dirname'], { filename: file })(createRequire(file), path.dirname(file));