'use strict';

const { spawnSync } = require('node:child_process');
const path = require('node:path');

// A portable installation can be selected explicitly without changing PATH.
const candidates = process.env.REZTRO_PYTHON
  ? [[process.env.REZTRO_PYTHON]]
  : process.platform === 'win32' ? [['py', '-3'], ['python3'], ['python']] : [['python3'], ['python']];
for (const [command, ...prefix] of candidates) {
  const probe = spawnSync(command, [...prefix, '--version'], { encoding: 'utf8', windowsHide: true });
  if (probe.status !== 0 || !/^Python 3\./.test((probe.stdout + probe.stderr).trim())) continue;
  const result = spawnSync(command, [...prefix, '-X', 'utf8', path.join(__dirname, 'route-inventory.py'), ...process.argv.slice(2)],
    { stdio: 'inherit', windowsHide: true });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}
console.error('Python 3 is required. Set REZTRO_PYTHON to the executable path or add Python 3 to PATH.');
process.exitCode = 1;
