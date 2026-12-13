import { apiFetch as fetch } from '../../../../utils/apiFetch';
import React, { useState, useEffect, useCallback } from 'react';
import './BillingAndTax.css';
import InvoiceDetailsTab from './InvoiceDetailsTab';
import TaxAndChargesTab from './TaxAndChargesTab';
import InvoicePreview from './InvoicePreview';
import { API_URL } from '../../../../config';

// ─── Receipt SVG Icon ───────────────────────────────────────────────────────
const ReceiptIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
);

// ─── Shared BillingConfig Type ──────────────────────────────────────────────
export interface BillingConfig {
  header: {
    logoUrl: string;
    logoUploadId?: string;
    storeName: string;
    address: string;
    phone: string;
    gstin: string;
    fssai: string;
    upiId: string;
    upiQrUrl: string;
    upiQrUploadId?: string;
  };
  footer: {
    customMessage: string;
    termsAndConditions: string;
  };
  taxSettings: {
    gstMode: 'inclusive' | 'exclusive';
    defaultGstRate: number;
    applyServiceCharge: boolean;
    serviceChargePct: number;
  };
  extraCharges: {
    packingFee: number;
    deliveryFee: number;
  };
}

const DEFAULT_CONFIG: BillingConfig = {
  header: { logoUrl: '', storeName: '', address: '', phone: '', gstin: '', fssai: '', upiId: '', upiQrUrl: '' },
  footer: { customMessage: 'Thank you for dining with us! Visit again.', termsAndConditions: '' },
  taxSettings: { gstMode: 'exclusive', defaultGstRate: 5, applyServiceCharge: false, serviceChargePct: 0 },
  extraCharges: { packingFee: 0, deliveryFee: 0 },
};

const TABS = [
  { id: 'invoice', label: 'Invoice Details', icon: '🏪' },
  { id: 'tax',     label: 'Tax & Charges',   icon: '⚖️' },
];

export default function BillingAndTaxDashboard({ restaurantId }: { restaurantId: string }) {
  const [activeTab, setActiveTab] = useState<'invoice' | 'tax'>('invoice');
  const [config, setConfig] = useState<BillingConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // ─── Fetch on mount ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!restaurantId) return;
    setLoading(true);
    fetch(`${API_URL}/billing-config/${restaurantId}`)
      .then(r => r.json())
      .then(data => {
        if (data.ok && data.config) {
          // Deep-merge with defaults to ensure no missing keys
          setConfig(prev => ({
            header: { ...DEFAULT_CONFIG.header, ...data.config.header },
            footer: { ...DEFAULT_CONFIG.footer, ...data.config.footer },
            taxSettings: { ...DEFAULT_CONFIG.taxSettings, ...data.config.taxSettings },
            extraCharges: { ...DEFAULT_CONFIG.extraCharges, ...data.config.extraCharges },
          }));
        }
      })
      .catch(err => console.error('Failed to load billing config:', err))
      .finally(() => setLoading(false));
  }, [restaurantId]);

  // ─── Partial updaters (pass down to children) ────────────────────────────
  const updateHeader = useCallback((patch: Partial<BillingConfig['header']>) =>
    setConfig(prev => ({ ...prev, header: { ...prev.header, ...patch } })), []);

  const updateFooter = useCallback((patch: Partial<BillingConfig['footer']>) =>
    setConfig(prev => ({ ...prev, footer: { ...prev.footer, ...patch } })), []);

  const updateTaxSettings = useCallback((patch: Partial<BillingConfig['taxSettings']>) =>
    setConfig(prev => ({ ...prev, taxSettings: { ...prev.taxSettings, ...patch } })), []);

  const updateExtraCharges = useCallback((patch: Partial<BillingConfig['extraCharges']>) =>
    setConfig(prev => ({ ...prev, extraCharges: { ...prev.extraCharges, ...patch } })), []);

  // ─── Save handler ────────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/billing-config/${restaurantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (data.ok) {
        showToast('Configuration saved successfully!', 'success');
      } else {
        showToast(data.error || 'Failed to save.', 'error');
      }
    } catch {
      showToast('Network error. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const showToast = (msg: string, type: 'success' | 'error') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  if (loading) {
    return (
      <div className="bt-loading-wrap">
        <div className="bt-spinner" />
        <p>Loading billing configuration…</p>
      </div>
    );
  }

  return (
    <div className="bt-dashboard">

      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div className="bt-page-header">
        <div className="bt-page-title-group">
          <div className="bt-page-icon"><ReceiptIcon /></div>
          <div>
            <h2 className="bt-page-title">Billing & Tax</h2>
            <p className="bt-page-subtitle">Manage your invoice settings, GST structure, and receipt format.</p>
          </div>
        </div>
        <button className="bt-save-btn" onClick={handleSave} disabled={saving}>
          {saving ? <><span className="bt-btn-spinner" /> Saving…</> : '💾 Save Changes'}
        </button>
      </div>

      {/* ── Tab Navigation ──────────────────────────────────────────── */}
      <div className="bt-tabs">
        {TABS.map(tab => (
          <button
            key={tab.id}
            className={`bt-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id as any)}
          >
            <span>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab Content ─────────────────────────────────────────────── */}
      <div className="bt-tab-content">
        {activeTab === 'invoice' && (
          <div className="bt-split-view">
            <div className="bt-split-left">
              <InvoiceDetailsTab
                header={config.header}
                footer={config.footer}
                onUpdateHeader={updateHeader}
                onUpdateFooter={updateFooter}
                restaurantId={restaurantId}
              />
            </div>
            <div className="bt-split-right">
              <InvoicePreview config={config} />
            </div>
          </div>
        )}
        {activeTab === 'tax' && (
          <TaxAndChargesTab
            taxSettings={config.taxSettings}
            extraCharges={config.extraCharges}
            onUpdateTax={updateTaxSettings}
            onUpdateCharges={updateExtraCharges}
          />
        )}
      </div>

      {/* ── Toast Notification ──────────────────────────────────────── */}
      {toast && (
        <div className={`bt-toast ${toast.type}`}>
          {toast.type === 'success' ? '✓' : '✕'} {toast.msg}
        </div>
      )}
    </div>
  );
}
