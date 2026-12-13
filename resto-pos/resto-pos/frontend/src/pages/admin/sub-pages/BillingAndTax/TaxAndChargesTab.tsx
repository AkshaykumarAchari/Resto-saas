import React from 'react';
import { BillingConfig } from './BillingAndTaxDashboard';

interface Props {
  taxSettings:  BillingConfig['taxSettings'];
  extraCharges: BillingConfig['extraCharges'];
  onUpdateTax:     (patch: Partial<BillingConfig['taxSettings']>)  => void;
  onUpdateCharges: (patch: Partial<BillingConfig['extraCharges']>) => void;
}

// ─── Tooltip component ───────────────────────────────────────────────────────
function Tooltip({ text }: { text: string }) {
  return (
    <span className="bt-tooltip-wrap" title={text}>
      <span className="bt-tooltip-icon">?</span>
    </span>
  );
}

// ─── Toggle Switch ───────────────────────────────────────────────────────────
function Toggle({ checked, onChange, id }: { checked: boolean; onChange: (v: boolean) => void; id: string }) {
  return (
    <label className="bt-toggle" htmlFor={id}>
      <input
        type="checkbox"
        id={id}
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        className="bt-toggle-input"
      />
      <span className="bt-toggle-slider" />
    </label>
  );
}

export default function TaxAndChargesTab({ taxSettings, extraCharges, onUpdateTax, onUpdateCharges }: Props) {
  const halfRate = (taxSettings.defaultGstRate / 2).toFixed(2);

  return (
    <div className="bt-form-grid">

      {/* ── SECTION 1: GST Mode ──────────────────────────────────────── */}
      <div className="bt-form-section">
        <div className="bt-section-header">
          <h3 className="bt-section-title">GST Taxation Mode</h3>
          <p className="bt-section-desc">
            Determines how GST is handled in relation to the menu price shown to customers.
          </p>
        </div>

        <div className="bt-section-body">
          {/* Mode Selector — Radio Cards */}
          <div className="bt-mode-cards">
            <label className={`bt-mode-card ${taxSettings.gstMode === 'exclusive' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="gstMode"
                value="exclusive"
                checked={taxSettings.gstMode === 'exclusive'}
                onChange={() => onUpdateTax({ gstMode: 'exclusive' })}
                style={{ display: 'none' }}
              />
              <div className="bt-mode-check">{taxSettings.gstMode === 'exclusive' ? '●' : '○'}</div>
              <div>
                <p className="bt-mode-title">Tax Exclusive <span className="bt-mode-badge">Recommended</span></p>
                <p className="bt-mode-desc">
                  Menu price <strong>does not</strong> include GST. Tax is calculated and added on top
                  at checkout. Most common for Indian restaurants.<br />
                  <em>Example: ₹100 item + 5% GST = <strong>₹105 total</strong></em>
                </p>
              </div>
            </label>

            <label className={`bt-mode-card ${taxSettings.gstMode === 'inclusive' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="gstMode"
                value="inclusive"
                checked={taxSettings.gstMode === 'inclusive'}
                onChange={() => onUpdateTax({ gstMode: 'inclusive' })}
                style={{ display: 'none' }}
              />
              <div className="bt-mode-check">{taxSettings.gstMode === 'inclusive' ? '●' : '○'}</div>
              <div>
                <p className="bt-mode-title">Tax Inclusive</p>
                <p className="bt-mode-desc">
                  Menu price <strong>already includes</strong> GST. System reverse-calculates
                  CGST & SGST for the receipt summary.<br />
                  <em>Example: ₹105 price → GST back-calc = <strong>₹5 (CGST ₹2.5 + SGST ₹2.5)</strong></em>
                </p>
              </div>
            </label>
          </div>

          {/* GST Rate Input */}
          <div className="bt-field-group" style={{ marginTop: '24px' }}>
            <label className="bt-label">
              Default GST Rate (%)
              <Tooltip text="Standard Indian restaurant GST is 5% (without ITC). Some fine-dining/AC restaurants may attract 18%. Consult your CA before changing." />
            </label>
            <div className="bt-input-row">
              <input
                type="number"
                className="bt-input bt-input-narrow"
                min={0}
                max={28}
                step={0.5}
                value={taxSettings.defaultGstRate}
                onChange={e => onUpdateTax({ defaultGstRate: parseFloat(e.target.value) || 0 })}
              />
              <span className="bt-input-suffix">%</span>
            </div>
          </div>

          {/* CGST / SGST Split Info Card */}
          <div className="bt-info-card">
            <div className="bt-info-card-icon">ℹ</div>
            <div>
              <p className="bt-info-card-title">CGST & SGST Split Breakdown</p>
              <p className="bt-info-card-text">
                Under Indian GST law, restaurant tax on local dine-in sales is split equally between
                Central (CGST) and State (SGST). At your current rate of&nbsp;
                <strong>{taxSettings.defaultGstRate}%</strong>:
              </p>
              <div className="bt-gst-split-grid">
                <div className="bt-gst-split-item">
                  <span className="bt-gst-label">CGST (Central)</span>
                  <span className="bt-gst-value">{halfRate}%</span>
                </div>
                <div className="bt-gst-split-divider">+</div>
                <div className="bt-gst-split-item">
                  <span className="bt-gst-label">SGST (State)</span>
                  <span className="bt-gst-value">{halfRate}%</span>
                </div>
                <div className="bt-gst-split-divider">=</div>
                <div className="bt-gst-split-item accent">
                  <span className="bt-gst-label">Total GST</span>
                  <span className="bt-gst-value">{taxSettings.defaultGstRate}%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 2: Service Charge ────────────────────────────────── */}
      <div className="bt-form-section">
        <div className="bt-section-header">
          <h3 className="bt-section-title">Service Charge</h3>
          <p className="bt-section-desc">
            Applied as a percentage of the subtotal before GST. Note: Service Charge is not a tax —
            it is a voluntary charge and must be clearly disclosed to customers.
          </p>
        </div>

        <div className="bt-section-body">
          {/* Toggle Row */}
          <div className="bt-toggle-row">
            <div>
              <p className="bt-toggle-label">Enable Service Charge</p>
              <p className="bt-toggle-sublabel">Adds a configurable percentage to each bill</p>
            </div>
            <Toggle
              id="serviceChargeToggle"
              checked={taxSettings.applyServiceCharge}
              onChange={v => onUpdateTax({ applyServiceCharge: v })}
            />
          </div>

          {/* Service Charge Rate — shown only when enabled */}
          {taxSettings.applyServiceCharge && (
            <div className="bt-field-group" style={{ marginTop: '16px' }}>
              <label className="bt-label">Service Charge Rate (%)</label>
              <div className="bt-input-row">
                <input
                  type="number"
                  className="bt-input bt-input-narrow"
                  min={0}
                  max={20}
                  step={0.5}
                  value={taxSettings.serviceChargePct}
                  onChange={e => onUpdateTax({ serviceChargePct: parseFloat(e.target.value) || 0 })}
                />
                <span className="bt-input-suffix">%</span>
              </div>
              <p className="bt-field-hint">CCPA guidelines: max recommended is 10%. Customers have the right to waive it.</p>
            </div>
          )}
        </div>
      </div>

      {/* ── SECTION 3: Extra Fixed Charges ──────────────────────────── */}
      <div className="bt-form-section">
        <div className="bt-section-header">
          <h3 className="bt-section-title">Extra Charges</h3>
          <p className="bt-section-desc">
            Fixed rupee charges added to the bill. Applied after GST for packaging/delivery costs.
          </p>
        </div>

        <div className="bt-section-body">
          <div className="bt-two-col">
            <div className="bt-field-group">
              <label className="bt-label">
                Packing Fee (₹)
                <Tooltip text="A flat rupee amount charged per order for takeaway or delivery packaging. Not applicable for dine-in orders." />
              </label>
              <div className="bt-input-row">
                <span className="bt-input-prefix">₹</span>
                <input
                  type="number"
                  className="bt-input bt-input-prefixed"
                  min={0}
                  step={1}
                  value={extraCharges.packingFee}
                  onChange={e => onUpdateCharges({ packingFee: parseFloat(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="bt-field-group">
              <label className="bt-label">
                Delivery Fee (₹)
                <Tooltip text="A flat rupee amount charged for home delivery orders. This appears on the bill only for orders flagged as delivery." />
              </label>
              <div className="bt-input-row">
                <span className="bt-input-prefix">₹</span>
                <input
                  type="number"
                  className="bt-input bt-input-prefixed"
                  min={0}
                  step={1}
                  value={extraCharges.deliveryFee}
                  onChange={e => onUpdateCharges({ deliveryFee: parseFloat(e.target.value) || 0 })}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 4: Round-Off Explanation ────────────────────────── */}
      <div className="bt-form-section">
        <div className="bt-section-header">
          <h3 className="bt-section-title">Round-Off Logic</h3>
          <p className="bt-section-desc">Automatically applied — no configuration required.</p>
        </div>
        <div className="bt-section-body">
          <div className="bt-info-card neutral">
            <div className="bt-info-card-icon">✦</div>
            <div>
              <p className="bt-info-card-title">Auto Round-Off to Nearest Rupee</p>
              <p className="bt-info-card-text">
                After all taxes and charges are computed, the final payable amount is automatically
                rounded to the nearest whole rupee (₹). The difference (e.g. +₹0.30 or −₹0.45)
                is displayed as <strong>"Round Off"</strong> on the receipt — a standard Indian
                accounting practice compliant with GST invoice rules.
              </p>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
