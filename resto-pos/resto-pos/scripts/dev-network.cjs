'use strict';
// Opt-in LAN development. No source/.env writes and no Firestore configuration changes.
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');

function privateIPv4(address) {
  if (net.isIP(address) !== 4) return false;
  const [a, b] = address.split('.').map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function networkConfig(interfaces = os.networkInterfaces(), selectedIP) {
  const candidates = [...new Set(Object.values(interfaces).flat().filter(entry =>
    entry && !entry.internal && (entry.family === 'IPv4' || entry.family === 4) && privateIPv4(entry.address)
  ).map(entry => entry.address))].sort();
  if (!candidates.length) throw new Error('No private LAN IPv4 found. Connect to Wi-Fi/Ethernet first.');
  if (selectedIP && !candidates.includes(selectedIP)) throw new Error('--ip must be a private IPv4 assigned to this computer.');
  if (!selectedIP && candidates.length !== 1) {
    throw new Error(`Multiple LAN addresses found: ${candidates.join(', ')}. Select the Wi-Fi/Ethernet address with --ip <address>.`);
  }
  const ip = selectedIP || candidates[0];
  const frontend = `http://${ip}:5173`;
  const backend = `http://${ip}:5000`;
  return {
    ip, frontend, backend,
    backendEnv: { HOST: '0.0.0.0', PORT: '5000',
      ALLOWED_ORIGINS: ['http://localhost:5173', 'http://127.0.0.1:5173', frontend].join(',') },
    frontendEnv: { VITE_FRONTEND_URL: frontend, VITE_BACKEND_URL: backend },
  };
}

function parseArgs(args) {
  let print = false;
  let ip;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--print') print = true;
    else if (args[i] === '--ip' && args[i + 1] && !ip) ip = args[++i];
    else throw new Error('Usage: node scripts/dev-network.cjs [--print] [--ip <private IPv4>]');
  }
  return { print, ip };
}

function requireFreePort(port) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', error => reject(new Error(`Port ${port} is unavailable (${error.code}). Stop the existing dev server, then rerun dev:lan.`)));
    server.listen(port, '0.0.0.0', () => server.close(resolve));
  });
}

function requireEmulator() {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: '127.0.0.1', port: 8085 });
    socket.setTimeout(2000);
    socket.once('connect', () => { socket.destroy(); resolve(); });
    socket.once('error', () => reject(new Error('Start the separate Firestore emulator on 127.0.0.1:8085 first.')));
    socket.once('timeout', () => { socket.destroy(); reject(new Error('Local Firestore emulator connection timed out.')); });
  });
}

async function main(args = process.argv.slice(2)) {
  const options = parseArgs(args);
  const config = networkConfig(os.networkInterfaces(), options.ip);
  console.log(JSON.stringify({ adminURL: `${config.frontend}/admin.html`,
    backendURL: config.backend, ...config.frontendEnv, ...config.backendEnv,
    FIRESTORE_EMULATOR_HOST: '127.0.0.1:8085' }, null, 2));
  console.log('IP detection runs at startup. After an IP change, restart dev:lan, reload admin and download/reprint QR images; keep the existing tokens.');
  if (options.print) {
    console.log('Preview only; nothing changed. Start both servers with: node scripts/dev-network.cjs');
    return;
  }

  const fs = require('node:fs');
  const dotenv = require(path.join(root, 'backend/node_modules/dotenv'));
  const envFile = path.join(root, 'backend/.env');
  const fileEnv = fs.existsSync(envFile) ? dotenv.parse(fs.readFileSync(envFile)) : {};
  const backendEnv = { ...fileEnv, ...process.env, ...config.backendEnv };
  const { loadRuntimeConfig } = require(path.join(root, 'backend/config/runtime'));
  const runtime = loadRuntimeConfig(backendEnv);
  if (runtime.mode !== 'local' || runtime.projectId !== 'demo-reztro-local' ||
      backendEnv.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8085') {
    throw new Error('dev:lan requires REZTRO_ENV=local, FIREBASE_PROJECT_ID=demo-reztro-local and FIRESTORE_EMULATOR_HOST=127.0.0.1:8085.');
  }
  await requireEmulator();
  await requireFreePort(5000);
  await requireFreePort(5173);

  // Launch Node directly: no shell syntax, .cmd executable or OS-specific IP command.
  // Backend .env values are never passed to the frontend process.
  const children = [
    spawn(process.execPath, [path.join(root, 'backend/server.js')], {
      cwd: path.join(root, 'backend'), env: backendEnv, stdio: 'inherit',
    }),
    spawn(process.execPath, [path.join(root, 'frontend/node_modules/vite/bin/vite.js'),
      '--host', '0.0.0.0', '--port', '5173', '--strictPort'], {
      cwd: path.join(root, 'frontend'),
      env: { ...process.env, NODE_ENV: 'development', ...config.frontendEnv }, stdio: 'inherit',
    }),
  ];
  let stopping = false;
  const stop = code => {
    if (stopping) return;
    stopping = true;
    process.exitCode = code;
    for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
    const timer = setTimeout(() => {
      for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }, 5000);
    timer.unref();
  };
  for (const child of children) {
    child.once('error', error => { console.error(`Dev server failed: ${error.message}`); stop(1); });
    child.once('exit', code => { if (!stopping) stop(code || 1); });
  }
  process.once('SIGINT', () => stop(0));
  process.once('SIGTERM', () => stop(0));
}

module.exports = { networkConfig, privateIPv4, parseArgs, main };
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
