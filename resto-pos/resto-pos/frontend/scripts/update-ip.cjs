// Compatibility preview; share the same cross-platform detection as dev:lan.
require('../../scripts/dev-network.cjs').main(['--print', ...process.argv.slice(2)])
  .catch(error => { console.error(error.message); process.exitCode = 1; });
