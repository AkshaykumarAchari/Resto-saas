import React, { useState, useEffect, useRef } from 'react';
import { io } from '../../utils/secureSocket';
import { apiFetch as fetch, sessionCommandId, pendingOrder, submitOrder, submitSettlement, recoverableSettlements, recoverSettlement, ApiError, hasCapability } from '../../utils/apiFetch';
import './staff.css';
import { API_URL, SOCKET_URL, UI_FEATURES } from '../../config';
import { calculateDynamicTotal } from '../../utils/billingMath';
import InvoicePreview from '../admin/sub-pages/BillingAndTax/InvoicePreview';

// 🚀 FIXED: Helper removed, we now use capacity from the database

import { IdentifierDetails, PublicId } from '../../utils/PublicId';

export default function StaffApp({ restaurantId, restaurantName, staffUser, onLogout }: { restaurantId: string, restaurantName: string, staffUser: any, onLogout: () => void }) {
  const [activeView, setActiveView] = useState<'overview' | 'tables' | 'billing'>('overview');
  const [isConnected, setIsConnected] = useState(false);

  // 🚀 API Data
  const [activeTables, setActiveTables] = useState<any[]>([]);
  const [liveMenuData, setLiveMenuData] = useState<any[]>([]);
  const [dbTables, setDbTables] = useState<any[]>([]); // 🚀 NEW: Stores real tables from DB
  const [dbAreas, setDbAreas] = useState<any[]>([]);   // 🚀 NEW: Stores real areas from DB
  const [billingConfig, setBillingConfig] = useState<any>(null);

  // 🚀 NEW: Menu categories (for Add Items modal category filter — display names only)
  const [menuCategories, setMenuCategories] = useState<any[]>([]);

  // UI State
  const [selectedTable, setSelectedTable] = useState<string | null>(null); // Changed to string to support "Table 1"
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false);

  // 🚀 ADVANCED FILTER STATES
  const [filterAreas, setFilterAreas] = useState<string[]>([]);
  const [filterTables, setFilterTables] = useState<string[]>([]);
  const [filterCapacity, setFilterCapacity] = useState<string>('');
  const [filterAvailable, setFilterAvailable] = useState<boolean>(false);

  // Modals
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [settlement, setSettlement] = useState<{ sessionId: string; tableNumber: string; orderIds: string[]; holdId: string; expiresAt: number; amountMinor: number | null } | null>(null);
  const [settling, setSettling] = useState(false);
  const [settlementError, setSettlementError] = useState('');
  const [settlementNotice, setSettlementNotice] = useState('');
  const [showStaffBillModal, setShowStaffBillModal] = useState(false);
  const [waiterAlert, setWaiterAlert] = useState<{ table: string, msg: string } | null>(null);

  // 🏦 NEW: Pending LP redemption discount for the currently selected table
  const [tableDiscount, setTableDiscount] = useState<{ discount: number; points: number; breakdown: { type: string; label: string; discount: number; points: number }[] }>({ discount: 0, points: 0, breakdown: [] });

  // 🚀 NEW: Settle Bill modal — payment mode + amount paid + auto-calculated discount %
  const [settlePaymentMode, setSettlePaymentMode] = useState('');
  const [settleAmountPaid, setSettleAmountPaid] = useState('');
  const [externalBillVerified, setExternalBillVerified] = useState(false);

  // 🚀 NEW: Searchable Payment Mode dropdown — fixed option list + filter/open state
  // B10 — Pending payment confirmations from customers
  const [pendingPayments, setPendingPayments] = useState<any[]>([]);
  const socketRef = useRef<any>(null);


  const [myAssignments, setMyAssignments] = useState<any[]>([]);

  // Staged items for manual order entry
  const [orderPending, setOrderPending] = useState(false);
  const [stagedItems, setStagedItems] = useState<{ [key: string]: number }>({});

  // 🚀 NEW: Add Items modal — search / veg-nonveg / category filter state
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [menuDietFilter, setMenuDietFilter] = useState<{ veg: boolean, nonVeg: boolean }>({ veg: false, nonVeg: false });
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<string[]>([]);
  const [isCatFilterOpen, setIsCatFilterOpen] = useState(false);
  const catFilterRef = useRef<HTMLDivElement>(null);
  // 🚀 NEW: Active helper sessions state
  const [activeHelperSessions, setActiveHelperSessions] = useState<any[]>([]);

  const fetchHelperSessions = async () => {
    if (!UI_FEATURES.helpers) return;
    if (!staffUser?.id) return;
    try {
      const res = await fetch(`${API_URL}/helper-sessions/${restaurantId}/${staffUser.id}`);
      const data = await res.json();
      if (data.ok) setActiveHelperSessions(data.sessions);
    } catch (e) { console.error("Failed to fetch helper sessions", e); }
  };

  // 🚀 2. NEW: Add Helper States — UPDATED to the new Staff Name / Restaurant ID / Staff ID / Reason flow
  const [isHelperModalOpen, setIsHelperModalOpen] = useState(false);
  const [helperForm, setHelperForm] = useState({
    staffName: '',
    restaurantId: '',
    staffId: '',
    reason: ''
  });
  const [helperRequestStatus, setHelperRequestStatus] = useState<'idle' | 'verifying' | 'sent' | 'error'>('idle');
  const [helperErrorMsg, setHelperErrorMsg] = useState('');

  // 🚀 NEW: Incoming helper request (for the acceptor side) — shows the Accept/Decline popup
  const [incomingHelperRequest, setIncomingHelperRequest] = useState<any>(null);

  // 🚀 NEW: Bill action feedback (toast text shown briefly after an action)
  const [billActionStatus, setBillActionStatus] = useState<string | null>(null);
  const billStatusTimeoutRef = useRef<any>(null);

  // 🚀 NEW: "My Cart" floating bar + summary popup (Add Items modal).
  // Purely additive — does not touch stagedItems/adjustStagedQty/submitManualOrder.
  const [isCartSummaryOpen, setIsCartSummaryOpen] = useState(false);


  // --- 1. Fetch Data & Sockets ---
  const fetchRestaurantData = async () => {
    try {
      const menuRes = await fetch(`${API_URL}/menu/${restaurantId}`);
      const menuData = await menuRes.json();
      if (menuData.ok) setLiveMenuData(menuData.items);
    } catch (e) {
      console.error("Failed to fetch menu data:", e);
    }
  };

  // 🚀 NEW: Fetch menu categories (read-only — used only to label the category filter dropdown)
  const fetchMenuCategories = async () => {
    try {
      const res = await fetch(`${API_URL}/categories/${restaurantId}`);
      const data = await res.json();
      if (data.ok) setMenuCategories(data.categories);
    } catch (e) {
      console.error("Failed to fetch menu categories:", e);
    }
  };

  const fetchAssignments = async () => {
    if (!hasCapability('order.read')) return;
    try {
      const res = await fetch(`${API_URL}/staff-assignments/${restaurantId}`);
      const data = await res.json();
      if (data.ok) {
        const todayStr = new Date().toISOString().split('T')[0];
        // 🚀 FIXED: Removed the '!a.isHelper' restriction.
        // Now it keeps ALL tasks for today, including active helper assignments!
        setMyAssignments(data.assignments.filter((a: any) => a.date === todayStr));
      }
    } catch (e) { }
  };

  const fetchActiveOrders = async () => {
    if (!hasCapability('bill.read')) return;
    try {
      const res = await fetch(`${API_URL}/tables/active/${restaurantId}`);
      const data = await res.json();
      if (data.ok) setActiveTables(data.tables);
    } catch (err) {
      console.error("Failed to fetch active orders", err);
    }
  };

  // 🚀 NEW: Fetch Dynamic Layout
  const fetchLayoutData = async () => {
    if (!hasCapability('order.read')) return;
    try {
      const [areaRes, tableRes] = await Promise.all([
        fetch(`${API_URL}/areas/${restaurantId}`),
        fetch(`${API_URL}/tables/all/${restaurantId}`)
      ]);
      const areaData = await areaRes.json();
      const tableData = await tableRes.json();

      if (areaData.ok) setDbAreas(areaData.areas);
      if (tableData.ok) setDbTables(tableData.tables);
    } catch (e) {
      console.error("Failed to fetch layout:", e);
    }
  };

  const fetchBillingConfig = async () => {
    if (!hasCapability('bill.read')) return;
    try {
      const res = await fetch(`${API_URL}/billing-config/${restaurantId}`);
      const data = await res.json();
      if (data.ok && data.config) setBillingConfig(data.config);
    } catch (e) {
      console.error("Failed to fetch billing config:", e);
    }
  };

  // 🚀 OPTIMIZED: Unified concurrent initialization
  const initializeStaffApp = async () => {
    try {
      await Promise.all([
        fetchRestaurantData(),
        fetchActiveOrders(),
        fetchLayoutData(),
        fetchAssignments(),
        fetchBillingConfig(),
        fetchMenuCategories(),
        fetchHelperSessions()
      ]);
    } catch (e) {
      console.error("Initialization error:", e);
    }
  };

  useEffect(() => {
    initializeStaffApp();

    const socket = io(SOCKET_URL, {
      extraHeaders: { 'Bypass-Tunnel-Reminder': 'true' },
    });
    socketRef.current = socket;
    const itemReadyEvents = new Set<string>();

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('join_restaurant', { restaurantId });
      void initializeStaffApp();
    });
    socket.on('disconnect', () => setIsConnected(false));

    socket.on('new_order', () => fetchActiveOrders());
    socket.on('order_updated', () => fetchActiveOrders());
    socket.on('menu_updated', () => { fetchRestaurantData(); fetchMenuCategories(); });

    // 🚀 NEW: Listen for layout/area/table modifications dynamically
    socket.on('layout_updated', () => fetchLayoutData());

    socket.on('item_ready', (payload: any) => {
      if (payload.eventId) {
        if (itemReadyEvents.has(payload.eventId)) return;
        itemReadyEvents.add(payload.eventId);
      }
      setWaiterAlert({ table: payload.tableNumber, msg: `Food Ready: ${payload.itemName}` });
      fetchActiveOrders();
    });

    socket.on('waiter_call', (payload: any) => {
      setWaiterAlert({ table: payload.tableNumber, msg: "Needs assistance!" });
    });

    socket.on('cash_payment_request', (payload: any) => {
      setWaiterAlert({ table: payload.tableNumber, msg: "Requested the bill (Cash)" });
    });

    // B11 — Customer has claimed payment; add to pending-confirmation list
    socket.on('payment_pending', (payload: any) => {
      if (!hasCapability('payment.settle')) return;
      setPendingPayments(prev => [
        ...prev.filter(p => p.sessionId !== payload.sessionId),
        payload
      ]);
    });

    // 🚀 LIVE RELOAD: When admin assigns tables or a staff logs in!
    socket.on('payment_confirmed', (payload: any) => {
      setPendingPayments(prev => prev.filter(p => p.sessionId !== payload.sessionId));
      fetchActiveOrders();
    });
    socket.on('session_closed', () => fetchActiveOrders());
    socket.on('staff_updated', () => {
      fetchLayoutData();
      fetchAssignments();
      fetchActiveOrders();
    });

    // 🚀 NEW: Incoming helper request — only show popup to the targeted staff member
    socket.on('incoming_helper_request', (payload: any) => {
      if (
        staffUser?.employeeId === payload.targetStaffEmployeeId ||
        staffUser?.id === payload.targetStaffDocId
      ) {
        setIncomingHelperRequest(payload);
      }
    });

    // 🚀 NEW: Helper was accepted — refresh assignments so acceptor sees requester's tables,
    // and show a confirmation to the requester
    // 🚀 UPDATED: Helper was accepted — sync sessions & alert requester
    socket.on('helper_request_accepted', (payload: any) => {
      fetchAssignments();
      fetchHelperSessions();
      if (payload.requesterStaffId === staffUser?.id ||
        payload.requesterStaffId === staffUser?.employeeId) {
        setWaiterAlert({
          table: '',
          msg: `✅ ${payload.acceptorName} has accepted your help request!`
        });
      }
    });

    // 🚀 NEW: Helper session ended — remove banner and refresh tables
    socket.on('helper_session_ended', (payload: any) => {
      fetchAssignments();
      fetchHelperSessions();
      setWaiterAlert({
        table: '',
        msg: payload.autoEnded ? '⏱️ A helper session automatically ended after 8 hours.' : '🛑 Helper session successfully ended.'
      });
    });

    // 🚀 UPDATED: Helper request declined — notify the requester WITH the decliner's name
    socket.on('helper_request_declined', (payload: any) => {
      if (payload.requesterStaffId === staffUser?.id ||
        payload.requesterStaffId === staffUser?.employeeId) {
        setWaiterAlert({
          table: '',
          msg: `❌ ${payload.declinerName || 'The staff member'} declined your help request.`
        });
      }
    });

    return () => { socket.disconnect(); socketRef.current = null; };
  }, [restaurantId]);

  // 🚀 NEW: Cleanup any pending bill-status toast timeout on unmount
  useEffect(() => {
    return () => {
      if (billStatusTimeoutRef.current) clearTimeout(billStatusTimeoutRef.current);
    };
  }, []);

  // 🚀 NEW: Close the category filter dropdown when clicking outside of it
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (catFilterRef.current && !catFilterRef.current.contains(e.target as Node)) {
        setIsCatFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);



  // 🚀 UPDATED: handleAddHelper now sends a socket-based request to a specific staff
  // member (Staff Name + Restaurant ID + Staff ID + Reason) instead of the old
  // phone-number lookup + direct table assignment. Server verifies Staff ID +
  // Restaurant ID match, then relays to the target staff for Accept/Decline.
  const handleAddHelper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!UI_FEATURES.helpers) { setHelperRequestStatus('error'); setHelperErrorMsg('Helper automation is currently unavailable. Contact your manager for manual assignments.'); return; }
    setHelperRequestStatus('verifying');
    setHelperErrorMsg('');

    try {
      // Get the requester's current assigned tables to share with acceptor
      const requesterTables = myAssignments
        .filter((a: any) => a.staffId === staffUser?.id)
        .map((a: any) => ({ area: a.area, tableName: a.tableId }));

      socketRef.current?.emit("helper_request", {
        restaurantId: helperForm.restaurantId.trim().toUpperCase(),
        targetStaffId: helperForm.staffId.trim().toUpperCase(),
        requesterName: helperForm.staffName.trim(),
        requesterStaffId: staffUser?.id || staffUser?.employeeId || '',
        reason: helperForm.reason.trim(),
        requesterTables,
      });

      // Listen for error response (e.g. Staff ID not found in this restaurant)
      const errorHandler = (data: any) => {
        setHelperRequestStatus('error');
        setHelperErrorMsg(data.message || 'Verification failed. Check the details and try again.');
        socketRef.current?.off('helper_request_error', errorHandler);
      };
      socketRef.current?.once('helper_request_error', errorHandler);

      // Optimistically move to "sent" state after short delay if no error fired
      setTimeout(() => {
        setHelperRequestStatus(prev => prev === 'verifying' ? 'sent' : prev);
      }, 1500);

    } catch (err) {
      setHelperRequestStatus('error');
      setHelperErrorMsg('Failed to send request. Please try again.');
    }
  };

  // --- 2. Handlers ---
  const handleTableClick = (tName: string, tableId: string) => {
    setSelectedTable(tName);
    setSelectedTableId(tableId);
    const pending = pendingOrder(`table:${tableId}`);
    if (pending) {
      setStagedItems(Object.fromEntries(pending.body.items.map((item: any) => [item.id, item.quantity])));
      flashBillStatus('Previous order not confirmed. Add Items restores it for a safe retry.');
    }
    setIsSidebarOpen(false);
    fetchTableDiscount(tName);
  };

  const closeDrawer = () => {
    setSelectedTable(null);
    setSelectedTableId(null);
    setStagedItems({});
  };

  // --- 3. Manual Ordering Logic ---
  const adjustStagedQty = (id: string, delta: number) => {
    setStagedItems(prev => {
      const newQty = (prev[id] || 0) + delta;
      const copy = { ...prev };
      if (newQty <= 0) delete copy[id];
      else copy[id] = newQty;
      return copy;
    });
  };

  const submitManualOrder = async () => {
    if (orderPending || !hasCapability('order.create') || !selectedTable || Object.keys(stagedItems).length === 0) return;

    const recovering = pendingOrder(`table:${selectedTableId}`);
    if (!recovering && Object.keys(stagedItems).some(id => !liveMenuData.some(i => i.id === id))) return alert('An item is no longer available. Update the order.');
    setOrderPending(true);
    const itemsArray = Object.entries(stagedItems).map(([id, qty]) => {
      const item = liveMenuData.find(i => i.id === id) || recovering?.body.items.find((i: any) => i.id === id);
      const rawPrice = typeof item?.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g, "")) : item?.price;
      return { id, name: item?.name || "", price: rawPrice, quantity: qty };
    });
    const total = itemsArray.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    try {
      // 🆕 Ensure this table has an active session before placing a staff-entered order,
      // so it participates in the same "bag" the customer QR flow uses — this is what
      // makes Force Close Session, the shared live bill, and LP-on-payment all work
      // consistently regardless of whether the order came from a customer scan or staff.
      const tableDoc = dbTables.find(t => t.id === selectedTableId);
      let sessionIdToUse: string | null = pendingOrder(`table:${selectedTableId}`)?.body.sessionId || null;
      const openKey = `reztro:staff-open:${restaurantId}:${tableDoc?.id}`;
      const commandId = sessionStorage.getItem(openKey) || sessionCommandId();
      sessionStorage.setItem(openKey, commandId);
      if (tableDoc && !sessionIdToUse) {
        try {
          const joinRes = await fetch(`${API_URL}/sessions/join`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              restaurantId,
              tableDocId: tableDoc.id, commandId,
              tableName: selectedTable
            })
          });
          const joinData = await joinRes.json();
          if (joinData.ok) { sessionIdToUse = joinData.sessionId; sessionStorage.removeItem(openKey); }
        } catch (joinErr) {
          if (joinErr instanceof ApiError && ['SESSION_CLOSED', 'COMMAND_CONFLICT'].includes(joinErr.code)) sessionStorage.removeItem(openKey);
          console.error("Failed to join/create session for manual order:", joinErr);
        }
      }

      if (!sessionIdToUse) throw new Error('Unable to authorize a sitting. Order was not sent.');
      await submitOrder(`table:${selectedTableId}`, {
        restaurantId, tableNumber: selectedTable, name: "Walk-in Guest", phone: "0000000000",
        orderType: "dine-in", items: itemsArray, totalAmount: total, sessionId: sessionIdToUse
      });
      setIsAddItemOpen(false);
      setStagedItems({});
      fetchActiveOrders();
    } catch (err) {
      alert(err instanceof Error ? err.message + " Retry this order to recover its result." : "Order not confirmed. Retry this order to recover its result.");
    } finally { setOrderPending(false); }
  };

  // 🚀 NEW: Derived view of stagedItems for the floating cart bar + summary popup.
  // Read-only — does not modify how stagedItems is built, staged, or submitted.
  const stagedItemsList = Object.entries(stagedItems).map(([id, qty]) => {
    const item = liveMenuData.find(i => i.id === id);
    if (!item) return null;
    const rawPrice = typeof item.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g, "")) : item.price;
    return { id, name: item.name, qty, price: rawPrice, lineTotal: rawPrice * qty };
  }).filter(Boolean) as { id: string; name: string; qty: number; price: number; lineTotal: number }[];

  const stagedItemsCount = stagedItemsList.reduce((sum, it) => sum + it.qty, 0);
  const stagedItemsTotal = stagedItemsList.reduce((sum, it) => sum + it.lineTotal, 0);

  const getAggregatedTableData = (tName: string, tableId = selectedTableId) => {
    const matchingGroups = activeTables.filter(t => t.tableDocId === tableId);
    // Never combine sittings or physical tables because their labels match.
    if (matchingGroups.length !== 1) return null;
    return { ...matchingGroups[0], tableNumber: tName };
  };

  // --- 4. Checkout Logic ---
  const checkoutHold = async (sessionId: string, action: 'hold' | 'release' | 'verify-upi',
    details: { holdId?: string; amount?: number; verifiedFullBill?: boolean } = {}) => {
    const result = await fetch(`${API_URL}/payments/${restaurantId}/checkout`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId, action, ...details }),
    });
    return result.json();
  };
  const openSettlement = async (sessionId: string, tableNumber: string) => {
    if (!hasCapability('payment.settle') || !sessionId || settling) return;
    setSettlePaymentMode('');
    setSettleAmountPaid('');
    setExternalBillVerified(false);
    setSettlementError('');
    setSettling(true);
    try {
      const hold = await checkoutHold(sessionId, 'hold');
      setSettlement({ sessionId, tableNumber, orderIds: hold.orderIds, holdId: hold.holdId, expiresAt: hold.expiresAt, amountMinor: hold.amountMinor });
      if (hold.amountMinor !== null) {
        setSettlePaymentMode('UPI');
        setSettleAmountPaid((hold.amountMinor / 100).toFixed(2));
      }
    } catch (error) {
      setSettlementError(error instanceof Error ? error.message : 'Could not open checkout.');
    } finally { setSettling(false); }
  };
  const cancelSettlement = async () => {
    if (!settlement || settling) return;
    setSettlement(null);
    try { await checkoutHold(settlement.sessionId, 'release', { holdId: settlement.holdId }); }
    catch { setSettlementError('The checkout hold will expire automatically.'); }
  };

  const publishUpiAmount = async () => {
    if (!settlement || settling || !externalBillVerified || !settleAmountPaid.trim()) return;
    setSettling(true);
    setSettlementError('');
    try {
      const verified = await checkoutHold(settlement.sessionId, 'verify-upi',
        { holdId: settlement.holdId, amount: Number(settleAmountPaid), verifiedFullBill: true });
      setSettleAmountPaid((verified.amountMinor / 100).toFixed(2));
      setSettlement({ ...settlement, amountMinor: verified.amountMinor });
    } catch (error) {
      setSettlementError(error instanceof Error ? error.message : 'Could not verify the UPI amount.');
    } finally { setSettling(false); }
  };

  const handleCheckout = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!settlement || settling || !settlePaymentMode || !settleAmountPaid.trim()) return;
    setSettling(true);
    setSettlementError('');
    try {
      await submitSettlement({ holdId: settlement.holdId, sessionId: settlement.sessionId, orderIds: settlement.orderIds,
        method: settlePaymentMode, amount: Number(settleAmountPaid),
        ...(settlement.amountMinor !== null ? { upiVerificationId: settlement.holdId } : {}) });
      setPendingPayments(previous => previous.filter(payment => payment.sessionId !== settlement.sessionId));
      setSettlement(null);
      closeDrawer();
      fetchActiveOrders();
    } catch (error) {
      setSettlementError(error instanceof Error ? error.message : 'Payment outcome could not be confirmed.');
    } finally { setSettling(false); }
  };
  const recoverPreviousPayment = async () => {
    setSettlementError('');
    setSettlementNotice('');
    try {
      const sitting = recoverableSettlements()[0];
      const result = sitting && await recoverSettlement(sitting);
      if (!result) return;
      setPendingPayments(previous => previous.filter(payment => payment.sessionId !== sitting));
      setSettlementNotice(`Verified payment recovered for ${result.tableNumber}.`);
      fetchActiveOrders();
    } catch (error) {
      setSettlementError(error instanceof ApiError && error.status === 404 ?
        'No committed payment found yet. Verify the original result before recording another payment.' :
        error instanceof Error ? error.message : 'Could not recover payment.');
    }
  };

  const selectedTableData = selectedTable ? getAggregatedTableData(selectedTable) : null;
  const drawerSubtotal = selectedTableData?.tableTotalAmount || 0;
  const billingMath = calculateDynamicTotal(drawerSubtotal, tableDiscount.discount, billingConfig);

  const fetchTableDiscount = async (tName: string) => {
    if (!UI_FEATURES.loyalty) return;
    try {
      const res = await fetch(`${API_URL}/tables/discount/${restaurantId}/${encodeURIComponent(tName)}`);
      const data = await res.json();
      if (data.ok) setTableDiscount({ discount: data.discount || 0, points: data.points || 0, breakdown: data.breakdown || [] });
    } catch (e) {
      console.error("Failed to fetch table discount", e);
    }
  };

  // 🚀 NEW: Auto-calculated discount % = ((Grand Total - Amount Paid) / Grand Total) * 100
  const flashBillStatus = (msg: string) => {
    setBillActionStatus(msg);
    if (billStatusTimeoutRef.current) clearTimeout(billStatusTimeoutRef.current);
    billStatusTimeoutRef.current = setTimeout(() => setBillActionStatus(null), 2200);
  };

  // 🚀 NEW: Builds a clean, self-contained HTML document string for the receipt
  // (used by both Download and Print so the printable output is consistent
  // across regular browser printing AND small thermal/POS bill printers).
  const buildReceiptHtml = () => {
    const printableNode = document.getElementById('staff-printable-receipt');
    const innerHtml = printableNode ? printableNode.innerHTML : '<p>No bill data available.</p>';
    const receiptTitle = document.createElement('title');
    receiptTitle.textContent = `Receipt - ${selectedTable || ''}`;
    return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    ${receiptTitle.outerHTML}
    <style>
      @media print {
        @page { margin: 6mm; size: 80mm auto; }
      }
      * { box-sizing: border-box; }
      body {
        font-family: 'JetBrains Mono', 'Courier New', monospace;
        color: #000;
        background: #fff;
        width: 300px;
        margin: 0 auto;
        padding: 16px;
      }
      img { max-width: 100%; }
    </style>
  </head>
  <body>
    ${innerHtml}
  </body>
</html>`;
  };

  // 🚀 NEW: Download — opens the receipt in a new tab and triggers the
  // browser's print dialog so staff can "Save as PDF" (no PDF lib wired in).
  const handleBillDownload = () => {
    const html = buildReceiptHtml();
    const win = window.open('', '_blank');
    if (!win) {
      flashBillStatus('Pop-up blocked — please allow pop-ups');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.onload = () => {
      win.focus();
      win.print();
    };
    flashBillStatus('Opened in new tab');
  };

  // 🚀 NEW: Share — uses the Web Share API when available, otherwise
  // falls back to copying a short summary to the clipboard.
  const handleBillShare = async () => {
    const shareText = `Bill for ${selectedTable || 'table'} — Total ₹${billingMath.finalTotal.toFixed(2)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Receipt', text: shareText });
        flashBillStatus('Shared');
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        flashBillStatus('Copied to clipboard');
      } else {
        flashBillStatus('Sharing not supported on this device');
      }
    } catch (err) {
      // User cancelling the native share sheet also lands here — ignore silently
    }
  };

  // 🚀 NEW: Print — uses a hidden iframe instead of swapping document.body.innerHTML.
  // This avoids wiping React state / reloading the whole app, and prints reliably
  // on small thermal/POS bill printers as well as regular printers.
  const handleBillPrint = () => {
    const html = buildReceiptHtml();
    let iframe = document.getElementById('staff-bill-print-frame') as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.id = 'staff-bill-print-frame';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);
    }
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      flashBillStatus('Unable to access print frame');
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        iframe!.contentWindow?.focus();
        iframe!.contentWindow?.print();
        flashBillStatus('Sent to printer');
      } catch (err) {
        flashBillStatus('Print failed');
      }
    };

    if (iframe.contentDocument?.readyState === 'complete') {
      triggerPrint();
    } else {
      iframe.onload = triggerPrint;
    }
  };

  // 🚀 FIXED: Dynamic Render Card WITH ADVANCED FILTERS
  // Scoped table lists already use the server's restaurant-local assignment date.
  const assignedTables = hasCapability('table.assigned') ? dbTables : dbTables.filter(table => myAssignments.some(grant =>
    grant.staffId === staffUser?.id && !grant.disabled && !grant.isHelper && grant.status !== 'ended' &&
    (grant.scopeType === 'area' ? !!table.areaId && table.areaId === grant.areaId : grant.tableDocId === table.id)
  ));
  const renderCard = (table: any) => {
    const tableData = getAggregatedTableData(table.tableName, table.id);
    const isOcc = !!tableData;
    const capNum = Number(table.capacity);

    // 1. Area Filter
    if (filterAreas.length > 0 && !filterAreas.includes(table.area)) return null;

    // 2. Table Name Filter
    if (filterTables.length > 0 && !filterTables.includes(table.tableName)) return null;

    // 3. Smart Capacity Filter (Shows tables +/- 2 seats from requested number)
    if (filterCapacity !== '') {
      const target = Number(filterCapacity);
      if (!isNaN(target) && Math.abs(capNum - target) > 2) return null;
    }

    // 4. Availability Filter
    if (filterAvailable && isOcc) return null;

    return (
      <div key={table.id} className={`card ${isOcc ? 'card--occupied' : 'card--available'} ${selectedTableId === table.id ? 'is-selected' : ''}`} onClick={() => handleTableClick(table.tableName, table.id)}>
        <div className="card-top">
          <span className="card-icon"><svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
            <path d="M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z" />
          </svg></span>

        </div>
        <div className="card-mid">
          <h2 className="card-title-lrg" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {table.tableName}
          </h2>

        </div>
        <div className="card-bottom">
          {isOcc
            ? <span className="status-pill status-pill--red">OCCUPIED</span>
            : <span className="status-pill status-pill--green">AVAILABLE ({capNum})</span>
          }
        </div>
      </div>
    );
  };

  // ===========================================================================
  // 🚀 NEW: ADD-ITEMS MODAL HELPERS
  // Search (by name) + Veg/Non-veg toggle + Category multi-select, then group
  // the remaining items by category for display. Purely additive — does not
  // touch stagedItems/adjustStagedQty/submitManualOrder or the out-of-stock logic.
  // ===========================================================================

  // Map of category id -> category name, for grouping + the filter dropdown labels
  const categoryNameById: { [key: string]: string } = {};
  menuCategories.forEach((c: any) => { categoryNameById[c.id] = c.name; });

  const resolveCategoryName = (item: any) => {
    if (!item.category) return 'Uncategorized';
    return categoryNameById[item.category] || item.category || 'Uncategorized';
  };

  const toggleCategoryFilter = (categoryId: string) => {
    setMenuCategoryFilter(prev =>
      prev.includes(categoryId) ? prev.filter(c => c !== categoryId) : [...prev, categoryId]
    );
  };

  const clearAllMenuFilters = () => {
    setMenuSearchQuery('');
    setMenuDietFilter({ veg: false, nonVeg: false });
    setMenuCategoryFilter([]);
  };

  const isAnyMenuFilterActive =
    menuSearchQuery.trim() !== '' ||
    menuDietFilter.veg ||
    menuDietFilter.nonVeg ||
    menuCategoryFilter.length > 0;

  // Filter first, then group by category for the categorized sections below
  const filteredMenuItems = liveMenuData.filter((item) => {
    // Search by name (dynamic, case-insensitive)
    if (menuSearchQuery.trim() !== '') {
      const q = menuSearchQuery.trim().toLowerCase();
      if (!String(item.name || '').toLowerCase().includes(q)) return false;
    }

    // Veg / Non-veg — independent toggles. If both or neither are active, show all.
    if (menuDietFilter.veg && !menuDietFilter.nonVeg && !item.isVeg) return false;
    if (menuDietFilter.nonVeg && !menuDietFilter.veg && item.isVeg) return false;

    // Category multi-select
    if (menuCategoryFilter.length > 0 && !menuCategoryFilter.includes(item.category)) return false;

    return true;
  });

  const groupedMenuItems: { categoryName: string, items: any[] }[] = [];
  {
    const groups: { [key: string]: any[] } = {};
    filteredMenuItems.forEach((item) => {
      const catName = resolveCategoryName(item);
      if (!groups[catName]) groups[catName] = [];
      groups[catName].push(item);
    });
    Object.keys(groups).sort((a, b) => a.localeCompare(b)).forEach((catName) => {
      groupedMenuItems.push({ categoryName: catName, items: groups[catName] });
    });
  }

  // 🚀 NEW: Renders one compact menu item card (image-free, fits 10-15 per view).
  // Out-of-stock items keep the exact same disabled/greyed-out behavior as before.
  const renderCompactMenuCard = (item: any) => {
    const qty = stagedItems[item.id] || 0;
    const rawPrice = typeof item.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g, "")) : item.price;

    if (!item.inStock) {
      return (
        <div key={item.id} className="menu-card-compact is-out-of-stock">
          <div className="menu-card-compact-top">
            <span className={`diet-indicator ${item.isVeg ? 'diet-veg' : 'diet-nonveg'}`}><span /></span>
            <span className="menu-card-compact-name">{item.name}</span>
          </div>
          <span className="menu-card-compact-price">₹{rawPrice}</span>
          <button className="btn btn--ghost w-full" style={{ padding: '7px', fontSize: '12px', cursor: 'not-allowed', color: '#888' }} disabled>Out of Stock</button>
        </div>
      );
    }

    return (
      <div key={item.id} className="menu-card-compact">
        <div className="menu-card-compact-top">
          <span className={`diet-indicator ${item.isVeg ? 'diet-veg' : 'diet-nonveg'}`}><span /></span>
          <span className="menu-card-compact-name">{item.name}</span>
        </div>
        <span className="menu-card-compact-price">₹{rawPrice}</span>

        {qty > 0 ? (
          <div className="qty-controls" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-app)', padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border)' }}>
            <button style={{ background: 'transparent', border: 'none', color: 'var(--primary-dark)', fontSize: '16px', cursor: 'pointer', fontWeight: 600, padding: '4px 8px' }} onClick={() => adjustStagedQty(item.id, -1)}>−</button>
            <span style={{ fontWeight: 600, fontSize: '14px', color: 'var(--text-main)' }}>{qty}</span>
            <button style={{ background: 'transparent', border: 'none', color: 'var(--primary-dark)', fontSize: '16px', cursor: 'pointer', fontWeight: 600, padding: '4px 8px' }} onClick={() => adjustStagedQty(item.id, 1)}>+</button>
          </div>
        ) : (
          <button className="btn btn--ghost w-full" style={{ height: '34px', fontSize: '12.5px', borderRadius: '6px' }} onClick={() => adjustStagedQty(item.id, 1)}>
            Add
          </button>
        )}
      </div>
    );
  };



  return (
    <div className="app-container">

      <div className={`drawer-overlay ${isSidebarOpen ? 'is-open' : ''}`} onClick={() => setIsSidebarOpen(false)} style={{ zIndex: 90 }}></div>

      {/* ===== 🚀 NEW UPDATED SIDEBAR BLOCK START ===== */}
      <nav className={`sidebar ${isSidebarOpen ? 'is-open' : ''}`}>
        <div className="sidebar-profile">
          <div
            className="avatar"
            style={{ cursor: 'pointer' }}
            onClick={() => setIsProfileDrawerOpen(true)}
            title="View profile details"
          >
            {staffUser.name.charAt(0).toUpperCase()}
          </div>
          <div
            className="profile-info"
            style={{ cursor: 'pointer' }}
            onClick={() => setIsProfileDrawerOpen(true)}
            title="View profile details"
          >
            <span className="profile-name">{staffUser.name}</span>
            <span className="profile-role">{staffUser.role}</span>
            <span
              style={{ fontSize: '11px', color: '#ff3838', cursor: 'pointer', textDecoration: 'underline' }}
              onClick={(e) => {
                e.stopPropagation();
                onLogout();
              }}
            >
              Logout
            </span>
          </div>
          <button className="btn-close-sidebar" onClick={() => setIsSidebarOpen(false)}>&times;</button>
        </div>

        {/* 🚀 CHANGED: Dynamic Connection Status colors and text based on isConnected state */}
        <div className="sidebar-tenant-status" style={{ padding: '0 .5rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: isConnected ? '#5BD49C' : '#ff3838', boxShadow: isConnected ? '0 0 6px #5BD49C' : '0 0 6px #ff3838' }} />
            <span style={{ fontSize: '11px', color: isConnected ? '#5BD49C' : '#ff3838', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.05em' }}>
              {isConnected ? 'Connected to Server' : 'Not Connected'}
            </span>
          </div>

        </div>
        <div className="saparation-line">&nbsp;</div>

        <ul className="nav-links">
          <li>
            <button className={`nav-btn ${activeView === 'overview' ? 'active' : ''}`} onClick={() => { setActiveView('overview'); setIsSidebarOpen(false); }}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v10" /><path d="M8 12h8" /><path d="M12 12v8" /><path d="M8 20h8" /><path d="M5 12l2-10h10l2 10z" /></svg>
              Floor Overview
            </button>
          </li>
          <li>
            <button className={`nav-btn ${activeView === 'tables' ? 'active' : ''}`} onClick={() => { setActiveView('tables'); setIsSidebarOpen(false); }}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></svg>
              My Tables
            </button>
          </li>
          <li>
            <button className={`nav-btn ${activeView === 'billing' ? 'active' : ''}`} onClick={() => { setActiveView('billing'); setIsSidebarOpen(false); }}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M6 12h.01M18 12h.01" /></svg>
              Billing System
            </button>
          </li>
        </ul>

        {/* 🚀 CHANGED: Appears on both Overview and My Tables, advanced nested accordions */}
        {(activeView === 'overview' || activeView === 'tables') && (
          <details className="filters-dropdown" style={{ marginTop: '5px' }}>
            <summary className="nav-btn" style={{ justifyContent: 'space-between', padding: '10px 14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></svg>
                Filters
              </div>
              <svg className="details-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
            </summary>

            <div style={{ padding: '8px 2px 0' }}>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>

                {/* 1. Multiple Area Select */}
                <details className="filter-accordion">
                  <summary>Areas {filterAreas.length > 0 && <span style={{ color: '#fff' }}>({filterAreas.length})</span>}</summary>
                  <div className="filter-accordion-body">
                    {dbAreas.map(area => (
                      <label key={area.id} className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={filterAreas.includes(area.name)}
                          onChange={(e) => {
                            if (e.target.checked) setFilterAreas([...filterAreas, area.name]);
                            else setFilterAreas(filterAreas.filter(a => a !== area.name));
                          }}
                        />
                        {area.name}
                      </label>
                    ))}
                  </div>
                </details>

                {/* 2. Multiple Table Select (Dependent on Area) */}
                <details className="filter-accordion">
                  <summary>Tables {filterTables.length > 0 && <span style={{ color: '#fff' }}>({filterTables.length})</span>}</summary>
                  <div className="filter-accordion-body">
                    {dbTables
                      .filter(t => filterAreas.length === 0 || filterAreas.includes(t.area))
                      .map(table => (
                        <label key={table.id} className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={filterTables.includes(table.tableName)}
                            onChange={(e) => {
                              if (e.target.checked) setFilterTables([...filterTables, table.tableName]);
                              else setFilterTables(filterTables.filter(tName => tName !== table.tableName));
                            }}
                          />
                          {table.tableName}
                        </label>
                      ))}
                    {dbTables.filter(t => filterAreas.length === 0 || filterAreas.includes(t.area)).length === 0 && (
                      <span style={{ fontSize: '11px', color: '#64748B' }}>No tables available.</span>
                    )}
                  </div>
                </details>

                {/* 3. Seat Capacity Input */}
                <div>
                  <input
                    type="number"
                    placeholder="Seat Capacity (e.g. 11)"
                    className="filter-input"
                    value={filterCapacity}
                    onChange={(e) => setFilterCapacity(e.target.value)}
                    min="1"
                  />
                </div>

                {/* 4. Availability Toggle */}
                <button
                  className={`filter-btn ${filterAvailable ? 'is-active' : ''}`}
                  style={{ width: '100%', textAlign: 'center', padding: '10px' }}
                  onClick={() => setFilterAvailable(!filterAvailable)}
                >
                  {filterAvailable ? 'Showing Available Only' : 'Show Available Only'}
                </button>

                <button
                  className="filter-btn clear-all-btn"
                  style={{ marginTop: '2px' }}
                  onClick={() => {
                    setFilterAreas([]);
                    setFilterTables([]);
                    setFilterCapacity('');
                    setFilterAvailable(false);
                  }}
                >
                  Clear All
                </button>

              </div>
            </div>
          </details>
        )}
      </nav>
      {/* ===== 🚀 NEW UPDATED SIDEBAR BLOCK END ===== */}


      <main className="main-content">
        <header className="top-header">
          <div className="header-left">
            <button className="mobile-menu-btn" onClick={() => setIsSidebarOpen(true)}>
              <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
            </button>
          </div>
        </header>
        {/* 🚀 NEW: Active Helper Sessions Banner (Visible to both Requester and Acceptor) */}
        {activeHelperSessions.length > 0 && (
          <div style={{ margin: '0 0 16px 0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {activeHelperSessions.map(session => {
              // Determine perspective
              const isRequester = session.requesterStaffId === staffUser?.id || session.requesterStaffId === staffUser?.employeeId;
              const otherName = isRequester ? session.acceptorName : session.requesterName;
              const roleText = isRequester ? "is helping you" : "You are helping";
              const startTimeStr = new Date(session.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

              return (
                <div key={session.id} style={{
                  background: '#F0F9FF',
                  border: '1px solid #BAE6FD',
                  borderLeft: '4px solid #0EA5E9',
                  borderRadius: '10px',
                  padding: '12px 16px',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  gap: '12px', boxShadow: '0 1px 3px rgba(16,24,40,.08)'
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#0284C7', marginBottom: '2px' }}>
                      🤝 Active Helper Session
                    </div>
                    <div style={{ fontSize: '12px', color: '#0C4A6E' }}>
                      <strong style={{ color: '#0369A1' }}>{otherName}</strong> {roleText} since {startTimeStr}.
                    </div>
                  </div>
                  <button
                    onClick={() => socketRef.current?.emit('end_helper_session', { restaurantId, sessionId: session.id })}
                    style={{ background: '#EF4444', color: '#fff', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: 700, fontSize: '13px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    End Request
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* B13 — Pending payment confirmation banner (always visible, above all views) */}
        {recoverableSettlements().length > 0 && <button type="button" onClick={() => void recoverPreviousPayment()}>Recover previous payment</button>}
        {settlementNotice && <p role="status">{settlementNotice}</p>}
        {hasCapability('payment.settle') && pendingPayments.length > 0 && (
          <div style={{ margin: '0 0 16px 0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {pendingPayments.map((p, idx) => (
              <div key={p.orderNumber || idx} style={{
                background: '#fff',
                border: '1px solid #B7791F',
                borderLeft: '4px solid #B7791F',
                borderRadius: '10px',
                padding: '12px 16px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                gap: '12px', boxShadow: '0 1px 3px rgba(16,24,40,.08)'
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#B7791F', marginBottom: '2px' }}>
                    💳 Payment Pending Confirmation
                  </div>
                  <div style={{ fontSize: '12px', color: '#6B7280' }}>
                    Table <strong style={{ color: '#1F2733' }}>{p.tableNumber}</strong>&nbsp;·&nbsp;
                    via <strong style={{ color: '#1F2733' }}>{p.method}</strong>&nbsp;·&nbsp;
                    <span style={{ fontFamily: 'monospace', color: '#6B7280' }}>{p.orderNumber}</span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    void openSettlement(p.sessionId, p.tableNumber);
                  }}
                  style={{ background: '#2E7D5B', color: '#fff', border: 'none', padding: '9px 16px', borderRadius: '8px', fontWeight: 700, fontSize: '13px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                  ✓ Confirm Payment
                </button>
              </div>

            ))}
          </div>
        )}

        {activeView === 'overview' && (
          <div>
            <div className="floor-header">
              <h1 className="page-title">Restaurant Overview</h1>
              <p className="page-subtitle">{activeTables.length}/{dbTables.length} Tables Occupied</p>
            </div>

            {/* 🚀 FIXED: Dynamically map the Database Areas */}
            {dbAreas.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>No areas configured in Admin Dashboard.</div>
            ) : (
              dbAreas.map(area => {
                // If Area filter is active, skip areas that aren't selected
                if (filterAreas.length > 0 && !filterAreas.includes(area.name)) return null;

                const areaTables = dbTables.filter(t => t.area === area.name);
                if (areaTables.length === 0) return null;

                const cards = areaTables.map(t => renderCard(t)).filter(Boolean);
                if (cards.length === 0) return null; // Hides area if filters remove all tables

                return (
                  <div key={area.id} style={{ marginBottom: '2.5rem' }}>
                    <h3 style={{ fontSize: '.8rem', color: '#6B7280', textTransform: 'uppercase', letterSpacing: '.1em', borderBottom: '1px solid #CCCCCC', paddingBottom: '.5rem', marginBottom: '1rem', fontWeight: 700 }}>
                      {area.name}
                    </h3>

                    <div className="table-grid">{cards}</div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeView === 'tables' && (
          <div>
            <div className="floor-header">
              <h1 className="page-title">My Assigned Tables</h1>
              <p className="page-subtitle">Showing tables assigned to you for today</p>
            </div>
            <div className="table-grid">
              {/* 🚀 FIXED: Only maps tables assigned to THIS specific staff user! */}
              {assignedTables.map(t => renderCard(t))}

              {/* Fallback if no tables assigned */}
              {assignedTables.length === 0 && (
                <p style={{ color: 'var(--text-muted)', padding: '20px' }}>You have no tables assigned for today.</p>
              )}
            </div>
          </div>
        )}

        {activeView === 'billing' && (
          <div>
            <h1 className="page-title">Advanced Billing</h1>
            <p className="page-subtitle">Select a table to manage invoices and split checks.</p>
            <div style={{ padding: '2rem', border: '1px dashed var(--border)', borderRadius: '12px', textAlign: 'center', color: 'var(--text-muted)' }}>
              Click a table on the Overview tab to initiate checkout.
            </div>
          </div>
        )}
      </main>

      <div className={`drawer-overlay ${selectedTable ? 'is-open' : ''}`} onClick={closeDrawer}></div>
      <aside className={`billing-drawer ${selectedTable ? 'is-open' : ''}`}>
        <div className="drawer-header">
          <div className='heading'>
            <h2 className="drawer-title">{selectedTable}</h2>
            <p className="drawer-server">Server: Julian M.</p>
            <div className="drawer-badges">
              {selectedTableData ? (
                <><span className="badge badge--red">Occupied</span><span className="badge badge--time">Active</span></>
              ) : (
                <span className="badge badge--time">Available</span>
              )}
            </div>
            {hasCapability('session.close') && selectedTableData && selectedTableData.orders?.[0]?.sessionId && (

              <button

                onClick={async () => {

                  if (!window.confirm("End this table's session? This should only be used for abandoned/stuck tables.")) return;

                  const reason = window.prompt("Reason for closing this sitting (8-500 characters):");
                  if (reason === null) return;
                  if (reason.trim().length < 8 || reason.length > 500) {
                    window.alert("Enter a reason between 8 and 500 characters.");
                    return;
                  }
                  try {

                    await fetch(`${API_URL}/sessions/${selectedTableData.orders[0].sessionId}/force-close`, {
                      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason })
                    });

                    fetchActiveOrders();

                    closeDrawer();

                  } catch (err) {

                    console.error(err);

                  }

                }}

                style={{ marginTop: '8px', background: 'transparent', border: '1px solid var(--non-veg-red, #ff3838)', color: 'var(--non-veg-red, #ff3838)', padding: '6px 12px', borderRadius: '8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}

              >Force Close Session</button>

            )}
          </div>
          <button className="btn-close" onClick={closeDrawer}>&times;</button>
        </div>

        <div className="drawer-body">
          <div className="section-header">
            <h3>ACTIVE ORDER</h3>
          </div>

          <ul className="order-items">
            {!selectedTableData || !selectedTableData.items || selectedTableData.items.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No active orders. Tap 'Add Items' to start a tab.</p>
            ) : (
              selectedTableData.items.map((it: any, idx: number) => (
                <li key={idx} className="item-row">
                  <span className="item-qty">{it.quantity}</span>
                  <div>
                    <p className="item-name">{it.name || it.title}</p>
                    <p className="item-mods">Sent to kitchen</p>
                  </div>
                  <span className="item-price">₹{(it.price * it.quantity).toFixed(2)}</span>
                </li>
              ))
            )}
          </ul>

          <button className="btn-dashed" disabled={!hasCapability('order.create')} onClick={() => setIsAddItemOpen(true)}>+ Add Items</button>
        </div>

        <div className="drawer-footer">
          <div className="totals-row">
            <span>Subtotal</span>
            <strong>₹{billingMath.subtotal.toFixed(2)}</strong>
          </div>
          {tableDiscount.breakdown && tableDiscount.breakdown.length > 0 && tableDiscount.breakdown.map((b, idx) => (
            <div key={idx} className="totals-row" style={{ color: 'var(--veg-green)', fontSize: '10px' }}>
              <span>{b.type === 'promo' ? '🎟️' : '🎁'} {b.label}</span>
              <strong>-₹{b.discount.toFixed(2)}</strong>
            </div>
          ))}
          {billingMath.taxesAndFees > 0 && (
            <div className="totals-row">
              <span>Taxes &amp; Fees</span>
              <strong>₹{billingMath.taxesAndFees.toFixed(2)}</strong>
            </div>
          )}
          <div className="totals-row grand-total">
            <span>Total</span>
            <strong>₹{billingMath.finalTotal.toFixed(2)}</strong>
          </div>
          {!hasCapability("payment.settle") && <p role="status">Ask an authorized cashier to confirm the external full bill.</p>}
          <div className="drawer-actions" style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
            <button
              className="btn btn--primary"
              style={{ flex: 1, height: '40px', fontSize: '13px', borderRadius: '8px' }}
              disabled={!selectedTableData || !hasCapability('payment.settle')}
              onClick={() => void openSettlement(selectedTableData.sessionId, selectedTableData.tableNumber)}
            >
              {hasCapability('payment.settle') ? 'Proceed to Checkout' : 'Checkout unavailable (P0-05)'}
            </button>
            <button
              className="btn btn--secondary"
              style={{ height: '40px', padding: '0 16px', fontSize: '13px', background: 'var(--bg-card)', color: 'var(--text-main)', border: '1px solid var(--border)', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
              disabled={!selectedTableData}
              onClick={() => setShowStaffBillModal(true)}
            >
              Bill
            </button>
          </div>
        </div>
      </aside>

      {/* 🚀 NEW: STAFF PROFILE DETAILS DRAWER — same slide-in pattern as billing-drawer */}
      <div className={`drawer-overlay ${isProfileDrawerOpen ? 'is-open' : ''}`} onClick={() => setIsProfileDrawerOpen(false)}></div>
      <aside className={`billing-drawer ${isProfileDrawerOpen ? 'is-open' : ''}`}>
        <div className="drawer-header">
          <div className='heading'>
            <h2 className="drawer-title">My Profile</h2>
            <p className="drawer-server">Staff Details</p>
          </div>
          <button className="btn-close" onClick={() => setIsProfileDrawerOpen(false)}>&times;</button>
        </div>



        <div className="drawer-body">
          <div className="section-header">
            <h3>ACCOUNT INFO</h3>
          </div>

          <ul className="order-items">
            <li className="item-row">
              <div style={{ flex: 1 }}>
                <p className="item-mods">Name</p>
                <p className="item-name">{staffUser?.name || '—'}</p>
              </div>
            </li>
            <li className="item-row">
              <div style={{ flex: 1 }}>
                <p className="item-mods">Role</p>
                <p className="item-name">{staffUser?.role || '—'}</p>
              </div>
            </li>
            <li className="item-row"><div><p className="item-mods">Department</p><p className="item-name">Staff Dashboard</p></div></li>
            <li className="item-row"><div><p className="item-mods">Restaurant</p><p className="item-name">{restaurantName}</p></div></li>
            {staffUser?.phone && <li className="item-row"><div><p className="item-mods">Phone</p><p className="item-name">{staffUser.phone}</p></div></li>}
            <li className="item-row">
              <div style={{ flex: 1 }}>
                <p className="item-mods">{staffUser?.restaurantAlias ? 'Restaurant ID' : 'Legacy Restaurant ID'}</p>
                {staffUser?.restaurantAlias
                  ? <PublicId value={staffUser.restaurantAlias} label="Restaurant ID" />
                  : <p className="item-name" style={{ fontFamily: 'var(--font-mono)', wordBreak: 'break-word' }}>{restaurantId || '—'}</p>}
              </div>
            </li>
            <li className="item-row">
              <div style={{ flex: 1 }}>
                <p className="item-mods">{staffUser?.employeeAlias ? 'Employee ID' : 'Legacy Employee ID'}</p>
                {staffUser?.employeeAlias
                  ? <PublicId value={staffUser.employeeAlias} label="Employee ID" />
                  : <p className="item-name" style={{ fontFamily: 'var(--font-mono)', wordBreak: 'break-word' }}>{staffUser?.employeeId || 'Public ID pending'}</p>}
                <IdentifierDetails restaurantId={staffUser?.restaurantAlias ? restaurantId : undefined}
                  employeeId={staffUser?.employeeAlias ? staffUser.employeeId : undefined} />
              </div>
            </li>
          </ul>
        </div>
      </aside>

      {/* 🚀 MODAL: ADD ITEMS — now with dynamic search + veg/non-veg + category filters,
          category-grouped sections, and a compact (image-free) card so 10-15+ items
          fit per view with the rest scrollable. Staging/out-of-stock logic is unchanged. */}
      {isAddItemOpen && (
        <div className="overlay">
          <div className="modal modal--full">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0 }}>Add Items - {selectedTable}</h2>
              <button className="modal-close" onClick={() => setIsAddItemOpen(false)}>&times;</button>
            </div>

            {/* 🚀 NEW: Search + Veg/Non-veg + Category + Clear All toolbar */}
            <div className="add-items-toolbar">
              <div className="add-items-search">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                <input
                  type="text"
                  placeholder="Search menu items..."
                  value={menuSearchQuery}
                  onChange={(e) => setMenuSearchQuery(e.target.value)}
                />
              </div>

              <button
                className={`diet-toggle-btn diet-toggle-btn--veg ${menuDietFilter.veg ? 'is-active' : ''}`}
                onClick={() => setMenuDietFilter(prev => ({ ...prev, veg: !prev.veg }))}
              >
                <span className="diet-dot" />
                Veg
              </button>

              <button
                className={`diet-toggle-btn diet-toggle-btn--nonveg ${menuDietFilter.nonVeg ? 'is-active' : ''}`}
                onClick={() => setMenuDietFilter(prev => ({ ...prev, nonVeg: !prev.nonVeg }))}
              >
                <span className="diet-dot" />
                Non-Veg
              </button>

              <div className="cat-filter-wrap" ref={catFilterRef}>
                <button
                  className={`cat-filter-trigger ${menuCategoryFilter.length > 0 ? 'is-active' : ''}`}
                  onClick={() => setIsCatFilterOpen(prev => !prev)}
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></svg>
                  Category
                  {menuCategoryFilter.length > 0 && <span className="cat-filter-count">{menuCategoryFilter.length}</span>}
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
                </button>

                {isCatFilterOpen && (
                  <div className="cat-filter-panel">
                    {menuCategories.length === 0 && (
                      <span className="cat-filter-empty">No categories configured.</span>
                    )}
                    {menuCategories.map((c: any) => (
                      <label key={c.id} className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={menuCategoryFilter.includes(c.id)}
                          onChange={() => toggleCategoryFilter(c.id)}
                        />
                        {c.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {isAnyMenuFilterActive && (
                <button className="add-items-clear-btn" onClick={clearAllMenuFilters}>
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                  Clear All
                </button>
              )}
            </div>

            <div className="add-items-list-scroll">
              {groupedMenuItems.length === 0 ? (
                <div className="add-items-no-results">
                  {liveMenuData.length === 0 ? 'Menu is empty. Ask manager to add items.' : 'No items match your filters.'}
                </div>
              ) : (
                groupedMenuItems.map(group => (
                  <div key={group.categoryName} className="menu-category-block">
                    <h4 className="menu-category-heading">{group.categoryName}</h4>
                    <div className="menu-grid-compact">
                      {group.items.map(item => renderCompactMenuCard(item))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div style={{ marginTop: '20px', display: 'flex', gap: '16px', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
              <button
                className="btn btn--ghost"
                style={{ flex: 1, height: '40px', fontSize: '14px', borderRadius: '8px' }}
                onClick={() => setIsAddItemOpen(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn--primary"
                style={{ flex: 1.5, height: '40px', fontSize: '14px', borderRadius: '8px' }}
                disabled={orderPending || Object.keys(stagedItems).length === 0}
                onClick={submitManualOrder}
              >
                Send to Kitchen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🚀 NEW: Floating "Cart" bar — only appears while the Add Items modal is
          open AND at least one item has been staged. Tapping it opens a small
          summary popup listing every selected item + quantity, with a single
          CTA at the bottom that sends the order to the kitchen (same action as
          the existing "Send to Kitchen" button). Purely additive. */}
      {isAddItemOpen && stagedItemsCount > 0 && (
        <div className="floating-cart-bar" onClick={() => setIsCartSummaryOpen(true)}>
          <div className="floating-cart-bar-left">
            <span className="floating-cart-bar-label">CART</span>
            <span className="floating-cart-bar-count">{stagedItemsCount} ITEM{stagedItemsCount !== 1 ? 'S' : ''}</span>
          </div>
          <div className="floating-cart-bar-right">
            View
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>
          </div>
        </div>
      )}

      {/* 🚀 NEW: Cart Summary popup — shows every staged item + quantity + line
          total, with a CTA that triggers the same submitManualOrder() flow as
          "Send to Kitchen". Closing this popup never clears stagedItems; only
          submitting (or Cancel in the Add Items modal) does, exactly as before. */}
      {isCartSummaryOpen && (
        <div className="cart-summary-overlay" onClick={(e) => { if (e.target === e.currentTarget) setIsCartSummaryOpen(false); }}>
          <div className="cart-summary-card">
            <div className="cart-summary-header">
              <span className="cart-summary-header-title">Items Selected — {selectedTable}</span>
              <button className="cart-summary-close" onClick={() => setIsCartSummaryOpen(false)} aria-label="Close cart summary">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>

            <div className="cart-summary-body">
              {stagedItemsList.length === 0 ? (
                <p className="cart-summary-empty">No items selected yet.</p>
              ) : (
                stagedItemsList.map(it => (
                  <div key={it.id} className="cart-summary-row">
                    <span className="cart-summary-qty">{it.qty}×</span>
                    <span className="cart-summary-name">{it.name}</span>
                    <span className="cart-summary-price">₹{it.lineTotal.toFixed(2)}</span>
                  </div>
                ))
              )}
            </div>

            <div className="cart-summary-footer">
              <div className="cart-summary-total-row">
                <span>Total</span>
                <strong>₹{stagedItemsTotal.toFixed(2)}</strong>
              </div>
              <button
                className="btn btn--primary w-full"
                disabled={stagedItemsList.length === 0 || orderPending}
                onClick={() => { setIsCartSummaryOpen(false); submitManualOrder(); }}
              >
                Send to Kitchen
              </button>
            </div>
          </div>
        </div>
      )}

      {settlement && (
        <div className="overlay">
          <form className="modal-confirmpayment" onSubmit={handleCheckout}>
            <h2>Confirm full payment for {settlement.tableNumber}</h2>
            <p>Verify the total and the funds received against the restaurant's external bill. The ordering hold ends at {new Date(settlement.expiresAt).toLocaleTimeString()}.</p>
            <label>Verified payment method
              <select value={settlePaymentMode} required onChange={event => setSettlePaymentMode(event.target.value)}>
                <option value="">Select method</option><option value="Cash">Cash</option><option value="UPI">UPI</option>
              </select>
            </label>
            <label>Verified full amount
              <input type="number" min="0" step="0.01" required readOnly={settlement.amountMinor !== null}
                value={settleAmountPaid} onChange={event => { setSettleAmountPaid(event.target.value); setExternalBillVerified(false); }} />
            </label>
            {settlePaymentMode === 'UPI' && settlement.amountMinor === null && (
              <>
                <label><input type="checkbox" checked={externalBillVerified} onChange={event => setExternalBillVerified(event.target.checked)} />
                  I verified the full amount against the external bill.
                </label>
                <button type="button" disabled={!externalBillVerified || !settleAmountPaid.trim() || settling} onClick={() => void publishUpiAmount()}>
                  Publish verified UPI amount
                </button>
              </>
            )}
            {settlement.amountMinor !== null && <p role="status">The verified UPI amount is available to the guest during this checkout.</p>}
            <label><input type="checkbox" required /> I verified the entire bill and the funds received.</label>
            {settlementError && <p role="alert">{settlementError}</p>}
            <button type="button" disabled={settling} onClick={() => void cancelSettlement()}>Cancel</button>
            <button className="btn btn--primary" disabled={settling}>{settling ? 'Confirming...' : 'Record verified full payment'}</button>
          </form>
        </div>
      )}
      {!settlement && settlementError && <p role="alert">{settlementError}</p>}

      {waiterAlert && (
        <div className="waiter-alert-overlay">
          <div className="waiter-alert-modal">
            <div style={{ fontSize: '3rem', marginBottom: '8px' }}>🔔</div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 8px', color: 'var(--primary-dark)' }}>{waiterAlert.table}</h2>
            <p style={{ fontSize: '.95rem', fontWeight: 600, color: 'var(--text-muted)', margin: '0 0 20px' }}>{waiterAlert.msg}</p>
            <button
              style={{ width: '100%', background: 'var(--primary-light)', color: '#fff', border: 'none', padding: '14px', borderRadius: '10px', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }}
              onClick={() => setWaiterAlert(null)}
            >
              OK, I'm on it
            </button>
          </div>

        </div>
      )}
      {/* 🚀 NEW: Add Helper Floating Button */}
      <button
        onClick={() => { setIsHelperModalOpen(true); if (!UI_FEATURES.helpers) { setHelperRequestStatus('error'); setHelperErrorMsg('Helper automation is unavailable. Ask your manager for a manual assignment.'); } }}
        style={{ position: 'fixed', bottom: '20px', right: '20px', background: 'var(--primary-light)', color: '#fff', border: 'none', padding: '11px 18px', borderRadius: '50px', fontWeight: 600, fontSize: '.85rem', boxShadow: '0 4px 10px rgba(26,46,111,.25)', cursor: 'pointer', zIndex: 100 }}

      >
        {UI_FEATURES.helpers ? '+ Add Extra Helper' : 'Helper automation unavailable'}
      </button>

      {/* 🚀 UPDATED: Add Helper Modal — now collects Staff Name, Restaurant ID,
          Employee ID, and Reason, then sends a socket-based request to that
          specific staff member instead of directly assigning a helper. */}
      {isHelperModalOpen && (
        <div className="overlay" onClick={() => {
          setIsHelperModalOpen(false);
          setHelperRequestStatus('idle');
          setHelperErrorMsg('');
          setHelperForm({ staffName: '', restaurantId: '', staffId: '', reason: '' });
        }}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: '420px' }}>

            {helperRequestStatus === 'sent' ? (
              /* ── SUCCESS STATE ── */
              <div style={{ textAlign: 'center', padding: '10px 0 6px' }}>
                <div style={{
                  width: '52px', height: '52px', borderRadius: '50%',
                  background: 'var(--success-bg)', display: 'flex',
                  alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 14px', fontSize: '24px'
                }}>✅</div>
                <h2 style={{ marginBottom: '6px', color: 'var(--primary-dark)' }}>Request Sent!</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '20px', lineHeight: 1.5 }}>
                  Your help request has been sent. Waiting for the staff member to accept.
                </p>
                <button
                  onClick={() => {
                    setIsHelperModalOpen(false);
                    setHelperRequestStatus('idle');
                    setHelperForm({ staffName: '', restaurantId: '', staffId: '', reason: '' });
                  }}
                  style={{
                    width: '100%', padding: '11px', background: 'var(--primary-light)',
                    color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  Done
                </button>
              </div>
            ) : (
              /* ── FORM STATE ── */
              <>
                <div style={{ marginBottom: '18px' }}>
                  <h2 style={{ marginBottom: '4px', color: 'var(--primary-dark)', fontSize: '1.1rem' }}>
                    Request Extra Hands
                  </h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '12px', lineHeight: 1.5 }}>
                    Enter the staff member's details to verify and send them a help request.
                  </p>
                </div>

                {helperRequestStatus === 'error' && (
                  <div style={{
                    background: 'var(--danger-bg)', border: '1px solid var(--danger)',
                    borderRadius: '8px', padding: '10px 12px', marginBottom: '14px',
                    fontSize: '12.5px', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '8px'
                  }}>
                    <span>⚠️</span>
                    <span>{helperErrorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleAddHelper} style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>

                  {/* Staff Name */}
                  <div>
                    <label style={{
                      display: 'block', fontSize: '11px', fontWeight: 600,
                      color: 'var(--text-muted)', textTransform: 'uppercase',
                      letterSpacing: '.05em', marginBottom: '5px'
                    }}>
                      Staff Name
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. Ravi Kumar"
                      value={helperForm.staffName}
                      onChange={e => setHelperForm({ ...helperForm, staffName: e.target.value })}
                      style={{
                        width: '100%', padding: '10px 12px', borderRadius: '8px',
                        border: '1px solid var(--border)', fontSize: '13.5px',
                        color: 'var(--text-main)', background: 'var(--bg-app)',
                        outline: 'none', boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Restaurant ID */}
                  <div>
                    <label style={{
                      display: 'block', fontSize: '11px', fontWeight: 600,
                      color: 'var(--text-muted)', textTransform: 'uppercase',
                      letterSpacing: '.05em', marginBottom: '5px'
                    }}>
                      Restaurant ID
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. RESTO-XXXX"
                      value={helperForm.restaurantId}
                      onChange={e => setHelperForm({ ...helperForm, restaurantId: e.target.value })}
                      style={{
                        width: '100%', padding: '10px 12px', borderRadius: '8px',
                        border: '1px solid var(--border)', fontSize: '13.5px',
                        color: 'var(--text-main)', background: 'var(--bg-app)',
                        outline: 'none', boxSizing: 'border-box',
                        fontFamily: 'var(--font-mono)'
                      }}
                    />
                  </div>

                  {/* Staff ID */}
                  <div>
                    <label style={{
                      display: 'block', fontSize: '11px', fontWeight: 600,
                      color: 'var(--text-muted)', textTransform: 'uppercase',
                      letterSpacing: '.05em', marginBottom: '5px'
                    }}>
                      Employee ID
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. XXXXX-12AB"
                      value={helperForm.staffId}
                      onChange={e => setHelperForm({ ...helperForm, staffId: e.target.value })}
                      style={{
                        width: '100%', padding: '10px 12px', borderRadius: '8px',
                        border: '1px solid var(--border)', fontSize: '13.5px',
                        color: 'var(--text-main)', background: 'var(--bg-app)',
                        outline: 'none', boxSizing: 'border-box',
                        fontFamily: 'var(--font-mono)'
                      }}
                    />
                  </div>

                  {/* Reason */}
                  <div>
                    <label style={{
                      display: 'block', fontSize: '11px', fontWeight: 600,
                      color: 'var(--text-muted)', textTransform: 'uppercase',
                      letterSpacing: '.05em', marginBottom: '5px'
                    }}>
                      Reason
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. Festival Rush, Large Group"
                      value={helperForm.reason}
                      onChange={e => setHelperForm({ ...helperForm, reason: e.target.value })}
                      style={{
                        width: '100%', padding: '10px 12px', borderRadius: '8px',
                        border: '1px solid var(--border)', fontSize: '13.5px',
                        color: 'var(--text-main)', background: 'var(--bg-app)',
                        outline: 'none', boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Buttons */}
                  <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsHelperModalOpen(false);
                        setHelperRequestStatus('idle');
                        setHelperErrorMsg('');
                        setHelperForm({ staffName: '', restaurantId: '', staffId: '', reason: '' });
                      }}
                      style={{
                        flex: 1, padding: '11px', background: 'transparent',
                        border: '1px solid var(--border)', color: 'var(--text-main)',
                        borderRadius: '8px', fontWeight: 600, cursor: 'pointer', fontSize: '13px'
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!UI_FEATURES.helpers || helperRequestStatus === 'verifying'}
                      style={{
                        flex: 2, padding: '11px',
                        background: helperRequestStatus === 'verifying' ? '#8BADDB' : 'var(--primary-light)',
                        color: '#fff', border: 'none', borderRadius: '8px',
                        fontWeight: 600, cursor: helperRequestStatus === 'verifying' ? 'not-allowed' : 'pointer',
                        fontSize: '13px', transition: '.15s'
                      }}
                    >
                      {helperRequestStatus === 'verifying' ? 'Verifying...' : 'Verify & Send Request'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* 🚀 NEW: Incoming Helper Request popup — shown to the target staff member.
          They can Accept (assigns the requester's tables to them and notifies
          the requester) or Decline (notifies the requester it was declined). */}
      {incomingHelperRequest && (
        <div className="waiter-alert-overlay">
          <div className="waiter-alert-modal" style={{ maxWidth: '340px', width: '92%' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '8px' }}>🤝</div>
            <h2 style={{
              fontSize: '1.15rem', fontWeight: 800, margin: '0 0 6px',
              color: 'var(--primary-dark)'
            }}>
              Help Request
            </h2>
            <p style={{
              fontSize: '.9rem', color: 'var(--text-muted)',
              margin: '0 0 6px', lineHeight: 1.5
            }}>
              <strong style={{ color: 'var(--text-main)' }}>
                {incomingHelperRequest.requesterName}
              </strong>{' '}
              is requesting your help
            </p>
            <div style={{
              background: 'var(--bg-app)', borderRadius: '8px',
              padding: '10px 14px', margin: '10px 0 18px',
              border: '1px solid var(--border)', textAlign: 'left'
            }}>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '.05em' }}>Reason</div>
              <div style={{ fontSize: '13px', color: 'var(--text-main)', fontWeight: 600 }}>
                {incomingHelperRequest.reason}
              </div>
              {incomingHelperRequest.requesterTables?.length > 0 && (
                <>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px', marginTop: '8px', textTransform: 'uppercase', letterSpacing: '.05em' }}>Tables to assist</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-main)', fontWeight: 600 }}>
                    {incomingHelperRequest.requesterTables.map((t: any) => t.tableName || t.tableId).join(', ') || 'All assigned tables'}
                  </div>
                </>
              )}
            </div>
            <div style={{ display: 'flex', gap: '10px', width: '100%' }}>
              <button
                onClick={() => {
                  socketRef.current?.emit("helper_request_declined", {
                    restaurantId: incomingHelperRequest.restaurantId,
                    requesterStaffId: incomingHelperRequest.requesterStaffId,
                    declinerName: staffUser?.name || 'Staff' // 👈 ADDED THIS
                  });
                  setIncomingHelperRequest(null);
                }}
                style={{
                  flex: 1, padding: '12px', background: 'transparent',
                  border: '1px solid var(--border)', borderRadius: '10px',
                  fontWeight: 700, fontSize: '.9rem', cursor: 'pointer',
                  color: 'var(--text-main)'
                }}
              >
                Decline
              </button>
              <button
                onClick={() => {
                  socketRef.current?.emit("helper_accepted", {
                    restaurantId: incomingHelperRequest.restaurantId,
                    requesterStaffId: incomingHelperRequest.requesterStaffId,
                    requesterName: incomingHelperRequest.requesterName, // 👈 ADDED
                    acceptorName: staffUser?.name || 'Staff',
                    acceptorStaffDocId: staffUser?.id || '',
                    acceptorEmployeeId: staffUser?.employeeId || '', // 👈 ADDED
                    requesterTables: incomingHelperRequest.requesterTables,
                    reason: incomingHelperRequest.reason,
                  });
                  setIncomingHelperRequest(null);
                }}
                style={{
                  flex: 2, padding: '12px', background: 'var(--primary-light)',
                  color: '#fff', border: 'none', borderRadius: '10px',
                  fontWeight: 700, fontSize: '.9rem', cursor: 'pointer'
                }}
              >
                ✓ Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🚀 REDESIGNED: STAFF BILL PREVIEW — compact "wallet pass" style card            */}
      {/* Anchored near the top-right per the requested layout, with a slim icon-only   */}
      {/* action bar (Download / Share / Print) styled to match the dashboard.          */}
      {showStaffBillModal && (
        <div className="bill-pass-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowStaffBillModal(false); }}>
          <div className="bill-pass-card">

            <div className="bill-pass-header">
              <span className="bill-pass-header-title">Bill Preview</span>
              <button className="bill-pass-close" onClick={() => setShowStaffBillModal(false)} aria-label="Close bill preview">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>

            <div className="bill-pass-body">
              <div id="staff-printable-receipt">
                <InvoicePreview
                  config={billingConfig || { taxSettings: { gstMode: 'exclusive', defaultGstRate: 5 }, extraCharges: { packingFee: 0, deliveryFee: 0 }, header: {}, footer: {} }}
                  orderData={{
                    items: selectedTableData?.items?.map((item: any) => ({ name: item.name || item.title, qty: item.quantity, rate: item.price })) || [],
                    orderNumber: "TAB-" + selectedTable,
                    // tableNumber: selectedTable 
                    tableNumber: selectedTable ?? undefined
                  }}
                />
              </div>
            </div>

            <div className="bill-pass-actionbar">
              <button className="bill-pass-action" onClick={handleBillDownload} title="Download" aria-label="Download bill">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                <span>Download</span>
              </button>
              <span className="bill-pass-divider" />
              <button className="bill-pass-action" onClick={handleBillShare} title="Share" aria-label="Share bill">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" /></svg>
                <span>Share</span>
              </button>
              <span className="bill-pass-divider" />
              <button className="bill-pass-action" onClick={handleBillPrint} title="Print" aria-label="Print bill">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></svg>
                <span>Print</span>
              </button>
            </div>

            {billActionStatus && (
              <div className="bill-pass-toast">{billActionStatus}</div>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
