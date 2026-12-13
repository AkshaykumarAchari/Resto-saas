'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const ts = require('typescript');
const exportsForPaging = {};
const code = ts.transpileModule(readFileSync('src/pages/kitchen/kitchenPaging.ts', 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
new Function('exports', code)(exportsForPaging);
const { loadKitchenActive, loadKitchenHistoryPage, parseKitchenPage, pageLink, pageWindow } = exportsForPaging;
const time = '2026-12-12T08:00:00.000Z';
const order = _id => ({ _id, items: [] });
const page = (ids, nextCursor = null) => ({ ok: true, segment: 'active', snapshotAt: time,
  orders: ids.map(order), nextCursor, complete: nextCursor === null });

test('active paging requests one bounded page at a time and deduplicates by document ID', async () => {
  const snapshots = [];
  const urls = [];
  await loadKitchenActive(async url => {
    urls.push(url);
    return urls.length === 1 ? page(['a','b'], 'next?') : page(['b','c']);
  }, '/active', new AbortController().signal, (rows, complete) => snapshots.push([rows.map(row => row._id), complete]));
  assert.deepEqual(urls, ['/active', '/active?cursor=next%3F']);
  assert.deepEqual(snapshots, [[['a','b'],false], [['a','b','c'],true]]);
});

test('invalid envelopes, mixed generation, and repeating continuations cannot mark the board complete', async () => {
  for (const value of [null, {}, {...page([]), ok:false}, {...page([]), nextCursor:'x'}, {...page(['a']), orders:[{}]}]) {
    assert.throws(() => parseKitchenPage(value), /Invalid Kitchen page/);
  }
  assert.throws(() => parseKitchenPage(page([]), '2026-12-12T08:01:00Z'), /Invalid Kitchen page/);
  const seen = [];
  await assert.rejects(loadKitchenActive(async () => page(['a'], 'repeat'), '/active', new AbortController().signal,
    (_rows, complete) => seen.push(complete)), /Invalid Kitchen continuation/);
  assert.deepEqual(seen, [false]);
  assert.equal(pageLink('/history?filter=online', 'cursor'), '/history?filter=online&cursor=cursor');
});

test('a superseded active read publishes no stale pages even if its response settles later', async () => {
  const controller = new AbortController();
  let release;
  const response = new Promise(resolve => { release = resolve; });
  const callbacks = [];
  const request = loadKitchenActive(() => response, '/active', controller.signal, value => callbacks.push(value));
  controller.abort();
  release(page(['a']));
  await assert.rejects(request, { name: 'AbortError' });
  assert.deepEqual(callbacks, []);
});
test('history follows bounded compatibility continuations and retains the Unknown segment', async () => {
  const urls = [];
  const result = await loadKitchenHistoryPage(async path => {
    urls.push(path);
    return urls.length === 1 ? { ...page([], 'scan'), segment: 'scanning' } : { ...page(['a']), segment: 'unknown' };
  }, '/history?filter=online', null, undefined, new AbortController().signal);
  assert.deepEqual(urls, ['/history?filter=online', '/history?filter=online&cursor=scan']);
  assert.equal(result.segment, 'unknown');
  assert.equal(result.orders[0]._id, 'a');
});

test('Ready preview renders fifteen tickets and clamps continuation after an authorized Clear', () => {
  const tickets = Array.from({length:18}, (_,i) => 'ready-' + (i + 1));
  assert.deepEqual(pageWindow(tickets, 0).items, tickets.slice(0,15));
  assert.deepEqual(pageWindow(tickets, 1).items, ['ready-16','ready-17','ready-18']);
  assert.equal(pageWindow(tickets, 1).hasNext, false);
  assert.equal(pageWindow(tickets.slice(0,15), 1).index, 0);
  assert.equal(pageWindow([], 1).end, 0);
});

test('cards and KOT share truthful date handling without disturbing valid rendered time', () => {
  const helpers = {};
  const source = ts.transpileModule(readFileSync('src/pages/kitchen/kitchenTicketTime.ts', 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  new Function('exports', source)(helpers);
  for (const invalid of [undefined, null, '123', 'Unknown', '2026-02-30T12:00:00Z', {_seconds: 0, _nanoseconds: -1}]) {
    assert.equal(helpers.kitchenReceivedDate(invalid), null);
    assert.equal(helpers.receivedClock(helpers.kitchenReceivedDate(invalid)), 'Unknown');
  }
  const raw = '2026-12-12T09:15:00+05:30';
  assert.equal(helpers.kitchenReceivedDate(raw).toISOString(), new Date(raw).toISOString());
  assert.equal(helpers.receivedClock(helpers.kitchenReceivedDate(raw)),
    new Date(raw).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}));
  assert.equal(helpers.kitchenReceivedDate({_seconds: 1, _nanoseconds: 600000000}).getTime(), 1600);
});
