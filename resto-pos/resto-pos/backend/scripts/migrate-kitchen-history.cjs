'use strict';

const { inspectHistory, advanceHistory, withdrawHistory } = require('../kitchen-history-migration');
const { assertEmulatorEnvironment, loadRuntimeConfig, initializeDatabase, checkLocalDatabase } = require('../config/runtime');

async function main() {
  const [mode, tenant, limit = '100', batches = '1', after] = process.argv.slice(2);
  const size = Number(limit);
  const steps = Number(batches);
  if (!['dry-run', 'verify', 'advance', 'withdraw'].includes(mode) || !Number.isInteger(steps) || steps < 1 ||
      steps > 100 || (after && !['dry-run', 'verify'].includes(mode)) || process.argv.length > 7) {
    throw new Error('Usage: migrate-kitchen-history.cjs dry-run|verify|advance|withdraw TENANT [limit] [batches] [after]');
  }
  const env = process.env;
  const project = assertEmulatorEnvironment(env);
  if (!/^demo-reztro-4b01r1-[a-z0-9-]+$/.test(project) || env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:28085' ||
      env.REZTRO_ENV !== 'test' || env.METADATA_SERVER_DETECTION !== 'none') {
    throw new Error('History migration is restricted to the isolated Step 4B-01-R1 synthetic test lane');
  }
  const config = loadRuntimeConfig(env);
  await checkLocalDatabase(config, env);
  const { db, close } = initializeDatabase(config, env);
  try {
    if (mode === 'withdraw') {
      await withdrawHistory(db, tenant);
      console.log(JSON.stringify({ tenant, phase: 'withdrawn' }));
      return;
    }
    let cursor = after;
    for (let step = 0; step < steps; step++) {
      const result = mode === 'advance' ? await advanceHistory(db, tenant, size) :
        await inspectHistory(db, tenant, { size, after: cursor });
      console.log(JSON.stringify(result));
      if (mode === 'verify' && result.inconsistent?.length || result.phase === 'blocked') process.exitCode = 1;
      cursor = result.after;
      if (mode === 'advance' ? ['ready', 'blocked'].includes(result.phase) : !cursor) break;
    }
  } finally {
    await close();
  }
}

main().catch(error => {
  console.error('History migration stopped:', error.message);
  process.exitCode = 1;
});
