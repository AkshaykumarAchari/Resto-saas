'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createRequire}=require('node:module');
const {compileFunction}=require('node:vm');
const {randomBytes}=require('node:crypto');
const backend=path.resolve(__dirname,'../../../backend');
const root=path.resolve(backend,'..');
const envHost='127.0.0.1:28085';
const project='demo-reztro-f3-review-v2-error-shape';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,envHost);
function compile(source,file,dependencies=createRequire(file)) {
  compileFunction(source,['require','__dirname'],{filename:file})(dependencies,path.dirname(file));
}
function replace(source, old, value, occurrences=1) {
  assert.equal(source.split(old).length-1,occurrences,old);
  return source.replaceAll(old,value);
}
if (process.argv.length===2) {
  const file=path.join(backend,'scripts/run-emulator.cjs');
  const working=path.join(backend,'node_modules/.cache/reztro-4a-f3-independent-reacceptance-v1/firebase-work');
  fs.mkdirSync(working,{recursive:true});
  const replacement='node '+__filename.split(path.sep).join('/')+' --guarded';
  let source=fs.readFileSync(file,'utf8');
  source=replace(source,'Number(port) === 18085','Number(port) === 28085');
  source=replace(source,'websocketPort = 19150','websocketPort = 29150');
  source=replace(source,'port: 14400','port: 24400');
  source=replace(source,'port: 14500','port: 24500');
  source=replace(source,"'demo-reztro-test'",JSON.stringify(project),3);
  source=replace(source,"cwd: path.resolve(__dirname, '..')","cwd: "+JSON.stringify(working));
  source=replace(source,'node scripts/emulator-child.cjs --emulator',replacement);
  compile(source,file);
} else {
  assert.equal(process.argv[2],'--guarded');
  assert.equal(process.env.FIREBASE_PROJECT_ID,project);
  const local=createRequire(path.join(backend,'package.json'));
  local('./scripts/emulator-child.cjs').stripDemoCliConfig(process.env);
  local('./test/network-guard.cjs');
  Object.assign(process.env,{JWT_SECRET:randomBytes(32).toString('hex'),METADATA_SERVER_DETECTION:'none',ALLOWED_ORIGINS:'http://localhost:5173'});
  const harness=path.join(backend,'test/frontend-security.test.cjs');
  const original=fs.readFileSync(harness,'utf8');
  const continuation=fs.readFileSync(path.join(backend,'test/phase4a-auth-independent-browser.cjs'),'utf8');
  const originalStep=continuation.slice(continuation.indexOf('async function verifyTabContinuity('),continuation.indexOf('\nfunction runBrowser()')).trim();
  assert.match(originalStep,/assert\.equal\(Boolean\(profile\), false,/);
  const gate='  async function step(name, fn) {';
  const first="    await step('staff receipt title treats hostile table names as text, never executable HTML'";
  const last="    await step('01B portal recovers a real network failure and revocation returns to verified login'";
  const prefix=original.split(last)[0];
  const prerequisite=[
    '01B separate Company Portal verifies platform login and real empty dashboard',
    '01B Add Client UI creates pending draft, explicit approval generates permanent tenant',
    '01B secure owner activation and first-login setup preserve the generated restaurant ID',
    'F1 managed employee public identifiers on directory and both restaurant launch links',
  ];
  let focus=replace(prefix,gate,gate+'\n    if (!name.startsWith("Independent F3") && !'+JSON.stringify(prerequisite)+'.includes(name)) return;');
  const firstStep="    await step('Independent F3 original Admin replacement continuity', ("+originalStep+").bind(null,{ assert, base, browserCall, db, digest, pageFor, password, randomUUID, security, signIn, tenant }));\n";
  focus=replace(focus,first,first);
  const verify=require('./malformed-error-cases.cjs');
  const injection='    await ('+verify.toString()+')({ step, until, assert, base, browserCall, ownerPage, db, digest, pages, path, screenshotDir, onboardingTenant, scan, randomUUID, Socket: require("socket.io").Socket });\n';
  compile(focus+injection+original.slice(original.lastIndexOf('  } finally {')),harness);
}

