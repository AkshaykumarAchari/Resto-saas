'use strict';
// Defense in depth for ordinary test processes, including accidentally loaded SDKs.
const { assertEmulatorEnvironment } = require('../config/runtime');
assertEmulatorEnvironment(process.env);
if (process.env.NODE_ENV !== 'test') throw new Error('Network guard requires NODE_ENV=test');
const allowed = new Set(['127.0.0.1', 'localhost', '::1']);
function assertHost(host) {
  if (!allowed.has(host || 'localhost')) throw new Error('Test network guard: non-loopback network blocked');
}
const net = require('node:net');
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const normalized = Array.isArray(args[0]) ? args[0] : args;
  const first = normalized[0];
  if (typeof first === 'object') {
    if (first.path) throw new Error('Test network guard: IPC blocked');
    assertHost(first.host);
  } else {
    if (typeof first === 'string' && !/^\d+$/.test(first)) throw new Error('Test network guard: IPC blocked');
    assertHost(typeof normalized[1] === 'string' ? normalized[1] : 'localhost');
  }
  return connect.apply(this, args);
};
const dns = require('node:dns');
const lookup = dns.lookup;
dns.lookup = function (host, ...args) { assertHost(host); return lookup.call(this, host, ...args); };
module.exports = { assertHost };

// Do not let a mistakenly imported live probe or ADC discovery read local secrets.
const fs = require('node:fs');
function assertFile(file) {
  const value = file instanceof URL ? file.pathname : typeof file === 'string' ? file : '';
  if (/(^|[/\\])\.env(?:\.[^/\\]+)?$|service-account[^/\\]*\.json$|application_default_credentials\.json$/.test(value)) {
    throw new Error('Test credential guard: credential/environment file access blocked');
  }
}
for (const key of ['readFileSync', 'readFile', 'createReadStream', 'openSync', 'open']) {
  const original = fs[key];
  fs[key] = function (file, ...args) { assertFile(file); return original.call(this, file, ...args); };
}
const readAsync = fs.promises.readFile;
fs.promises.readFile = function (file, ...args) { assertFile(file); return readAsync.call(this, file, ...args); };
