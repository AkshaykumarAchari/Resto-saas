'use strict';
const { spawnSync } = require('node:child_process');
const { assertEmulatorEnvironment } = require('../config/runtime');
const mode = process.argv[2] || '';
const permittedModes = ['', '--identifiers', '--access', '--auth', '--presence', '--presence-browser', '--browser', '--tables-browser', '--tables', '--platform', '--socket', '--area', '--write-audit', '--lifecycle'];
if (!permittedModes.includes(mode)) throw new Error('Unknown emulator test mode');
if (process.env.REZTRO_ENV && !['local', 'test'].includes(process.env.REZTRO_ENV)) throw new Error('Emulator tests refuse cloud mode');
assertEmulatorEnvironment({ ...process.env,
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || 'demo-reztro-test',
  FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085',
});
if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') throw new Error('Emulator tests refuse disabled TLS');
const java = spawnSync('java', ['-version'], { encoding: 'utf8' });
if (java.status !== 0) throw new Error('Firestore emulator requires Java 21+ on PATH; no tests ran');
const javaText = java.stderr + java.stdout;
const major = Number(javaText.match(/version "(\d+)/)?.[1]);
if (!major || major < 21) throw new Error('Firestore emulator requires Java 21+; no tests ran');
const env = {};
const fs = require('node:fs');
const path = require('node:path');
const isolationDir = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'reztro-firebase-cli-'));
// An explicitly validated alternate loopback port keeps a developer's running
// emulator untouched. Materialize only test config; never edit firebase.json.
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
const [host, port] = emulatorHost.split(':');
const firebaseConfig = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../firebase.json'), 'utf8'));
for (const field of ['rules', 'indexes']) firebaseConfig.firestore[field] = path.resolve(__dirname, '../..', firebaseConfig.firestore[field]);
firebaseConfig.emulators.firestore = { ...firebaseConfig.emulators.firestore, host, port: Number(port) };
if (Number(port) === 18085) {
  firebaseConfig.emulators.firestore.websocketPort = 19150;
  firebaseConfig.emulators.hub = { host, port: 14400 };
  firebaseConfig.emulators.logging = { host, port: 14500 };
}
const configPath = path.join(isolationDir, 'firebase.json');
fs.writeFileSync(configPath, JSON.stringify(firebaseConfig));
// Never load a developer's cached Firebase login. HOME remains unchanged.
env.XDG_CONFIG_HOME = isolationDir;
env.FIREBASE_EMULATORS_PATH = require('node:path').join(require('node:os').tmpdir(), 'reztro-firestore-emulators');
for (const key of ['PATH', 'HOME', 'TMPDIR', 'JAVA_HOME']) if (process.env[key]) env[key] = process.env[key];
Object.assign(env, { CI: 'true', FIREBASE_CLI_DISABLE_TELEMETRY: '1', FIREBASE_PROJECT_ID: 'demo-reztro-test',
  FIRESTORE_EMULATOR_HOST: emulatorHost, REZTRO_ENV: 'test', NODE_ENV: 'test' });
const result = spawnSync(process.execPath, [require.resolve('firebase-tools/lib/bin/firebase'),
  'emulators:exec', '--only', 'firestore', '--project', 'demo-reztro-test',
  '--config', configPath, `node scripts/emulator-child.cjs --emulator${mode ? ' ' + mode : ''}`], { cwd: path.resolve(__dirname, '..'), stdio: 'inherit', env });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
