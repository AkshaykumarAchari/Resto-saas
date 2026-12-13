'use strict';

const { FieldPath, Timestamp } = require('firebase-admin/firestore');
const { preparationStatus } = require('./order-history');

const HISTORY_INDEX_FIELD = 'kitchenHistoryV1';
const UNKNOWN = '0';
const INDEX_KEY = /^(?:0|1[0-9]{23})$/;
const FILTERS = ['history', 'dine-in', 'online'];

function receivedKey(value, id) {
  if (value instanceof Timestamp) return [value.seconds, value.nanoseconds, id];
  if (typeof value !== 'string' || /^\s*[+-]?\d+\s*$/.test(value)) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:T| |$)/.exec(value);
  if (iso) {
    const [, year, month, day] = iso;
    const midnight = new Date(Date.parse(year + '-' + month + '-' + day + 'T00:00:00Z'));
    if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== iso[0].slice(0, 10)) return null;
  }
  // ISO wall times without a zone have no shared device zone. Order them as UTC
  // without replacing the stored value that existing Kitchen cards render.
  const unzoned = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?$/.test(value);
  const millis = Date.parse(unzoned ? value + 'Z' : value);
  if (!Number.isFinite(millis)) return null;
  const seconds = Math.floor(millis / 1000);
  const precise = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d\.(\d{1,9})(?:Z|[+-]\d{2}:?\d{2})?$/.exec(value);
  return [seconds, precise ? Number(precise[1].padEnd(9, '0')) : (millis - seconds * 1000) * 1e6, id];
}

function matchesHistory(order, filter) {
  if (filter === 'dine-in') return order.orderType === 'dine-in';
  if (filter === 'online') return order.orderType === 'online' || order.orderType === 'pre-booked';
  const status = preparationStatus(order);
  return (status !== 'New' && status !== 'In-Progress') || Boolean(order.kitchen?.clearedAt);
}

function historyMetadata(order) {
  const key = receivedKey(order.receivedAt);
  // Store numeric components as a fixed-width string to avoid Firestore
  // rounding sub-microsecond precision on ISO strings stored as timestamps.
  const sort = key ? '1' + String(key[0] + 1e13).padStart(14, '0') + String(key[1]).padStart(9, '0') : UNKNOWN;
  return { sort, views: FILTERS.filter(filter => matchesHistory(order, filter)) };
}

function metadataMatches(stored, expected) {
  return stored?.sort === expected.sort && Array.isArray(stored.views) &&
    stored.views.length === expected.views.length &&
    expected.views.every((filter, index) => stored.views[index] === filter);
}

function historyIndexQuery(db, tenant, filter) {
  return db.collection('orders').where('restaurantId', '==', tenant)
    .where(HISTORY_INDEX_FIELD + '.views', 'array-contains', filter)
    .orderBy(HISTORY_INDEX_FIELD + '.sort', 'desc').orderBy(FieldPath.documentId(), 'asc');
}

function historyIndexControl(db, tenant) {
  return db.collection('platformControl').doc('kitchen-history-v1-' + tenant);
}

module.exports = { HISTORY_INDEX_FIELD, FILTERS, UNKNOWN, INDEX_KEY, receivedKey, matchesHistory,
  historyMetadata, metadataMatches, historyIndexQuery, historyIndexControl };
