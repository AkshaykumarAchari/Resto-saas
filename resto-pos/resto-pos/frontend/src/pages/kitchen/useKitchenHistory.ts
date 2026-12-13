import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiFetch, getSession } from '../../utils/apiFetch';
import { loadKitchenHistoryPage } from './kitchenPaging';

type KeyedOrder = { _id: string };
type HistoryState<T> = {
  path: string | null;
  rows: { order: T; unknownTime: boolean }[];
  cursor: string | null;
  snapshotAt?: string;
  complete: boolean;
  status: 'loading' | 'checking' | 'loaded' | 'busy' | 'unavailable' | 'expired';
};

function initial<T>(path: string | null): HistoryState<T> {
  return { path, rows: [], cursor: null, complete: false, status: 'loading' };
}

function historyBusy(error: unknown) {
  return error instanceof ApiError && error.status === 429 && error.code === 'KITCHEN_HISTORY_BUSY';
}

function waitToRetry(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, 1000 + Math.random() * 250);
    signal.addEventListener('abort', onAbort, { once: true });
    if (signal.aborted) onAbort();
  });
}

async function requestHistory(url: string, signal: AbortSignal) {
  const original = getSession();
  const run = async () => (await apiFetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) },
    { reportNetworkError: false })).json();
  try {
    return await run();
  } catch (error) {
    if (!historyBusy(error) || !original) throw error;
    await waitToRetry(signal);
    signal.throwIfAborted();
    if (getSession()?.binding !== original.binding || original.principal.expiresAt <= Date.now()) throw error;
    return run();
  }
}

export function useKitchenHistory<T extends KeyedOrder>(path: string | null) {
  const [state, setState] = useState(() => initial<T>(path));
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async (from: HistoryState<T>) => {
    if (!path || request.current || from.complete) return;
    const read = new AbortController();
    request.current = read;
    setState({ ...from, status: 'loading' });
    try {
      const page = await loadKitchenHistoryPage<T>(
        requestHistory, path, from.cursor, from.snapshotAt, read.signal,
        () => {
          if (request.current === read) setState({ ...from, status: 'checking' });
        },
      );
      if (request.current !== read) return;
      const rows = new Map(from.rows.map(row => [row.order._id, row]));
      for (const order of page.orders) {
        if (!rows.has(order._id)) rows.set(order._id, { order, unknownTime: page.segment === 'unknown' });
      }
      setState({ path, rows: [...rows.values()], cursor: page.nextCursor, snapshotAt: page.snapshotAt,
        complete: page.complete, status: 'loaded' });
    } catch (error) {
      if (request.current !== read || read.signal.aborted) return;
      const expired = error instanceof ApiError && ['KITCHEN_CURSOR_EXPIRED', 'KITCHEN_SCOPE_CHANGED', 'INVALID_KITCHEN_CURSOR'].includes(error.code);
      setState(expired ? { ...initial<T>(path), status: 'expired' } : { ...from, status: historyBusy(error) ? 'busy' : 'unavailable' });
    } finally {
      if (request.current === read) request.current = null;
    }
  }, [path]);

  useEffect(() => {
    if (path) void load(initial<T>(path));
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [path, load]);

  const view = state.path === path ? state : initial<T>(path);
  return {
    ...view,
    more: () => void load(view),
    restart: () => {
      request.current?.abort();
      request.current = null;
      void load(initial<T>(path));
    },
  };
}