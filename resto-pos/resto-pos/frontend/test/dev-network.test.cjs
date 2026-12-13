const test = require('node:test');
const assert = require('node:assert/strict');
const { networkConfig, parseArgs } = require('../../scripts/dev-network.cjs');
const entry = (address, family = 'IPv4', internal = false) => ({ address, family, internal });

test('macOS and Windows interface shapes produce the same complete LAN config', () => {
  const mac = networkConfig({ lo0: [entry('127.0.0.1', 'IPv4', true)], en0: [entry('192.168.1.5'), entry('fe80::1', 'IPv6')] });
  const windows = networkConfig({ 'Wi-Fi': [entry('192.168.1.5', 4)], Ethernet: [entry('169.254.1.2')], VPN: [entry('203.0.113.1')] });
  assert.deepEqual(mac, windows);
  assert.equal(mac.frontendEnv.VITE_FRONTEND_URL, 'http://192.168.1.5:5173');
  assert.equal(mac.frontendEnv.VITE_BACKEND_URL, 'http://192.168.1.5:5000');
  assert.equal(mac.backendEnv.HOST, '0.0.0.0');
  assert.equal(mac.backendEnv.ALLOWED_ORIGINS, 'http://localhost:5173,http://127.0.0.1:5173,http://192.168.1.5:5173');
  assert.equal('FIRESTORE_EMULATOR_HOST' in mac.backendEnv, false);
});

test('ambiguous, absent, public and unassigned interfaces cannot silently select an unusable QR host', () => {
  const interfaces = { wifi: [entry('10.0.0.2')], vpn: [entry('172.16.0.2')] };
  assert.throws(() => networkConfig(interfaces), /Multiple LAN addresses/);
  assert.equal(networkConfig(interfaces, '10.0.0.2').ip, '10.0.0.2');
  assert.throws(() => networkConfig(interfaces, '192.168.1.99'), /assigned/);
  for (const address of ['127.0.0.1', '169.254.1.2', '172.32.0.1', '8.8.8.8', '192.168.999.1']) {
    assert.throws(() => networkConfig({ adapter: [entry(address)] }), /No private LAN/);
  }
});

test('fresh detection handles an IP change without changing files or retaining the old address', () => {
  const old = networkConfig({ adapter: [entry('192.168.1.5')] });
  const fresh = networkConfig({ adapter: [entry('192.168.1.6')] });
  assert.notEqual(old.frontend, fresh.frontend);
  assert.ok(!fresh.backendEnv.ALLOWED_ORIGINS.includes('192.168.1.5'));
  assert.deepEqual(parseArgs(['--print', '--ip', '192.168.1.6']), { print: true, ip: '192.168.1.6' });
  assert.throws(() => parseArgs(['--ip']), /Usage/);
});
