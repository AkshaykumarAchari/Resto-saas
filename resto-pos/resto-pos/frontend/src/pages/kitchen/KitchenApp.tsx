import React, { Fragment, useState, useEffect, useMemo, useRef } from 'react';
import { io } from '../../utils/secureSocket';
import { ApiError, apiFetch as fetch, getSession, sessionCommandId } from '../../utils/apiFetch';
import { IdentifierDetails, PublicId } from '../../utils/PublicId';
import { KITCHEN_PAGE_SIZE, loadKitchenActive, pageWindow } from './kitchenPaging';
import { useKitchenHistory } from './useKitchenHistory';
import { kitchenReceivedDate, receivedClock } from './kitchenTicketTime';
import './kitchen.css';
import { API_URL, SOCKET_URL } from '../../config';

type PreparationStatus = 'New' | 'In-Progress' | 'Ready';
type KitchenAction = { operation: 'start'; targetMinutes: number } |
  { operation: 'advance'; lineId: string; completedQuantity: number } | { operation: 'ready' | 'clear' };
type PendingAction = KitchenAction & { commandId: string; expectedRevision: number };
type KitchenState = {
  status: PreparationStatus;
  active: boolean;
  revision: number;
  targetMinutes: number | null;
  clearedAt?: string | null;
  requiresReview?: boolean;
  lines: { lineId: string; quantity: number; completedQuantity: number }[];
};

interface OrderItem {
  name?: string;
  title?: string;
  quantity?: number;
}

interface Order {
  _id: string;
  orderNumber: string;
  tableNumber: string;
  customerName: string;
  orderType?: unknown;
  status: 'New' | 'In-Progress' | 'Ready' | 'Completed' | 'Paid';
  kitchen?: KitchenState;
  items: OrderItem[];
  receivedAt?: unknown;
  prepTime?: number;
  tableName?: string;
}

const orderTypeLabels = new Map([
  ['dine-in', 'DINE-IN'],
  ['online', 'DELIVERY'],
  ['pre-booked', 'PRE-BOOKED'],
  ['delivery', 'DELIVERY'],
  ['takeaway', 'TAKEAWAY'],
  ['pickup', 'PICKUP'],
]);

function orderedQuantity(item: OrderItem): number | null {
  const { quantity } = item;
  return typeof quantity === 'number' && Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= 1000
    ? quantity : null;
}

function normalizeOrder(order: Order): Order {
  return { ...order, tableNumber: order.tableNumber || order.tableName || (order.orderType === 'online' ? 'Web' : 'Unknown') };
}

function replaceTicket(orders: Order[], incoming: Order) {
  const current = orders.find(order => order._id === incoming._id);
  if (!current) return [incoming, ...orders];
  if ((current.kitchen?.revision ?? 0) > (incoming.kitchen?.revision ?? 0)) return orders;
  return orders.map(order => order._id === incoming._id ? { ...order, ...incoming } : order);
}

function savedActions(key: string): Record<string, PendingAction> {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || '{}');
    return Object.fromEntries(Object.entries(value).filter(([id, intent]) =>
      /^[A-Za-z0-9_-]{1,128}$/.test(id) && intent && typeof intent === 'object' && 'commandId' in intent &&
      typeof intent.commandId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(intent.commandId))) as Record<string, PendingAction>;
  } catch {
    return {};
  }
}

// --- AUDIO SYNTHESIZER ---
// (unchanged — no UI, logic only)
let sharedAudioCtx: any = null;

const unlockAudio = () => {
  if (!sharedAudioCtx) {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (Ctx) sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume();
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('click', unlockAudio, { once: true });
  window.addEventListener('touchstart', unlockAudio, { once: true });
}

const playAlertSound = (type: string) => {
  if (type === 'muted') return;
  try {
    unlockAudio();
    const ctx = sharedAudioCtx;
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (type === 'chime') {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start(); osc.stop(ctx.currentTime + 0.4);
    } else if (type === 'bell') {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1200, ctx.currentTime);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
      osc.start(); osc.stop(ctx.currentTime + 0.8);
    } else if (type === 'beep') {
      osc.type = "square";
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime + 0.1);
      osc.start(); osc.stop(ctx.currentTime + 0.1);
    } else if (type === 'siren') {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(1200, ctx.currentTime + 0.4);
      osc.frequency.linearRampToValueAtTime(800, ctx.currentTime + 0.8);
      osc.frequency.linearRampToValueAtTime(1200, ctx.currentTime + 1.2);
      osc.frequency.linearRampToValueAtTime(800, ctx.currentTime + 1.6);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 1.6);
      osc.start(); osc.stop(ctx.currentTime + 1.6);
    } else if (type === 'klaxon') {
      osc.type = "square";
      osc.frequency.setValueAtTime(250, ctx.currentTime);
      gain.gain.setValueAtTime(0.4, ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.4, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0, ctx.currentTime + 0.5);
      gain.gain.setValueAtTime(0.4, ctx.currentTime + 0.6);
      gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.8);
      osc.start(); osc.stop(ctx.currentTime + 0.8);
    } else if (type === 'arcade') {
      osc.type = "square";
      const freqs = [440, 554, 659, 880, 1108, 1318];
      freqs.forEach((f, i) => osc.frequency.setValueAtTime(f, ctx.currentTime + i * 0.1));
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.start(); osc.stop(ctx.currentTime + 0.6);
    } else if (type === 'sonar') {
      osc.type = "sine";
      osc.frequency.setValueAtTime(2000, ctx.currentTime);
      gain.gain.setValueAtTime(0.5, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);

      const osc2 = ctx.createOscillator();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(2000, ctx.currentTime + 0.4);
      const gain2 = ctx.createGain();
      gain2.gain.setValueAtTime(0.5, ctx.currentTime + 0.4);
      gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(ctx.currentTime + 0.4);
      osc2.stop(ctx.currentTime + 0.6);

      osc.start(); osc.stop(ctx.currentTime + 0.2);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
  } catch (e) {
    console.error("Audio playback failed", e);
  }
};

// ── Props injected by KitchenGatekeeper after 4-point staff verification ────
//    staffUser: public display data only — no secrets ever reach this component
//    onLogout:  called to wipe localStorage and unmount KitchenApp
export default function KitchenApp({
  restaurantId,
  restaurantName,
  staffUser,
  onLogout,
}: {
  restaurantId: string;
  restaurantName: string;
  staffUser?: { restaurantAlias?: string; employeeAlias?: string; name: string; employeeId: string; phone: string; role?: string };
  onLogout: () => void;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [currentView, setCurrentView] = useState<'home' | 'dine-in' | 'online' | 'history'>('home');
  const pendingKey = `reztro:kitchen:${restaurantId}:${getSession()?.principal.userId}`;
  const [pending, setPending] = useState(() => savedActions(pendingKey));
  const pendingRef = useRef(pending);
  const working = useRef(new Set<string>());
  const activeRead = useRef<AbortController | null>(null);
  const [activeStatus, setActiveStatus] = useState<'loading' | 'complete' | 'unavailable'>('loading');
  const [historyPage, setHistoryPage] = useState(0);
  const [readyPage, setReadyPage] = useState(0);
  const history = useKitchenHistory<Order>(currentView === 'home' ? null :
    `${API_URL}/kitchen/${restaurantId}/history?filter=${currentView}`);
  const snapshotEvents = useRef<Map<string, Order> | null>(null);
  const [message, setMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [printTokenOrder, setPrintTokenOrder] = useState<Order | null>(null);

  // ── NEW: view-only modal flag — true when opened via the list-view "View"
  //    button, in which case the modal must never show Print Token ─────────
  const [isViewOnlyModal, setIsViewOnlyModal] = useState(false);

  // ── NEW: profile drawer state ────────────────────────────────────────────
  const [profileOpen, setProfileOpen] = useState(false);
  const profileDrawerRef = useRef<HTMLDivElement>(null);

  const [alertSound, setAlertSound] = useState('klaxon');
  const alertSoundRef = useRef(alertSound);
  useEffect(() => { alertSoundRef.current = alertSound; }, [alertSound]);

  // ── NEW: helpers to open/close the order-details modal ──────────────────
  //    viewOnly=true  → opened from the list view "View" button (no print)
  //    viewOnly=false → opened from the Kanban card's print icon (unchanged)
  const openOrderModal = (order: Order, viewOnly: boolean = false) => {
    setPrintTokenOrder(order);
    setIsViewOnlyModal(viewOnly);
  };

  const closeOrderModal = () => {
    setPrintTokenOrder(null);
    setIsViewOnlyModal(false);
  };

  // Close profile drawer on outside click
  useEffect(() => {
    if (!profileOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (profileDrawerRef.current && !profileDrawerRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    // slight delay so the avatar click that opened it doesn't immediately close it
    const timer = setTimeout(() => document.addEventListener('mousedown', handleOutside), 10);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [profileOpen]);

  function remember(id: string, action?: PendingAction) {
    const next = { ...pendingRef.current };
    if (action) next[id] = action;
    else delete next[id];
    pendingRef.current = next;
    setPending(next);
    try { sessionStorage.setItem(pendingKey, JSON.stringify(next)); } catch {
      setMessage('This browser could not retain the pending action across a reload.');
    }
  }

  const historyPath = `${API_URL}/orders/history/${restaurantId}?view=kitchen`;
  const activePath = `${API_URL}/kitchen/${restaurantId}/active`;

  function receiveOrder(value: Order) {
    const order = normalizeOrder(value);
    const buffer = snapshotEvents.current;
    const buffered = buffer?.get(order._id);
    if (!buffered || (order.kitchen?.revision ?? 0) >= (buffered.kitchen?.revision ?? 0)) buffer?.set(order._id, order);
    setOrders(prev => replaceTicket(prev, order));
  }

  async function syncOrders() {
    activeRead.current?.abort();
    const read = new AbortController();
    activeRead.current = read;
    snapshotEvents.current = new Map();
    setActiveStatus('loading');
    try {
      await loadKitchenActive<Order>(
        async (path, signal) => (await fetch(path, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) },
          { reportNetworkError: false })).json(),
        activePath, read.signal, (rows, complete) => {
          if (activeRead.current !== read) return;
          const base = rows.map(normalizeOrder).sort((a, b) =>
            (kitchenReceivedDate(b.receivedAt)?.getTime() ?? -Infinity) - (kitchenReceivedDate(a.receivedAt)?.getTime() ?? -Infinity));
          const observed = [...(snapshotEvents.current?.values() ?? [])];
          const incoming = observed.reduce(replaceTicket, base);
          setOrders(previous => complete ? incoming : incoming.reduce(replaceTicket, previous));
          if (complete) setActiveStatus('complete');
        },
      );
    } catch {
      if (!read.signal.aborted && activeRead.current === read) setActiveStatus('unavailable');
    } finally {
      if (activeRead.current === read) {
        activeRead.current = null;
        snapshotEvents.current = null;
      }
    }
  }

  async function sendAction(id: string, action: PendingAction, recover: boolean, allowSubmit: boolean) {
    if (working.current.has(id)) return;
    working.current.add(id);
    const path = `${API_URL}/orders/${id}/preparation`;
    const signal = AbortSignal.timeout(12000);
    try {
      let response: Response | undefined;
      if (recover) {
        setMessage('Checking the previous kitchen action…');
        try { response = await fetch(`${path}/commands/${action.commandId}`, { signal }); }
        catch (error) {
          if (!(error instanceof ApiError) || error.code !== 'PREPARATION_COMMAND_NOT_FOUND') throw error;
          if (!allowSubmit) {
            setMessage('This action has no confirmed result. Use Check / retry to submit the same action.');
            return;
          }
        }
      }
      if (!response) {
        setMessage('Saving kitchen action…');
        response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(action), signal });
      }
      const receipt = await response.json();
      if (receipt.ok !== true || receipt.orderId !== id || receipt.commandId !== action.commandId ||
          receipt.operation !== action.operation || !Number.isSafeInteger(receipt.revision)) throw new Error('Invalid kitchen receipt');
      setMessage('Kitchen action confirmed.');
      try {
        const response = await fetch(`${historyPath}&orderId=${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(12000) });
        const data = await response.json();
        const order = data.orders?.find((entry: Order) => entry._id === id);
        if (order) receiveOrder(order);
      } catch {
        setMessage('Kitchen action confirmed. Reload the display if the ticket has not updated.');
      } finally {
        // Keep controls pending until the authoritative ticket can be used.
        remember(id);
      }
    } catch (error) {
      if (error instanceof ApiError && [400, 409].includes(error.status) && error.code !== 'COMMAND_CONFLICT') {
        remember(id);
        setMessage(error.message);
        void syncOrders();
      } else if (error instanceof ApiError && [401, 403].includes(error.status)) {
        setMessage(error.message);
      } else {
        setMessage('The action is unconfirmed. Use Check / retry before sending another action for this ticket.');
      }
    } finally {
      working.current.delete(id);
    }
  }

  function onAction(order: Order, action: KitchenAction) {
    if (!isConnected || working.current.has(order._id) || pendingRef.current[order._id]) return;
    const intent = { ...action, commandId: sessionCommandId(), expectedRevision: order.kitchen?.revision ?? 0 };
    remember(order._id, intent);
    void sendAction(order._id, intent, false, true);
  }

  useEffect(() => {
    const newSocket = io(SOCKET_URL);
    const sounded = new Set<string>();
    newSocket.on('connect', () => newSocket.emit('join_restaurant', { restaurantId }));
    newSocket.on('joined_restaurant', () => {
      setIsConnected(true);
      void syncOrders();
      for (const [id, action] of Object.entries(pendingRef.current)) void sendAction(id, action, true, false);
    });
    newSocket.on('disconnect', () => setIsConnected(false));
    newSocket.on('new_order', (order: Order) => {
      receiveOrder(order);
      if (!sounded.has(order._id) && order.kitchen?.status === 'New') {
        sounded.add(order._id);
        playAlertSound(alertSoundRef.current);
      }
    });
    newSocket.on('order_updated', receiveOrder);
    newSocket.on('kitchen_updated', receiveOrder);

    void syncOrders();
    return () => {
      activeRead.current?.abort();
      activeRead.current = null;
      snapshotEvents.current = null;
      newSocket.disconnect();
    };
  }, [restaurantId]);

  const activeOrders = orders.flatMap(order =>
    order.kitchen?.active ? [{ ...order, status: order.kitchen.status }] : []);

  const filterFn = (o: Order) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (o.orderNumber && o.orderNumber.toLowerCase().includes(q)) ||
      (o.tableNumber && o.tableNumber.toLowerCase().includes(q)) ||
      (o.customerName && o.customerName.toLowerCase().includes(q));
  };

  const newOrders = activeOrders.filter(o => o.status === 'New' && filterFn(o));
  const cookingOrders = activeOrders.filter(o => o.status === 'In-Progress' && filterFn(o));
  const readyOrders = activeOrders.filter(o => o.status === 'Ready' && filterFn(o));

  const listViewOrders = useMemo(() => history.rows.map(row => ({ ...row, order: normalizeOrder(row.order) }))
    .filter(row => filterFn(row.order)), [history.rows, searchQuery]);
  useEffect(() => { setHistoryPage(0); }, [currentView, searchQuery]);
  useEffect(() => { setReadyPage(0); }, [searchQuery, restaurantId]);
  const readyWindow = pageWindow(readyOrders, readyPage);
  useEffect(() => {
    if (readyPage > readyWindow.index) setReadyPage(readyWindow.index);
  }, [readyPage, readyWindow.index]);
  const historyWindow = pageWindow(listViewOrders, historyPage);
  const listPage = historyWindow.items;

  const headerTitle = currentView === 'home'
    ? 'Live Kitchen Board'
    : currentView === 'dine-in'
      ? 'Live Dine-In Orders'
      : currentView === 'online' ? 'Live Online Orders' : 'Kitchen History';
  const headerSubtitle = currentView === 'home'
    ? 'Showing all active order'
    : currentView === 'dine-in'
      ? 'All dine-in table orders'
      : currentView === 'online' ? 'All online orders' : 'Ready, cleared and historical orders';

  // ── Logout confirm + delegate to KitchenGatekeeper ──────────────────────
  const handleLogoutClick = () => {
    setProfileOpen(false);
    if (window.confirm('Unpair this kitchen display and return to the pairing screen?')) {
      onLogout();
    }
  };

  // Avatar initials: prefer staffUser name, fallback to restaurantName
  const avatarInitial = staffUser?.name
    ? staffUser.name.charAt(0).toUpperCase()
    : restaurantName
      ? restaurantName.charAt(0).toUpperCase()
      : 'A';
  const ticketDate = kitchenReceivedDate(printTokenOrder?.receivedAt);
  const ticketTotal = printTokenOrder?.items.reduce<number | null>((total, item) => {
    const quantity = orderedQuantity(item);
    return total === null || quantity === null ? null : total + quantity;
  }, 0);

  return (
    <div className="kds-app">

      {/* ─────────────────────────── SIDEBAR ─────────────────────────── */}
      <aside className="kds-sidebar">

        <div className="kds-sidebar__brand">
          <h2 className="kds-sidebar__brand-title">STATION 01</h2>
          <p className="kds-sidebar__brand-sub">Expo Center</p>
        </div>

        <nav className="kds-sidebar__nav">
          <SidebarButton
            icon={
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
              </svg>
            }
            label="Dashboard"
            isActive={currentView === 'home'}
            onClick={() => { setCurrentView('home'); setSearchQuery(''); }}
            count={activeOrders.length}
          />
          <SidebarButton
            icon={
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <path d="M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z" />
              </svg>
            }
            label="Dine-In"
            isActive={currentView === 'dine-in'}
            onClick={() => { setCurrentView('dine-in'); setSearchQuery(''); }}
          />
          <SidebarButton
            icon={
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
            }
            label="Online"
            isActive={currentView === 'online'}
            onClick={() => { setCurrentView('online'); setSearchQuery(''); }}
          />
          <SidebarButton
            icon={<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
            </svg>}
            label="History"
            isActive={currentView === 'history'}
            onClick={() => { setCurrentView('history'); setSearchQuery(''); }}
          />
        </nav>

        <div className="kds-sidebar__footer">


          <div>
            <label className="kds-field-label">Alert Sound</label>
            <select
              value={alertSound}
              onChange={e => { setAlertSound(e.target.value); playAlertSound(e.target.value); }}
              className="kds-select"
            >
              <option value="chime">Chime</option>
              <option value="bell">Bell</option>
              <option value="beep">Beep</option>
              <option value="siren">Siren</option>
              <option value="klaxon">Klaxon</option>
              <option value="arcade">Arcade</option>
              <option value="sonar">Sonar</option>
              <option value="muted">Muted</option>
            </select>
          </div>
        </div>
      </aside>

      {/* ──────────────────────── MAIN CONTENT ───────────────────────── */}
      <main className="kds-main">

        <header className="kds-header">
          <div className="kds-header__left">
            <p className="kds-header__title">{headerTitle}</p>
            <p className="kds-header__subtitle">{headerSubtitle}</p>
          </div>

          <div className="kds-header__search kds-search">
            <svg className="kds-search__icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder={currentView === 'home' ? 'Find order #...' : 'Search order ID or table...'}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="kds-search__input"
            />
          </div>

          <div className="kds-header__actions">

            {/* Connection status pill */}
            <div
              className={`kds-connection-pill ${isConnected ? 'kds-connection-pill--on' : 'kds-connection-pill--off'}`}
              aria-label={isConnected ? 'Connected to server' : 'Offline — connection lost'}
            >
              <span className={`kds-connection-pill__dot ${isConnected ? 'kds-connection-pill__dot--on' : 'kds-connection-pill__dot--off'}`} />
              <span className="kds-connection-pill__label">
                {isConnected ? 'Connected' : 'Offline'}
              </span>
            </div>

            {/* Reload — unchanged */}
            <button type="button" className="kds-icon-btn" aria-label="Hard refresh" onClick={() => window.location.reload()}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.92-10.27l-3.27-3.27" />
              </svg>
            </button>

            {/* Power/logout — calls handleLogoutClick → onLogout → KitchenGatekeeper */}
            <button
              type="button"
              className="kds-icon-btn kds-icon-btn--danger"
              aria-label="Unpair / Logout"
              onClick={handleLogoutClick}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                <line x1="12" y1="2" x2="12" y2="12" />
              </svg>
            </button>

            <div className="kds-header__divider" />

            {/* ── Avatar — click opens profile drawer ── */}
            <button
              type="button"
              className={`kds-avatar kds-avatar--btn ${profileOpen ? 'kds-avatar--active' : ''}`}
              aria-label="Open staff profile"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen(p => !p)}
            >
              {avatarInitial}
            </button>
          </div>
        </header>

        <div role="status" className="kds-action-feedback">
          {message}
          {Object.entries(pending).map(([id, action]) => (
            <button key={id} type="button" disabled={!isConnected} className="kds-view-btn"
              onClick={() => void sendAction(id, action, true, true)}>
              Check / retry {orders.find(order => order._id === id)?.orderNumber || id.slice(-6)}
            </button>
          ))}
        </div>

        {/* ── KANBAN BOARD VIEW (HOME) ─────────────────────────────── */}
        {currentView === 'home' && activeStatus !== 'complete' && (
          <div className="kds-action-feedback" role="status">
            {activeStatus === 'loading' ? 'Loading active orders. Counts are incomplete.' : (
              <>Active orders are unavailable. Counts may be incomplete.{' '}
                <button type="button" className="kds-view-btn" onClick={() => void syncOrders()}>Retry active orders</button>
              </>
            )}
          </div>
        )}

        {currentView === 'home' && (
          <div className="kds-board">
            <div className="kds-columns">
              <KanbanColumn title="New Orders" icon="🔥" count={newOrders.length} color="var(--accent-danger)">
                {newOrders.map(order => (
                  <OrderCard
                    key={order._id}
                    order={order}
                    status="New"
                    onAction={onAction}
                    disabled={!isConnected || !!pending[order._id]}
                    onPrint={() => openOrderModal(order)}
                  />
                ))}
              </KanbanColumn>

              <KanbanColumn title="In Progress" icon={
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12h16" />
                  <path d="M18 8c1.5 0 4 .5 4 4s-2.5 4-4 4" />
                  <rect x="2" y="8" width="16" height="8" rx="2" />
                  <line x1="7" y1="8" x2="7" y2="5" />
                  <line x1="12" y1="8" x2="12" y2="4" />
                </svg>
              } count={cookingOrders.length} color="var(--accent-primary)">
                {cookingOrders.map(order => (
                  <OrderCard
                    key={order._id}
                    order={order}
                    status="In-Progress"
                    onAction={onAction}
                    disabled={!isConnected || !!pending[order._id]}
                    onPrint={() => openOrderModal(order)}
                  />
                ))}
              </KanbanColumn>

              <KanbanColumn title="Ready for Pickup" icon={
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-success)' }}>
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="9 12 11.5 14.5 15.5 9.5" />
                </svg>
              } count={readyOrders.length} color="var(--accent-success)">
                {readyOrders.length > KITCHEN_PAGE_SIZE && (
                  <nav className="kds-pager" aria-label="Ready tickets">
                    <button type="button" className="kds-view-btn" disabled={readyWindow.index === 0}
                      onClick={() => setReadyPage(readyWindow.index - 1)}>Previous Ready tickets</button>
                    <span className="kds-column__more" role="status">
                      {readyWindow.start + 1} to {readyWindow.end} of {readyOrders.length} loaded
                    </span>
                    <button type="button" className="kds-view-btn" disabled={!readyWindow.hasNext}
                      onClick={() => setReadyPage(readyWindow.index + 1)}>Next Ready tickets</button>
                  </nav>
                )}
                {readyWindow.items.map(order => (
                  <OrderCard
                    key={order._id}
                    order={order}
                    status="Ready"
                    onAction={onAction}
                    disabled={!isConnected || !!pending[order._id]}
                    onPrint={() => openOrderModal(order, true)}
                  />
                ))}
              </KanbanColumn>
            </div>
          </div>
        )}

        {/* ── LIST / TABLE VIEW (DINE-IN & ONLINE) ────────────────── */}
        {currentView !== 'home' && (
          <div className="kds-list">
            <div className="kds-column__more" role="status">
              {listViewOrders.length} matching out of {history.rows.length} loaded.{' '}
              {history.complete ? 'All results for this view are loaded.' : 'Search covers loaded pages only.'}{' '}
              {history.status === 'loading' && 'Loading history...'}
              {history.status === 'checking' && 'Checking older records for this page...'}
              {history.status === 'busy' && 'History is busy. You can retry this page.'}
              {history.status === 'unavailable' && 'History is unavailable.'}
              {history.status === 'expired' && 'This history snapshot is no longer available.'}
            </div>
            <div className="kds-table-wrap">
              <table className="kds-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Order ID</th>
                    <th>Table / Name</th>
                    <th>Live Status</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {listPage.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="kds-table-empty">
                        {history.complete ? 'No orders match your search.' : 'No matching orders in loaded pages.'}
                      </td>
                    </tr>
                  ) : (
                    listPage.map(({ order, unknownTime }, idx) => {
                      const statusTone =
                        order.status === 'New' ? 'new' :
                          order.status === 'In-Progress' ? 'progress' : 'ready';
                      return (
                        <Fragment key={order._id}>
                        {unknownTime && (idx === 0 || !listPage[idx - 1].unknownTime) && (
                          <tr><th colSpan={5} scope="colgroup">Unknown received time</th></tr>
                        )}
                        <tr className="kitchen-table-row">
                          <td className="kds-table__index">{historyWindow.start + idx + 1}</td>
                          <td className="kds-table__id">
                            {order.orderNumber || `#${order._id.slice(-4).toUpperCase()}`}
                          </td>
                          <td>
                            <span className="kds-table__table">
                              Table {order.tableNumber || 'T-Guest'}
                            </span>
                            <span className="kds-table__customer">{order.customerName}</span>
                          </td>
                          <td>
                            <span className={`kds-status-chip kds-status-chip--${statusTone}`}>
                              {currentView === 'history' && order.kitchen?.clearedAt ? 'Ready · Cleared' : order.status}
                            </span>
                          </td>
                          <td>
                            {/* ── View button now shown for every order, regardless
                                of status, and always opens the modal in
                                view-only mode (no Print Token option) ──────── */}
                            <button
                              onClick={() => openOrderModal(order, true)}
                              className="kds-view-btn"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <nav className="kds-pager" aria-label="History pages">
              {historyWindow.index > 0 && <button type="button" className="kds-view-btn"
                onClick={() => setHistoryPage(historyWindow.index - 1)}>Previous results</button>}
              {historyWindow.hasNext && <button type="button" className="kds-view-btn"
                onClick={() => setHistoryPage(historyWindow.index + 1)}>Next results</button>}
              {!history.complete && history.status === 'loaded' && <button type="button" className="kds-view-btn"
                onClick={history.more}>Load more history</button>}
              {['busy', 'unavailable'].includes(history.status) && <button type="button" className="kds-view-btn"
                onClick={history.more}>Retry history page</button>}
              {!['loading', 'checking'].includes(history.status) && <button type="button" className="kds-view-btn"
                onClick={() => { setHistoryPage(0); history.restart(); }}>Refresh history</button>}
            </nav>
          </div>
        )}
      </main>

      {/* ───────────── PROFILE DRAWER (right sidebar) ───────────────── */}
      {/* Backdrop — only dims, doesn't block the whole UI */}
      {profileOpen && (
        <div
          className="kds-profile-backdrop"
          onClick={() => setProfileOpen(false)}
          aria-hidden="true"
        />
      )}

      <div
        ref={profileDrawerRef}
        className={`kds-profile-drawer ${profileOpen ? 'kds-profile-drawer--open' : ''}`}
        aria-label="Staff profile"
      >
        {/* Drawer header */}
        <div className="kds-profile-drawer__head">
          <span className="kds-profile-drawer__head-label">Account</span>
          <button
            type="button"
            className="kds-profile-drawer__close"
            onClick={() => setProfileOpen(false)}
            aria-label="Close profile"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Avatar + name hero */}
        <div className="kds-profile-drawer__hero">
          <div className="kds-profile-drawer__avatar">
            {avatarInitial}
          </div>
          <p className="kds-profile-drawer__name">
            {staffUser?.name || restaurantName || 'Kitchen Staff'}
          </p>
          <p className="kds-profile-drawer__role">Kitchen Display</p>
          {staffUser?.role && <p className="kds-profile-drawer__role">{staffUser.role === 'kitchen' ? 'Kitchen employee' : staffUser.role}</p>}
        </div>

        {/* Info rows */}
        <div className="kds-profile-drawer__section">
          <p className="kds-profile-drawer__section-label">Staff Details</p>

          {(staffUser?.employeeAlias || staffUser?.employeeId) && (
            <div className="kds-profile-drawer__row">
              <span className="kds-profile-drawer__row-icon">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="7" width="20" height="14" rx="2" />
                  <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                  <line x1="12" y1="12" x2="12" y2="16" />
                  <line x1="10" y1="14" x2="14" y2="14" />
                </svg>
              </span>
              <div className="kds-profile-drawer__row-body">
                <span className="kds-profile-drawer__row-label">{staffUser.employeeAlias ? 'Employee ID' : 'Legacy Employee ID'}</span>
                {staffUser.employeeAlias
                  ? <PublicId value={staffUser.employeeAlias} label="Employee ID" />
                  : <span className="kds-profile-drawer__row-value kds-profile-drawer__row-value--mono">{staffUser.employeeId}</span>}
              </div>
            </div>
          )}

          {staffUser?.phone && (
            <div className="kds-profile-drawer__row">
              <span className="kds-profile-drawer__row-icon">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.39 2 2 0 0 1 3.58 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.56a16 16 0 0 0 6.29 6.29l1.62-1.62a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </span>
              <div className="kds-profile-drawer__row-body">
                <span className="kds-profile-drawer__row-label">Phone</span>
                <span className="kds-profile-drawer__row-value">{staffUser.phone}</span>
              </div>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="kds-profile-drawer__divider" />

        {/* Restaurant info */}
        <div className="kds-profile-drawer__section">
          <p className="kds-profile-drawer__section-label">Restaurant</p>

          <div className="kds-profile-drawer__row">
            <span className="kds-profile-drawer__row-icon">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </span>
            <div className="kds-profile-drawer__row-body">
              <span className="kds-profile-drawer__row-label">Name</span>
              <span className="kds-profile-drawer__row-value">{restaurantName}</span>
            </div>
          </div>

          <div className="kds-profile-drawer__row">
            <span className="kds-profile-drawer__row-icon">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="3" width="20" height="14" rx="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
            </span>
            <div className="kds-profile-drawer__row-body">
              <span className="kds-profile-drawer__row-label">{staffUser?.restaurantAlias ? 'Restaurant ID' : 'Legacy Restaurant ID'}</span>
              {staffUser?.restaurantAlias
                ? <PublicId value={staffUser.restaurantAlias} label="Restaurant ID" />
                : <span className="kds-profile-drawer__row-value kds-profile-drawer__row-value--mono">{restaurantId}</span>}
              <IdentifierDetails restaurantId={staffUser?.restaurantAlias ? restaurantId : undefined}
                employeeId={staffUser?.employeeAlias ? staffUser.employeeId : undefined} />
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="kds-profile-drawer__divider" />

        {/* Logout button */}
        <div className="kds-profile-drawer__footer">
          <button
            type="button"
            className="kds-profile-drawer__logout-btn"
            onClick={handleLogoutClick}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
              <line x1="12" y1="2" x2="12" y2="12" />
            </svg>
            Sign Out
          </button>
        </div>
      </div>

      {/* ───────────────── KITCHEN TOKEN MODAL (KOT Layout) ──────────────────────── */}
      {printTokenOrder && (
        <div className="kds-modal-overlay" onClick={closeOrderModal}>
          <div className="kds-modal" onClick={e => e.stopPropagation()}>

            <div className="kds-modal__header">
              <span className="kds-modal__header-title">Order Details</span>
              <button onClick={closeOrderModal} className="kds-modal__close" aria-label="Close">✕</button>
            </div>

            <div className="kds-modal__body">
              <div id="print-area" className="kds-token">

                <h2 className="kds-token__title"><span>{printTokenOrder.orderNumber || `#${printTokenOrder._id.slice(-4).toUpperCase()}`}</span></h2>

                <div className="kds-token__header-row">

                  <span>
                    {ticketDate?.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) ?? 'Unknown'}
                    {ticketDate && ' ' + receivedClock(ticketDate)}
                  </span>
                </div>

                <hr className="kds-token__divider" />

                <div className="kds-token__info">
                  <div className="kds-token__info-row">
                    <span className="kds-token__info-label">Customer :</span>
                    <span className="kds-token__info-value">{printTokenOrder.customerName || 'Guest'}</span>
                  </div>
                  <div className="kds-token__info-row">
                    <span className="kds-token__info-label">Table No. :</span>
                    <span className="kds-token__info-value kds-token__info-value--highlight">
                      {printTokenOrder.tableNumber || 'N/A'}
                    </span>
                  </div>
                </div>

                <hr className="kds-token__divider" />

                <table className="kds-token__table">
                  <thead>
                    <tr>
                      <th style={{ width: '15%', textAlign: 'center' }}>Sl.No</th>
                      <th style={{ width: '65%', textAlign: 'left' }}>Item Name</th>
                      <th style={{ width: '20%', textAlign: 'center' }}>Qty.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printTokenOrder.items.map((item, idx) => (
                      <tr key={idx}>
                        <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                        <td className="kds-token__item-name-highlight">{item.name || item.title}</td>
                        <td className="kds-token__item-qty-highlight">{orderedQuantity(item) ?? 'Unknown'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <hr className="kds-token__divider" />

                <div className="kds-token__footer">
                  <span className="kds-token__footer-label">Total Items :</span>
                  <span className="kds-token__footer-value">
                    {ticketTotal ?? 'Unknown'}
                  </span>
                </div>

                <hr className="kds-token__divider-dashed" />

              </div>
            </div>

            <div className="kds-modal__actions">
              <button
                onClick={closeOrderModal}
                className="kds-modal-btn kds-modal-btn--ghost"
              >
                Close
              </button>
              {/* ── Print Token is hidden whenever the modal was opened in
                  view-only mode (i.e. from the Dine-In / Online list views) ── */}
              {!isViewOnlyModal && printTokenOrder.status !== 'Ready' && (
                <button
                  onClick={() => window.print()}
                  className="kds-modal-btn kds-modal-btn--primary"
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 6 2 18 2 18 9" />
                    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                    <rect x="6" y="14" width="12" height="8" />
                  </svg>
                  Print Token
                </button>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

// ─────────────────────────── SUB-COMPONENTS ─────────────────────────────────
function SidebarButton({ icon, label, isActive, onClick, count }: any) {
  return (
    <button onClick={onClick} className={`kds-nav-btn ${isActive ? 'is-active' : ''}`}>
      <span className="kds-nav-btn__left">
        <span className="kds-nav-btn__icon">{icon}</span>
        <span>{label}</span>
      </span>
      {count !== undefined && count > 0 && (
        <span className="kds-nav-btn__count">{count}</span>
      )}
    </button>
  );
}

function KanbanColumn({ title, icon, count, color, children }: any) {
  const tone = title === 'New Orders' ? 'new' : title === 'In Progress' ? 'progress' : 'ready';
  return (
    <div className="kds-column">
      <div className={`kds-column__head kds-column__head--${tone}`}>
        <h2 className="kds-column__title">
          <span className="kds-column__title-icon">{icon}</span>
          {title}
        </h2>
        <span className={`kds-column__count kds-column__count--${tone}`}>{count}</span>
      </div>
      <div className="kds-column__body">{children}</div>
    </div>
  );
}

function OrderCard({ order, status, onAction, onPrint, disabled }: {
  order: Order;
  status: PreparationStatus;
  onAction: (order: Order, action: KitchenAction) => void;
  onPrint: () => void;
  disabled: boolean;
}) {
  const [prepInput, setPrepInput] = useState(order.kitchen?.targetMinutes ?? 20);
  const lines = order.kitchen?.lines ?? [];
  const reviewRequired = !!order.kitchen?.requiresReview;
  const allReady = lines.length > 0 && lines.every(line => line.completedQuantity === line.quantity);
  const validTarget = Number.isInteger(prepInput) && prepInput >= 1 && prepInput <= 1440;
  const timeStr = receivedClock(kitchenReceivedDate(order.receivedAt));
  const displayId = order.orderNumber || `#${order._id.slice(-4).toUpperCase()}`;

  const tone = status === 'New' ? 'new' : status === 'In-Progress' ? 'progress' : 'ready';
  const actionText = status === 'New' ? 'START COOKING' : status === 'In-Progress' ? 'MARK READY' : 'CLEAR DISPLAY';
  const action: KitchenAction = status === 'New' ? { operation: 'start', targetMinutes: prepInput } :
    { operation: status === 'In-Progress' ? 'ready' : 'clear' };

  const badgeClass = order.orderType === 'dine-in'
    ? 'kds-badge--dinein'
    : order.orderType === 'online' || order.orderType === 'pre-booked'
      ? 'kds-badge--delivery'
      : 'kds-badge--other';

  const badgeLabel = typeof order.orderType === 'string'
    ? orderTypeLabels.get(order.orderType) ?? 'UNKNOWN'
    : 'UNKNOWN';

  return (
    <div className={`kds-card kds-card--${tone}`}>

      <div className="kds-card__head">
        <div className="kds-card__id-row">
          <span className="kds-card__id">{displayId}</span>
          <span className="kds-card__name">{order.customerName || 'Guest'}</span>
        </div>
        <div className="kds-card__meta">
          <span className={`kds-badge ${badgeClass}`}>{badgeLabel}</span>

        </div>
      </div>

      <div className="kds-card__time-row">
        <span>🕒 {timeStr}</span>
        {status === 'New' && (
          <>
            <span>•</span>
            <div className="kds-card__prep">
              <input
                type="number"
                value={prepInput}
                onChange={e => setPrepInput(Number(e.target.value))}
                min="1"
                max="1440"
                aria-label="Preparation target in minutes"
                className="kds-card__prep-input"
              />
              <span className="kds-card__prep-unit">M</span>
            </div>
          </>
        )}
        {status === 'Ready' && (
          <>
            <span>•</span>
            <span className="kds-card__ready-text">Ready ✓</span>
          </>
        )}
        {status === 'In-Progress' && order.kitchen?.targetMinutes && (
          <>
            <span>•</span>
            <span>{order.kitchen.targetMinutes}m target</span>
          </>
        )}
        <span>|</span>
        <span className={`kds-card__table ${order.orderType === 'dine-in' ? 'kds-card__table--dinein' : 'kds-card__table--other'}`}>
          {order.tableNumber || 'Unknown'}
        </span>
      </div>

      {/* --- ITEMS LIST --- */}
      {status !== 'Ready' && (
        <ul className="kds-card__items">
          {order.items && order.items.map((item, idx) => {
            const itemName = item.name || item.title;
            const line = lines[idx];
            const quantity = orderedQuantity(item);
            const quantityLabel = quantity === null ? 'Qty unknown'
              : status === 'In-Progress' && line ? `${line.completedQuantity}/${quantity}` : `${quantity}x`;
            const isReady = !!line && line.completedQuantity === line.quantity;
            const advance = (completedQuantity: number) => {
              if (line) onAction(order, { operation: 'advance', lineId: line.lineId, completedQuantity });
            };

            return (
              <li key={line?.lineId ?? idx} className="kds-card__item">
                {status === 'In-Progress' && line && (
                  <>
                    <button type="button" aria-label={`Complete line ${idx + 1} of ${itemName}`}
                      disabled={disabled || isReady} onClick={() => advance(line.quantity)}
                      className={`kds-card__checkbox ${isReady ? 'kds-card__checkbox--checked' : ''}`}>
                      {isReady && (
                        <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="#111" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>
                    {line.quantity > 1 && (
                      <button type="button" className="kds-view-btn" disabled={disabled || isReady}
                        aria-label={`Complete one unit on line ${idx + 1} of ${itemName}`}
                        onClick={() => advance(line.completedQuantity + 1)}>
                        +1
                      </button>
                    )}
                  </>
                )}

                <div className="kds-card__item-content">
                  <span className={`kds-card__item-qty ${isReady ? 'kds-card__item-qty--done' : ''}`}>
                    {quantityLabel}
                  </span>
                  <div className="kds-card__item-body">
                    <span className={isReady ? 'kds-card__item-name--done' : 'kds-card__item-name'}>
                      {itemName}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {reviewRequired && <p className="kds-action-feedback">Historical preparation requires review.</p>}
      {/* --- ACTION BUTTONS --- */}
      <div className="kds-card__actions">
        {status === 'Ready' ? (
          <button
            type="button"
            onClick={onPrint}
            className="kds-action-btn kds-action-btn--ready"
          >
            VIEW MORE
          </button>
        ) : (
          <button
            type="button"
            onClick={onPrint}
            className="kds-card__icon-btn"
            aria-label="Print kitchen token"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
          </button>
        )}

        <button
          type="button"
          disabled={disabled || (status !== 'Ready' && reviewRequired) || (status === 'New' && !validTarget) || (status === 'In-Progress' && !allReady)}
          onClick={() => onAction(order, action)}
          className={`kds-action-btn kds-action-btn--${tone}`}
        >
          {actionText}
        </button>
      </div>
    </div>
  );
}
