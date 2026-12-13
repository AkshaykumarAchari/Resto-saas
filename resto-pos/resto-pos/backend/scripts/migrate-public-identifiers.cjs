'use strict';

const { parseArgs } = require('node:util');
const { migratePage } = require('../identifier-migration');
const { initializeDatabase, loadRuntimeConfig } = require('../config/runtime');

async function main() {
  const { values } = parseArgs({ options: { kind: { type: 'string' }, after: { type: 'string' },
    record: { type: 'string' }, limit: { type: 'string' }, rendering: { type: 'string' },
    'apply-project': { type: 'string' } } });
  const config = loadRuntimeConfig();
  const apply = values['apply-project'] !== undefined;
  if (apply && values['apply-project'] !== config.projectId) throw new Error('Project confirmation mismatch');
  const runtime = initializeDatabase(config);
  try {
    const page = await migratePage(runtime.db, { kind: values.kind, after: values.after, record: values.record,
      apply, limit: Number(values.limit || 25), reviewedLatinName: values.rendering });
    console.log(JSON.stringify({ project: config.projectId, ...page }, null, 2));
    if (page.rows.some(row => ['review', 'unconfirmed'].includes(row.outcome))) process.exitCode = 2;
  } finally { await runtime.close(); }
}

main().catch(error => { console.error('Migration stopped:', error.code || 'CHECK_CONFIGURATION_OR_CONNECTION'); process.exitCode = 1; });
