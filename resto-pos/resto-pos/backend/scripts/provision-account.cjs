'use strict';

// Operator-only first platform bootstrap or restaurant owner bootstrap/reset; never mounted as an HTTP endpoint.
// Read a JSON record from stdin, not command-line password arguments or live .env.
async function main() {
  const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
  const { createSecurity } = require('../security');
  const config = loadRuntimeConfig();
  if (process.argv.length !== 4 || !['--bootstrap-owner', '--bootstrap-platform', '--recover-platform', '--authorize-platform'].includes(process.argv[2]) || process.argv[3] !== config.mode) {
    throw new Error('Usage: node scripts/provision-account.cjs --bootstrap-owner|--bootstrap-platform <explicit REZTRO_ENV>; supply JSON on stdin');
  }
  if (process.stdin.isTTY) throw new Error('Supply provisioning JSON securely on stdin; passwords are never CLI arguments');
  let content = '';
  for await (const chunk of process.stdin) {
    content += chunk;
    if (Buffer.byteLength(content) > 16384) throw new Error('Provisioning input is too large');
  }
  const input = JSON.parse(content);
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid provisioning input');
  const platform = process.argv[2] !== '--bootstrap-owner';
  const recovery = ['--recover-platform', '--authorize-platform'].includes(process.argv[2]);
  const allowed = recovery ? ['login', 'password', 'reason', 'verificationReference', 'expectedVersion', 'capabilities'] : platform ? ['login', 'password', 'name', 'reason'] : ['login', 'password', 'restaurantId', 'role', 'adminId', 'reason'];
  if (Object.keys(input).some(key => !allowed.includes(key))) throw new Error('Unexpected provisioning field');
  const runtime = initializeDatabase(config);
  try {
    const security = createSecurity({ db: runtime.db, config, realm: platform ? 'platform' : 'restaurant' });
    if (recovery) await security.recoverPlatform(input, process.argv[2] === '--authorize-platform');
    else if (platform) await security.bootstrapPlatform(input);
    else await security.provision(input, null, true);
    console.log(recovery ? 'Controlled platform recovery completed; sessions revoked. No credentials printed.' : platform ? 'First platform administrator created. No credentials are printed.' : 'Owner provisioned/reset; existing sessions revoked. No credentials are printed.');
  } finally { await runtime.close(); }
}

if (require.main === module) main().catch(() => {
  console.error('Provisioning failed. Check explicit environment, input fields, existing tenant/profile and password policy. No input or credential details are logged.');
  process.exitCode = 1;
});
module.exports = { main };
