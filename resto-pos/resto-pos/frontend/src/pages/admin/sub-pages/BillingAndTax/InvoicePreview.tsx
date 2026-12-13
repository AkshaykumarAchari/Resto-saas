import React, { useMemo } from 'react';
import { BillingConfig } from './BillingAndTaxDashboard';
import './InvoicePreview.css';

interface Props {
  config: BillingConfig;
  showDownload?: boolean;
  orderData?: {
    items: { name: string; qty: number; rate: number; unit?: string }[];
    orderNumber?: string;
    tableNumber?: string;
  } | null;
  id?: string;
}

// ─── Mock Order (as specified: Brazilian Nut · Qty 0.705 · Rate ₹4490) ──────
const MOCK_ITEMS = [
  { name: 'Brazilian Nut Truffle', qty: 0.705, rate: 4490, unit: 'kg' },
  { name: 'Peri Peri Grilled Chicken', qty: 2, rate: 345, unit: 'pcs' },
  { name: 'Mango Lassi', qty: 3, rate: 120, unit: 'pcs' },
];

// ─── Formatting helpers ─────────────────────────────────────────────────────
const fmt = (n: number): string =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

const fmtRs = (n: number): string => `₹${fmt(n)}`;

// ─── Core calculation engine (mirrors what POS would do) ────────────────────
function calcBill(config: BillingConfig, itemsOverride?: { name: string; qty: number; rate: number; unit?: string }[]) {
  const { gstMode, defaultGstRate, applyServiceCharge, serviceChargePct } = config.taxSettings;
  const { packingFee, deliveryFee } = config.extraCharges;
  const rate = defaultGstRate / 100;

  const sourceItems = itemsOverride ?? MOCK_ITEMS;

  let subtotal = 0;
  const lineItems = sourceItems.map(item => {
    const lineTotal = item.qty * item.rate;
    subtotal += lineTotal;
    return { ...item, lineTotal };
  });

  let taxableAmount = subtotal;
  let gstAmount = 0;
  let taxIncluded = false;

  if (gstMode === 'inclusive') {
    // Reverse calculation: extract GST already embedded in the price
    taxableAmount = subtotal / (1 + rate);
    gstAmount = subtotal - taxableAmount;
    taxIncluded = true;
  } else {
    // Exclusive: add on top
    gstAmount = subtotal * rate;
    taxableAmount = subtotal;
  }

  const cgst = gstAmount / 2;
  const sgst = gstAmount / 2;

  const serviceCharge = applyServiceCharge
    ? taxableAmount * (serviceChargePct / 100)
    : 0;

  const preTotalWithExtras = (gstMode === 'inclusive' ? subtotal : subtotal + gstAmount) +
    serviceCharge + packingFee + deliveryFee;

  const rounded = Math.round(preTotalWithExtras);
  const roundOff = rounded - preTotalWithExtras;

  return {
    lineItems,
    subtotal,
    taxableAmount,
    gstAmount,
    cgst,
    sgst,
    serviceCharge,
    packingFee,
    deliveryFee,
    roundOff,
    grandTotal: rounded,
    taxIncluded,
  };
}

// ─── Dotted separator ────────────────────────────────────────────────────────
const Dashes = () => <div className="bt-receipt-dashes" />;

// ─── Main Component ──────────────────────────────────────────────────────────
export default function InvoicePreview({ config, showDownload, orderData, id }: Props) {
  // Stable bill number — does NOT change on every keystroke
  const stableBillNo = useMemo(() =>
    orderData?.orderNumber || `INV-${Math.floor(Math.random() * 9000) + 1000}`,
    []);

  // Use real items when orderData is passed, otherwise use MOCK_ITEMS
  const bill = orderData
    ? calcBill(config, orderData.items)
    : calcBill(config);

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  const { header, footer, taxSettings } = config;

  return (
    <div className="bt-preview-wrap">
      {!orderData && (
        <div className="bt-preview-hint">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          This is a live preview using a mock order. Changes to Invoice Details &amp; Tax tabs reflect instantly.
        </div>
      )}

      {/* ── THERMAL RECEIPT PAPER ──────────────────────────────────── */}
      <div id={id || "pm-printable-receipt"} className="bt-receipt-paper">
        {/* Perforation top */}
        <div className="bt-receipt-perf top" />

        <div className="bt-receipt-body">

          {/* HEADER */}
          <div className="bt-receipt-header">
            {header.logoUrl && (
              <img src={header.logoUrl} crossOrigin="anonymous" alt="Logo" className="bt-receipt-logo" />
            )}
            <h1 className="bt-receipt-store">{header.storeName || 'YOUR RESTAURANT NAME'}</h1>
            {header.address && <p className="bt-receipt-address">{header.address}</p>}
            {header.phone && <p className="bt-receipt-address">📞 {header.phone}</p>}
          </div>

          <Dashes />

          {/* TAX INVOICE label */}
          <div className="bt-receipt-center">
            <span className="bt-receipt-invoice-type">
              {taxSettings.gstMode === 'inclusive' ? 'GST INCLUSIVE TAX INVOICE' : 'TAX INVOICE (GST Exclusive)'}
            </span>
          </div>

          {/* Meta row */}
          <div className="bt-receipt-meta">
            <div><span className="bt-receipt-meta-label">Bill No.</span> <span className="bt-receipt-meta-val">{stableBillNo}</span></div>
            <div><span className="bt-receipt-meta-label">Date:</span> <span className="bt-receipt-meta-val">{dateStr}</span></div>
            <div><span className="bt-receipt-meta-label">Time:</span> <span className="bt-receipt-meta-val">{timeStr}</span></div>
            <div><span className="bt-receipt-meta-label">Table:</span> <span className="bt-receipt-meta-val">{orderData?.tableNumber || 'T-07'}</span></div>
          </div>

          {/* GSTIN & FSSAI */}
          {(header.gstin || header.fssai) && (
            <>
              <Dashes />
              <div className="bt-receipt-reg">
                {header.gstin && <p>GSTIN: <strong>{header.gstin}</strong></p>}
                {header.fssai && <p>FSSAI: <strong>{header.fssai}</strong></p>}
              </div>
            </>
          )}

          <Dashes />

          {/* ITEMS TABLE HEADER */}
          <div className="bt-receipt-item-header">
            <span className="bt-rih-item">Item</span>
            <span className="bt-rih-qty">Qty</span>
            <span className="bt-rih-rate">Rate</span>
            <span className="bt-rih-amt">Amount</span>
          </div>

          <Dashes />

          {/* ITEMS */}
          {bill.lineItems.map((item, i) => (
            <div key={i} className="bt-receipt-item-row">
              <span className="bt-ri-name">{item.name}</span>
              <span className="bt-ri-qty">{item.qty}{item.unit}</span>
              <span className="bt-ri-rate">{fmtRs(item.rate)}</span>
              <span className="bt-ri-amt">{fmtRs(item.lineTotal)}</span>
            </div>
          ))}

          <Dashes />

          {/* SUBTOTAL */}
          <div className="bt-receipt-sum-row">
            <span>Subtotal</span>
            <span>{fmtRs(bill.subtotal)}</span>
          </div>

          {/* TAXABLE AMOUNT (shown when inclusive to explain reverse calc) */}
          {bill.taxIncluded && (
            <div className="bt-receipt-sum-row small">
              <span>Taxable Value (excl. GST)</span>
              <span>{fmtRs(bill.taxableAmount)}</span>
            </div>
          )}

          {/* GST Split */}
          <div className="bt-receipt-sum-row small">
            <span>CGST @ {(taxSettings.defaultGstRate / 2).toFixed(2)}%</span>
            <span>{fmtRs(bill.cgst)}</span>
          </div>
          <div className="bt-receipt-sum-row small">
            <span>SGST @ {(taxSettings.defaultGstRate / 2).toFixed(2)}%</span>
            <span>{fmtRs(bill.sgst)}</span>
          </div>

          {/* Service Charge */}
          {taxSettings.applyServiceCharge && bill.serviceCharge > 0 && (
            <div className="bt-receipt-sum-row small">
              <span>Service Charge @ {taxSettings.serviceChargePct}%</span>
              <span>{fmtRs(bill.serviceCharge)}</span>
            </div>
          )}

          {/* Extra charges */}
          {bill.packingFee > 0 && (
            <div className="bt-receipt-sum-row small">
              <span>Packing Fee</span>
              <span>{fmtRs(bill.packingFee)}</span>
            </div>
          )}
          {bill.deliveryFee > 0 && (
            <div className="bt-receipt-sum-row small">
              <span>Delivery Fee</span>
              <span>{fmtRs(bill.deliveryFee)}</span>
            </div>
          )}

          {/* Round Off */}
          {bill.roundOff !== 0 && (
            <div className="bt-receipt-sum-row small muted">
              <span>Round Off</span>
              <span>{bill.roundOff > 0 ? '+' : ''}{fmtRs(Math.abs(bill.roundOff))}</span>
            </div>
          )}

          <Dashes />

          {/* GRAND TOTAL */}
          <div className="bt-receipt-grand-total">
            <span>GRAND TOTAL</span>
            <span>{fmtRs(bill.grandTotal)}</span>
          </div>

          {/* GST Summary mini table */}
          <Dashes />
          <div className="bt-receipt-gst-table">
            <div className="bt-rgt-header">
              <span>GST%</span><span>Taxable</span><span>CGST</span><span>SGST</span><span>Total</span>
            </div>
            <div className="bt-rgt-row">
              <span>{taxSettings.defaultGstRate}%</span>
              <span>{fmtRs(bill.taxableAmount)}</span>
              <span>{fmtRs(bill.cgst)}</span>
              <span>{fmtRs(bill.sgst)}</span>
              <span>{fmtRs(bill.gstAmount)}</span>
            </div>
          </div>

          <Dashes />

          {/* UPI QR Code — printed receipt scan-to-pay */}
          {config.header.upiQrUrl && (
            <div className='UPI-Qr-phote' style={{ textAlign: 'center', marginTop: '15px', marginBottom: '4px' }}>
              <img
                src={config.header.upiQrUrl}
                crossOrigin="anonymous"
                style={{ width: '100px', height: '100px' }}
                alt="Pay via UPI"
              />
              <div style={{ fontSize: '10px', marginTop: '4px', color: '#555' }}>
                Scan to Pay
              </div>
            </div>
          )}

          {/* FOOTER */}
          <div className="bt-receipt-footer-text">
            {footer.customMessage && <p className="bt-receipt-thankyou">{footer.customMessage}</p>}
            {footer.termsAndConditions && (
              <p className="bt-receipt-terms">{footer.termsAndConditions}</p>
            )}
            <p className="bt-receipt-powered">Powered by Reztro POS</p>
          </div>

          {/* Download Bill button — only shown when requested (e.g. PaymentModal success screen) */}
          {showDownload && (
            <div style={{ padding: '0 12px 16px' }}>
              <button
                id="pm-download-trigger"
                className="bt-download-btn"
                onClick={() => window.print()}
              >
                📥 Download Bill
              </button>
            </div>
          )}

        </div>

        {/* Perforation bottom */}
        <div className="bt-receipt-perf bottom" />
      </div>
    </div>
  );
}
