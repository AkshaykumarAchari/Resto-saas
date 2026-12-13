// Visible legacy-debt check, NOT a clean typecheck. `npm run typecheck` remains raw tsc.
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const result = spawnSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--noEmit', '--pretty', 'false'], { encoding: 'utf8' });
const output = result.stdout + result.stderr;
const lines = output.trim().split('\n').filter(Boolean).map(s => s.replace(/\(\d+,\d+\)/, '').replace(/\r$/, '')).sort();
const expected = JSON.parse(readFileSync(require('node:path').join(__dirname, '../test/typecheck-baseline.json')));
if (result.error || ![0,2].includes(result.status) || JSON.stringify(lines) !== JSON.stringify(expected)) {
  console.error(output || result.error || 'Typecheck debt changed; review the baseline explicitly.');
  process.exitCode = 1;
} else {
  console.log(`Known-debt baseline matched: ${lines.length} existing unused-declaration diagnostics. Raw typecheck is NOT clean; no new diagnostics allowed.`);
}
