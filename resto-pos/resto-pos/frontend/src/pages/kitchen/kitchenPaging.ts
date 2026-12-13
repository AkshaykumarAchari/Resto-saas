export const KITCHEN_PAGE_SIZE = 15;

export type KitchenPage<T> = {
  orders: T[];
  nextCursor: string | null;
  snapshotAt: string;
  complete: boolean;
  segment: 'active' | 'known' | 'scanning' | 'unknown';
};

type KeyedOrder = { _id: string };

export function parseKitchenPage<T extends KeyedOrder>(value: unknown, snapshotAt?: string): KitchenPage<T> {
  if (!value || typeof value !== 'object') throw new Error('Invalid Kitchen page');
  const page = value as KitchenPage<T> & { ok?: boolean };
  if (page.ok !== true || !Array.isArray(page.orders) || page.orders.length > KITCHEN_PAGE_SIZE ||
      !page.orders.every(order => order && typeof order._id === 'string' && order._id &&
        Array.isArray((order as KeyedOrder & { items?: unknown }).items)) ||
      typeof page.snapshotAt !== 'string' || !Number.isFinite(Date.parse(page.snapshotAt)) ||
      (snapshotAt && snapshotAt !== page.snapshotAt) ||
      (page.nextCursor !== null && (typeof page.nextCursor !== 'string' || !page.nextCursor)) ||
      page.complete !== (page.nextCursor === null) ||
      !['active', 'known', 'scanning', 'unknown'].includes(page.segment)) throw new Error('Invalid Kitchen page');
  return page;
}

export function pageLink(path: string, cursor: string | null): string {
  if (cursor === null) return path;
  return path + (path.includes('?') ? '&' : '?') + 'cursor=' + encodeURIComponent(cursor);
}

export async function loadKitchenActive<T extends KeyedOrder>(
  request: (path: string, signal: AbortSignal) => Promise<unknown>,
  path: string,
  signal: AbortSignal,
  onPage: (orders: T[], complete: boolean) => void,
) {
  const orders = new Map<string, T>();
  let cursor: string | null = null;
  let snapshotAt: string | undefined;
  const used = new Set<string>();
  do {
    signal.throwIfAborted();
    const page: KitchenPage<T> = parseKitchenPage<T>(await request(pageLink(path, cursor), signal), snapshotAt);
    signal.throwIfAborted();
    if (page.segment !== 'active' || (page.nextCursor !== null && used.has(page.nextCursor))) throw new Error('Invalid Kitchen continuation');
    snapshotAt = page.snapshotAt;
    for (const order of page.orders) orders.set(order._id, order);
    onPage(page.complete ? [...orders.values()] : page.orders, page.complete);
    cursor = page.nextCursor;
    if (cursor !== null) used.add(cursor);
  } while (cursor !== null);
}
export async function loadKitchenHistoryPage<T extends KeyedOrder>(
  request: (path: string, signal: AbortSignal) => Promise<unknown>,
  path: string,
  cursor: string | null,
  snapshotAt: string | undefined,
  signal: AbortSignal,
  onScanning?: () => void,
): Promise<KitchenPage<T>> {
  const used = new Set<string>();
  do {
    signal.throwIfAborted();
    if (cursor !== null) used.add(cursor);
    const page: KitchenPage<T> = parseKitchenPage<T>(await request(pageLink(path, cursor), signal), snapshotAt);
    signal.throwIfAborted();
    if (page.segment === 'active' || (page.nextCursor !== null && used.has(page.nextCursor))) throw new Error('Invalid Kitchen continuation');
    if (page.orders.length || page.complete) return page;
    if (page.segment === 'scanning') onScanning?.();
    cursor = page.nextCursor;
    snapshotAt = page.snapshotAt;
  } while (cursor !== null);
  throw new Error('Missing Kitchen history page');
}

export function pageWindow<T>(items: T[], requested: number) {
  const index = Math.max(0, Math.min(requested, Math.ceil(items.length / KITCHEN_PAGE_SIZE) - 1));
  const start = index * KITCHEN_PAGE_SIZE;
  const end = Math.min(start + KITCHEN_PAGE_SIZE, items.length);
  return { index, start, end, items: items.slice(start, end), hasNext: end < items.length };
}
