'use strict';
const assert = require('node:assert/strict');
// Firebase CLI injects this exact demo metadata into emulators:exec children.
// Validate it before removing it; ordinary tests still reject FIREBASE_CONFIG.
function stripDemoCliConfig(env) {
  const project = env.FIREBASE_PROJECT_ID;
  if (!/^demo-reztro-[a-z0-9-]+$/.test(project || '') || env.GCLOUD_PROJECT !== project) {
    throw new Error('Emulator child requires matching explicit demo project IDs');
  }
  assert.deepEqual(JSON.parse(env.FIREBASE_CONFIG || 'null'), {
    projectId: project,
    storageBucket: `${project}.appspot.com`,
    databaseURL: `https://${project}.firebaseio.com`,
  }, 'Refuse unexpected or non-demo CLI metadata');
  delete env.FIREBASE_CONFIG;
}
module.exports = { stripDemoCliConfig };
if (require.main === module) {
  stripDemoCliConfig(process.env);
  require('./run-tests.cjs');
}
