import { apiFetch as fetch } from '../../utils/apiFetch';
import { sendCommand } from '../../utils/secureSocket';
import React, { useState, useEffect, useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import './PaymentModal.css';
import { API_URL } from '../../config';

// ─── Props ──────────────────────────────────────────────────────────────────
interface PaymentModalProps {
  restaurantId: string;
  sessionId: string;
  sessionClosed: boolean;
  activeOrderIds: string[];
  tableNumber: string;
  items: { name: string; price: number; quantity: number }[];
  onClose: () => void;
  onSuccess: () => void;
  socketRef: React.MutableRefObject<any>;
}

// ─── Screen machine ─────────────────────────────────────────────────────────
type Screen = 'method' | 'upi' | 'cash-pending' | 'awaiting-staff' | 'success';
type VerifiedUpi = { id: string; amountMinor: number; remainingMs: number; url: string; qr: string };

const fmt2 = (n: number) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const askStaff = 'Contact staff to confirm your payment amount, then try UPI again.';

export default function PaymentModal({
  restaurantId,
  sessionId,
  sessionClosed,
  activeOrderIds,
  tableNumber,
  items,
  onClose,
  onSuccess,
  socketRef,
}: PaymentModalProps) {
  const [screen, setScreen]               = useState<Screen>('method');
  const [billingConfig, setBillingConfig] = useState<any>(null);
  const [confirmedPayment, setConfirmedPayment] = useState<{ amount: number; method: string; paymentId: string; paidAt: string } | null>(null);
  const [verifiedUpi, setVerifiedUpi] = useState<VerifiedUpi | null>(null);
  const [upiMessage, setUpiMessage] = useState('');
  const [checkingUpi, setCheckingUpi] = useState(false);
  const upiRequest = useRef<AbortController | null>(null);

  // ── Fetch billing config on mount ───────────────────────────────────────
  useEffect(() => {
    if (!restaurantId) return;
    fetch(`${API_URL}/billing-config/${restaurantId}`)
      .then(r => r.json())
      .then(data => { if (data.ok && data.config) setBillingConfig(data.config); })
      .catch(err => console.error('Failed to load billing config:', err));
  }, [restaurantId]);

  useEffect(() => () => upiRequest.current?.abort(), [sessionId, sessionClosed]);
  useEffect(() => {
    if (!verifiedUpi) return;
    const timer = window.setTimeout(() => {
      setVerifiedUpi(null);
      setUpiMessage(askStaff);
      setScreen(current => current === 'upi' ? 'method' : current);
    }, verifiedUpi.remainingMs);
    return () => window.clearTimeout(timer);
  }, [verifiedUpi]);

  // ── Fire onSuccess when success screen mounts ───────────────────────────────────
  useEffect(() => {
    if (screen === 'success') onSuccess();
  }, [screen]);

  // ── Listen for staff payment confirmation via socket ───────────────────────────
  // When staff confirms payment in StaffApp, backend emits 'payment_confirmed'.
  // The server scopes the event to the settled sitting.
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;
    const onConfirmed = (payload: any) => {
      if (payload.sessionId === sessionId && Number.isFinite(payload.amount) && typeof payload.paymentId === 'string') {
        upiRequest.current?.abort();
        setConfirmedPayment(payload);
        setScreen('success');
      }
    };
    socket.on('payment_confirmed', onConfirmed);
    return () => { socket.off('payment_confirmed', onConfirmed); };
  }, [sessionId, socketRef]);

  const readUpi = async (launch = false) => {
    if (sessionClosed || upiRequest.current) return;
    const controller = new AbortController();
    upiRequest.current = controller;
    setCheckingUpi(true);
    setUpiMessage('');
    const startedAt = performance.now();
    try {
      const response = await fetch(API_URL + '/sessions/' + encodeURIComponent(sessionId) + '/upi', { signal: controller.signal });
      const { payment } = await response.json() as { payment: VerifiedUpi | null };
      if (controller.signal.aborted) return;
      const remainingMs = payment ? payment.remainingMs - (performance.now() - startedAt) : 0;
      if (!payment || !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor <= 0 ||
          !(remainingMs > 0) || !payment.url.startsWith('upi://pay?')) {
        setVerifiedUpi(null);
        setUpiMessage(askStaff);
        setScreen('method');
        return;
      }
      setVerifiedUpi({ ...payment, remainingMs });
      setScreen('upi');
      if (launch && verifiedUpi?.id === payment.id && verifiedUpi.url === payment.url) {
        window.location.assign(payment.url);
      } else if (launch) {
        setUpiMessage('The verified amount changed. Review it before opening your UPI app.');
      }
    } catch {
      if (!controller.signal.aborted) {
        setVerifiedUpi(null);
        setUpiMessage('Could not verify the payment amount. Check your connection or contact staff.');
        setScreen('method');
      }
    } finally {
      upiRequest.current = null;
      setCheckingUpi(false);
    }
  };

  const handleCashPay = () => {
    if (sessionClosed || !sendCommand(socketRef.current, 'cash_payment_request', { restaurantId, tableNumber, sessionId })) return;
    setScreen('cash-pending');
  };

  const notifyStaffPaid = (method: 'Cash' | 'UPI') => {
    if (sessionClosed || !sendCommand(socketRef.current, 'payment_confirmation_request', {
      sessionId, restaurantId, tableNumber, orderIds: activeOrderIds, method,
    })) return;
    setVerifiedUpi(null);
    setScreen('awaiting-staff');
  };

  const header  = billingConfig?.header ?? {};
  const footer  = billingConfig?.footer ?? {};

  // ─────────────────────────────────────────────────────────────────────────
  // SCREENS
  // ─────────────────────────────────────────────────────────────────────────
  const renderMethod = () => (
    <>
      <p role="status">{upiMessage || 'Staff confirm the payable amount from the restaurant’s bill.'}</p>
      {[
        { name: 'UPI', detail: 'GPay · PhonePe · Paytm', icon: '📱' },
        { name: 'Net Banking', detail: 'Opens the UPI flow', icon: '🏦' },
      ].map(method => (
        <button key={method.name} className="pm-method-card" disabled={checkingUpi} onClick={() => void readUpi()}>
          <span className="pm-method-icon">{method.icon}</span>
          <div><div className="pm-method-name">{method.name}</div><div className="pm-method-sub">{method.detail}</div></div>
        </button>
      ))}
      <button className="pm-method-card" disabled={checkingUpi} onClick={handleCashPay}>
        <span className="pm-method-icon">💵</span>
        <div><div className="pm-method-name">Cash</div><div className="pm-method-sub">We'll notify staff</div></div>
      </button>
    </>
  );

  const renderUpi = (payment: VerifiedUpi) => (
    <div className="pm-center-block">
      <div className="pm-amount-badge"><span>Staff-verified amount</span>{'₹' + fmt2(payment.amountMinor / 100)}</div>
      {upiMessage && <p role="status">{upiMessage}</p>}
      <button className="pm-btn-primary" disabled={checkingUpi} onClick={() => void readUpi(true)}>Open UPI app</button>
      <QRCodeCanvas value={payment.qr} size={160} title="Restaurant UPI payment QR" />
      <p className="pm-status-text">To pay by QR, confirm the current amount with staff before entering it in your UPI app.</p>
      <button className="pm-btn-primary" disabled={checkingUpi} onClick={() => notifyStaffPaid('UPI')}>I've Paid</button>
      <button className="pm-btn-secondary" disabled={checkingUpi} onClick={() => { setVerifiedUpi(null); setScreen('method'); }}>Back</button>
    </div>
  );

  const renderCashPending = () => (
    <div className="pm-center-block">
      <div className="pm-pulse-ring">💵</div>
      <p className="pm-status-text">Ask your waiter to confirm the amount and hand them the cash.</p>
      <button className="pm-btn-primary" onClick={() => notifyStaffPaid('Cash')}>I've Paid Cash</button>
    </div>
  );

  const renderAwaitingStaff = () => (
    <div className="pm-center-block">
      <div className="pm-pulse-ring">⏳</div>
      <p className="pm-status-text">Waiting for staff to verify that the funds were received.</p>
    </div>
  );

  const renderSuccess = () => (
    <>
      <div className="pm-success-banner">
        <div className="pm-success-icon">✅</div>
        <h2 className="pm-success-title">Payment Successful!</h2>
        <p className="pm-success-sub">Thank you for dining with us 🙏</p>
      </div>

      {/* Thermal Receipt */}
      <div id="pm-printable-receipt" className="pm-receipt">
        {/* Store header */}
        <div className="pm-receipt-store-name">{header.storeName || 'RESTAURANT'}</div>
        {header.address && <p className="pm-receipt-address">{header.address}</p>}
        {header.phone   && <p className="pm-receipt-address">📞 {header.phone}</p>}

        <div className="pm-receipt-dashes" />

        <div className="pm-receipt-center">PAYMENT CONFIRMATION</div>

        <div className="pm-receipt-row small">
          <span>Payment: {confirmedPayment?.paymentId}</span>
          <span>{confirmedPayment && new Date(confirmedPayment.paidAt).toLocaleDateString('en-IN')}</span>
        </div>
        <div className="pm-receipt-row small">
          <span>Table: {tableNumber}</span>
          <span>{confirmedPayment && new Date(confirmedPayment.paidAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}</span>
        </div>
        {header.gstin && (
          <div className="pm-receipt-row small"><span>GSTIN: {header.gstin}</span></div>
        )}

        <div className="pm-receipt-dashes" />

        {/* Items */}
        <div className="pm-receipt-row bold">
          <span className="pm-receipt-item-name">Item</span>
          <span>Qty</span>
          <span className="pm-receipt-item-amt">Amount</span>
        </div>
        <div className="pm-receipt-dashes" />
        {items.map((item, i) => (
          <div key={i} className="pm-receipt-row">
            <span className="pm-receipt-item-name">{item.name}</span>
            <span>×{item.quantity}</span>
            <span className="pm-receipt-item-amt">₹{fmt2(item.price * item.quantity)}</span>
          </div>
        ))}

        <div className="pm-receipt-dashes" />

        <div className="pm-receipt-row grand">
          <span>VERIFIED AMOUNT PAID</span>
          <span>{confirmedPayment && '\u20b9' + fmt2(confirmedPayment.amount)}</span>
        </div>

        <div className="pm-receipt-dashes" />
        <div className="pm-receipt-center">Payment via {confirmedPayment?.method}</div>
        {footer.customMessage && (
          <p className="pm-receipt-footer-msg">{footer.customMessage}</p>
        )}
        <p className="pm-receipt-footer-msg" style={{ color: '#bbb', fontSize: 10 }}>Powered by Reztro POS</p>
      </div>

      <button className="pm-download-btn" onClick={() => window.print()}>
        📥 Download Bill
      </button>
    </>
  );

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="pm-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pm-card">
        <div className="pm-header">
          <h2 className="pm-title">
            {screen === 'method'         && 'Pay Your Bill'}
            {screen === 'upi'            && 'Pay with UPI'}
            {screen === 'cash-pending'   && 'Pay with Cash'}
            {screen === 'awaiting-staff' && 'Confirming Payment…'}
            {screen === 'success'        && 'Receipt'}
          </h2>
          {(
            <button className="pm-close-btn" onClick={onClose}>✕</button>
          )}
        </div>

        {sessionClosed && screen !== 'success' && <p role="status">This sitting is closed. Awaiting any final confirmation; further requests are disabled.</p>}
        {screen === 'method'         && !sessionClosed && renderMethod()}
        {screen === 'upi'            && !sessionClosed && verifiedUpi && renderUpi(verifiedUpi)}
        {screen === 'cash-pending'   && renderCashPending()}
        {screen === 'awaiting-staff' && renderAwaitingStaff()}
        {screen === 'success'        && renderSuccess()}
      </div>
    </div>
  );
}
