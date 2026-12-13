const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const configSource = fs.readFileSync('src/config.ts','utf8').replaceAll('import.meta.env','buildEnv');
const compiled = ts.transpileModule(configSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
function config(origin, env) {
  const context = { URL, exports: {}, buildEnv: env, window: { location: new URL(origin) } };
  vm.runInNewContext(compiled,context);
  return context.exports;
}
test('production uses serving origin; local development uses current host; explicit origins normalize', () => {
  assert.equal(config('https://restaurant.example',{ DEV: false }).API_URL,'https://restaurant.example/api');
  assert.equal(config('http://localhost:5173',{ DEV: true }).SOCKET_URL,'http://localhost:5000');
  const explicit = config('https://restaurant.example',{ DEV: false, VITE_BACKEND_URL: 'https://api.example/' });
  assert.equal(explicit.API_URL,'https://api.example/api');
});
test('reject mixed content, paths, credentials and non-HTTP origins', () => {
  for (const value of ['http://api.example','https://api.example/path','https://user:password@api.example','file:///tmp/api']) {
    assert.throws(() => config('https://restaurant.example',{ DEV: false, VITE_BACKEND_URL: value }));
  }
});
test('LAN launcher overrides localhost admin origin for QR, API and Socket.IO together', () => {
  const { networkConfig } = require('../../scripts/dev-network.cjs');
  const lan = networkConfig({ adapter: [{ address: '192.168.1.5', family: 'IPv4', internal: false }] });
  for (const origin of ['http://localhost:5173', lan.frontend]) {
    const resolved = config(origin, { DEV: true, ...lan.frontendEnv });
    assert.equal(resolved.MENU_BASE_URL, lan.frontend);
    assert.equal(resolved.API_URL, `${lan.backend}/api`);
    assert.equal(resolved.SOCKET_URL, lan.backend);
  }
});
function walk(dir) { return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]); }
function exact(file) {
  let dir = process.cwd();
  const parts = path.relative(dir, file).split(path.sep);
  for (const part of parts) {
    if (part !== '..' && !fs.readdirSync(dir).includes(part)) return false;
    dir = path.join(dir, part);
  }
  return true;
}
test('relative source imports use exact existing filename case on every platform', () => {
  for (const file of walk('src').filter(f=>/\.[tj]sx?$/.test(f))) {
    const source=fs.readFileSync(file,'utf8');
    for (const match of source.matchAll(/(?:from\s*|import\s*)['"](\.[^'"]+)['"]/g)) {
      const base=path.resolve(path.dirname(file),match[1]);
      const candidates=[base,...['.ts','.tsx','.js','.css','/index.ts','/index.tsx'].map(ext=>base+ext)];
      const found=candidates.find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());
      assert.ok(found,`${file}: unresolved ${match[1]}`);
      assert.ok(exact(found),`${file}: incorrect case ${match[1]}`);
    }
  }
});
