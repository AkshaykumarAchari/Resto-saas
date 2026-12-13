'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const { compileFunction } = require('node:vm');

const backend = path.resolve(__dirname, '../../../backend');
const file = path.join(backend, 'scripts/run-emulator.cjs');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'reztro-4b01r1-regression-'));
const project = 'demo-reztro-4b01r1-regression';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18085');
if (process.argv[2] === 'full') process.argv.length = 2;
const transforms = [
  ['Number(port) === 18085', 'Number(port) === 18085', 1],
  ['websocketPort = 19150', 'websocketPort = 19150', 1],
  ['port: 14400', 'port: 14400', 1],
  ['port: 14500', 'port: 14500', 1],
  ["'demo-reztro-test'", JSON.stringify(project), 3],
  ["cwd: path.resolve(__dirname, '..')", 'cwd: ' + JSON.stringify(scratch), 1],
  ['node scripts/emulator-child.cjs --emulator', 'node ' + JSON.stringify(path.join(backend, 'scripts/emulator-child.cjs').split(path.sep).join('/')) + ' --emulator', 1],
];
let source = fs.readFileSync(file, 'utf8');
for (const [original, updated, count] of transforms) {
  assert.equal(source.split(original).length - 1, count, original);
  source = source.replaceAll(original, updated);
}
compileFunction(source, ['require', '__dirname'], { filename: file })(createRequire(file), path.dirname(file));
