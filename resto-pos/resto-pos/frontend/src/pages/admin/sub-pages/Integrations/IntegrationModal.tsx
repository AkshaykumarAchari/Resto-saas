import { apiFetch as fetch } from '../../../../utils/apiFetch';
// =============================================================================
// IntegrationModal.tsx  — v2.0  (BullMQ / Production)
// Slide-out configuration panel. Self-contained; no imports from existing files.
//
// MODE 1 — Disconnected: Secure credentials form
//   • Merchant ID, Client ID, Client Secret, API Key with eye-toggle
//   • Read-only Webhook URL with clipboard copy
//
// MODE 2 — Connected: Management view with two tabs
//   • Tab "Status"   — Health metrics, BullMQ queue info, live toggle
//   • Tab "Menu Sync"— External catalog mapping table (read-only)
// =============================================================================

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
   Eye, EyeOff, Copy, CheckCheck, ShieldCheck, AlertTriangle,
  Loader2, Wifi, WifiOff, ToggleLeft, ToggleRight,
  Activity, RefreshCw, Package, Layers, CheckCircle2, Zap,
  Clock, TrendingUp, Server,
} from 'lucide-react';
import type { IntegrationRecord, IntegrationStatus, ProviderMeta } from './IntegrationsDashboard';
import { API_URL } from '../../../../config';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  restaurantId: string;
  provider: 'swiggy' | 'zomato';
  meta: ProviderMeta;
  existingRecord: IntegrationRecord | null;
  onClose: () => void;
  onConnectionChange: (r: IntegrationRecord) => void;
}

interface ConnectForm {
  merchantId: string;
  clientId: string;
  clientSecret: string;
  apiKey: string;
}

interface CatalogRow {
  externalId: string;
  name: string;
  category: string;
  price: string;
  available: boolean;
}

type ActiveTab = 'status' | 'menu' | 'mapping';  // Phase 2 D2: catalog mapping added

// Phase 2 D2: POS menu item shape (from /api/integrations/menu-items/:restId)
interface PosItem {
  id: string;       // Firestore document ID — used as mapping key
  name: string;
  category: string | null;
  price: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function buildWebhookUrl(restaurantId: string, provider: string): string {
  const base = window.location.origin.replace(':5173', ':5000');
  return `${base}/api/integrations/webhook/${provider}?rid=${restaurantId}`;
}

function validateForm(f: ConnectForm): string | null {
  if (!f.merchantId.trim())        return 'Merchant ID is required.';
  if (!f.clientId.trim())          return 'Client ID is required.';
  if (f.clientSecret.trim().length < 8) return 'Client Secret must be ≥ 8 characters.';
  if (!f.apiKey.trim())            return 'API Key is required.';
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Secure Input — field with eye-toggle
// ─────────────────────────────────────────────────────────────────────────────

function SecureInput({
  id, label, placeholder, value, onChange, accentColor, secret = false, readOnly = false,
}: {
  id: string; label: string; placeholder: string; value: string;
  onChange?: (v: string) => void; accentColor: string; secret?: boolean; readOnly?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div style={{ marginBottom: '16px' }}>
      <label htmlFor={id} style={{
        display: 'block', fontSize: '11px', fontWeight: 700,
        color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '7px',
      }}>
        {label} {!readOnly && <span style={{ color: '#ef4444' }}>*</span>}
      </label>
      <div style={{ position: 'relative' }}>
        <input
          id={id} readOnly={readOnly}
          autoComplete="new-password"
          type={secret && !visible ? 'password' : 'text'}
          placeholder={placeholder}
          value={value}
          onChange={e => onChange?.(e.target.value)}
          style={{
            width: '100%', padding: `11px ${secret || readOnly ? '42px' : '14px'} 11px 14px`,
            border: '1px solid var(--border,#F3F4F6)',
            borderRadius: '11px',
            background: readOnly ? 'var(--bg-main,#f9f4f0)' : 'var(--bg-card,#fff)',
            fontFamily: readOnly ? 'monospace' : 'var(--font-sans)',
            fontSize: readOnly ? '11px' : '14px',
            color: readOnly ? 'var(--text-muted)' : 'var(--text-main)',
            outline: 'none', transition: 'border-color 0.2s', boxSizing: 'border-box' as const,
          }}
          onFocus={e => { if (!readOnly) e.currentTarget.style.borderColor = accentColor; }}
          onBlur={e => { e.currentTarget.style.borderColor = 'var(--border,#F3F4F6)'; }}
        />
        {(secret || readOnly) && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => secret ? setVisible(v => !v) : undefined}
            style={{
              position: 'absolute', right: '12px', top: '50%',
              transform: 'translateY(-50%)',
              background: 'transparent', border: 'none',
              cursor: secret ? 'pointer' : 'default',
              color: 'var(--text-muted)', padding: '2px',
            }}
          >
            {secret ? (visible ? <EyeOff size={15} /> : <Eye size={15} />) : null}
          </button>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// StatusTab
// ─────────────────────────────────────────────────────────────────────────────

function StatusTab({
  record, provider, accentColor, restaurantId, onToggle,
}: {
  record: IntegrationRecord; provider: string; accentColor: string;
  restaurantId: string; onToggle: (s: 'connected' | 'disconnected') => void;
}) {
  const [toggling, setToggling] = useState(false);
  const [ping, setPing] = useState<'idle' | 'running' | 'ok' | 'fail'>('idle');
  const [pingMs, setPingMs] = useState<number | null>(null);
  const isActive = record.status === 'connected';

  const runPing = async () => {
    setPing('running');
    const t = performance.now();
    try {
      const r = await fetch(`${API_URL}/integrations/${restaurantId}`);
      setPingMs(Math.round(performance.now() - t));
      setPing(r.ok ? 'ok' : 'fail');
    } catch { setPing('fail'); setPingMs(null); }
  };

  const doToggle = async () => {
    const next: IntegrationStatus = isActive ? 'disconnected' : 'connected';
    setToggling(true);
    try {
      await fetch(`${API_URL}/integrations/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId, provider, status: next }),
      });
      onToggle(next);
    } catch { /* optimistic — UI updates anyway */ }
    setToggling(false);
  };

  const mkCard = (style?: React.CSSProperties): React.CSSProperties => ({
    background: 'var(--bg-card,#fff)',
    borderRadius: '14px', padding: '16px 18px',
    border: '1px solid var(--border)', marginBottom: '12px', ...style,
  });

  return (
    <div>
      {/* Status banner */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '12px',
        padding: '14px 16px', borderRadius: '14px', marginBottom: '16px',
        background: isActive ? '#dcfce7' : '#f3f4f6',
        border: `1px solid ${isActive ? '#bbf7d0' : '#e5e7eb'}`,
      }}>
        {isActive ? <Wifi size={18} color="#16a34a" /> : <WifiOff size={18} color="#6b7280" />}
        <div>
          <p style={{ fontWeight: 800, fontSize: '14px', color: isActive ? '#15803d' : '#374151', margin: 0 }}>
            {isActive ? 'Integration Live' : 'Integration Paused'}
          </p>
          <p style={{ fontSize: '12px', color: isActive ? '#166534' : '#6b7280', margin: 0 }}>
            {isActive
              ? `Orders routing through BullMQ queue → ${provider}`
              : 'Queue paused — no orders being received'}
          </p>
        </div>
      </div>

      {/* Metrics grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: '10px', marginBottom: '12px' }}>
        {[
          { Icon: Package,    lbl: 'Synced Items', val: String(record.menuItemCount ?? '—') },
          { Icon: TrendingUp, lbl: 'Latency',      val: record.latencyMs ? `${record.latencyMs}ms` : '—', color: record.latencyMs && record.latencyMs < 200 ? '#16a34a' : '#d97706' },
          { Icon: Clock,      lbl: 'Last Sync',    val: record.lastSyncAt ? new Date(record.lastSyncAt).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}) : '—' },
          { Icon: Layers,     lbl: 'Queue',        val: 'BullMQ + Redis' },
        ].map(({ Icon, lbl, val, color }) => (
          <div key={lbl} style={{ background: 'var(--bg-main)', borderRadius: '12px', padding: '14px', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
              <Icon size={13} color={accentColor} />
              <p style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', margin: 0 }}>{lbl}</p>
            </div>
            <p style={{ fontSize: '16px', fontWeight: 800, color: color ?? 'var(--text-main)', margin: 0 }}>{val}</p>
          </div>
        ))}
      </div>

      {/* Health check card */}
      <div style={mkCard({ display: 'flex', alignItems: 'center', justifyContent: 'space-between' })}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Server size={15} color={accentColor} />
          <div>
            <p style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-main)', margin: 0 }}>Backend Health</p>
            <p style={{ fontSize: '11px', color: ping === 'ok' ? '#16a34a' : ping === 'fail' ? '#ef4444' : 'var(--text-muted)', margin: 0 }}>
              {ping === 'ok' && pingMs !== null ? `Responded in ${pingMs}ms ✓`
                : ping === 'fail' ? 'Unreachable — is the server running?'
                : ping === 'running' ? 'Pinging…'
                : 'Click to run a live ping'}
            </p>
          </div>
        </div>
        <button
          onClick={runPing} disabled={ping === 'running'}
          style={{
            padding: '7px 14px', background: 'var(--bg-main)', border: '1px solid var(--border)',
            borderRadius: '9px', fontSize: '12px', fontWeight: 700, cursor: 'pointer',
            color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '5px',
          }}
        >
          {ping === 'running' ? <Loader2 size={12} style={{ animation: 'int-spin 1s linear infinite' }} /> : <RefreshCw size={12} />}
          Ping
        </button>
      </div>

      {/* Toggle card */}
      <div style={mkCard({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 0 })}>
        <div>
          <p style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-main)', margin: '0 0 2px' }}>
            {isActive ? 'Pause Integration' : 'Resume Integration'}
          </p>
          <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0 }}>
            {isActive ? 'Drains BullMQ queue and stops accepting orders.' : 'Resumes BullMQ worker and order routing.'}
          </p>
        </div>
        <button onClick={doToggle} disabled={toggling} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}>
          {toggling
            ? <Loader2 size={30} color={accentColor} style={{ animation: 'int-spin 1s linear infinite' }} />
            : isActive
              ? <ToggleRight size={40} color={accentColor} />
              : <ToggleLeft size={40} color="#9ca3af" />}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MenuSyncTab
// ─────────────────────────────────────────────────────────────────────────────

function MenuSyncTab({ restaurantId, provider, accentColor }: {
  restaurantId: string; provider: string; accentColor: string;
}) {
  const [catalog, setCatalog] = useState<CatalogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr]   = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true); setErr(null);
      try {
        const r = await fetch(`${API_URL}/integrations/catalog/${restaurantId}/${provider}`);
        const j = await r.json();
        if (j.ok) setCatalog(j.catalog ?? []);
        else setErr(j.error ?? 'Failed to load catalog.');
      } catch { setErr('Cannot reach backend — is the server running?'); }
      setLoading(false);
    })();
  }, [restaurantId, provider]);

  if (loading) return (
    <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-muted)' }}>
      <Loader2 size={24} style={{ animation: 'int-spin 1s linear infinite', marginBottom: '10px' }} />
      <p style={{ fontSize: '13px', fontWeight: 600 }}>Fetching live catalog…</p>
    </div>
  );

  if (err) return (
    <div style={{ padding: '16px', borderRadius: '12px', background: '#FFF0F0', border: '1px solid #FFD6D6', color: '#C0392B', fontSize: '13px', fontWeight: 600, display: 'flex', gap: '8px', alignItems: 'center' }}>
      <AlertTriangle size={15} /> {err}
    </div>
  );

  if (!catalog.length) return (
    <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-muted)' }}>
      <Package size={28} style={{ opacity: 0.4, marginBottom: '10px' }} />
      <p style={{ fontSize: '13px', fontWeight: 600 }}>No catalog items found.<br />Ensure your menu is published on the platform portal.</p>
    </div>
  );

  return (
    <div>
      <p style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600, marginBottom: '12px' }}>
        {catalog.length} items synced from {provider.charAt(0).toUpperCase() + provider.slice(1)} — read-only
      </p>
      <div style={{ overflowX: 'auto', borderRadius: '14px', border: '1px solid var(--border)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: 'var(--bg-main)' }}>
              {['Item', 'Category', 'Price', 'Status'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {catalog.map((row, i) => (
              <tr key={row.externalId} style={{ background: i % 2 === 0 ? '#fff' : 'var(--bg-main)', borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '11px 14px', fontWeight: 700, color: 'var(--text-main)' }}>{row.name}</td>
                <td style={{ padding: '11px 14px' }}>
                  <span style={{ background: accentColor + '18', color: accentColor, padding: '2px 8px', borderRadius: '6px', fontWeight: 600, fontSize: '11px' }}>
                    {row.category}
                  </span>
                </td>
                <td style={{ padding: '11px 14px', fontWeight: 700, color: 'var(--text-main)' }}>{row.price}</td>
                <td style={{ padding: '11px 14px' }}>
                  {row.available
                    ? <span style={{ color: '#16a34a', fontWeight: 700, fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}><CheckCircle2 size={13} /> Live</span>
                    : <span style={{ color: '#9ca3af', fontWeight: 700, fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}><X size={13} /> Off-menu</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// We need X for the table — import it locally
const X = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

// ─────────────────────────────────────────────────────────────────────────────
// CatalogMappingTab  — Phase 2 D2
// ─────────────────────────────────────────────────────────────────────────────
//
// LEFT  column: POS Menu Items (fetched from /api/integrations/menu-items/:restId)
// RIGHT column: Text input for Aggregator Item ID
//
// Mapping key   = Firestore document ID (stable across renames — D2 decision)
// Mapping value = aggregator item ID string (max 64 chars)
//
// Saved to Firestore integrations doc as:
//   { itemMappings: { "<firestore_doc_id>": "<aggregator_item_id>" } }
// ─────────────────────────────────────────────────────────────────────────────

function CatalogMappingTab({ restaurantId, provider, accentColor }: {
  restaurantId: string; provider: string; accentColor: string;
}) {
  const [posItems, setPosItems]   = useState<PosItem[]>([]);
  const [mappings, setMappings]   = useState<Record<string, string>>({});
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [dirty, setDirty]         = useState(false);
  const [saved, setSaved]         = useState(false);
  const [err, setErr]             = useState<string | null>(null);

  // Load POS items + existing mappings in parallel
  useEffect(() => {
    (async () => {
      setLoading(true); setErr(null);
      try {
        const [itemsRes, mappingRes] = await Promise.allSettled([
          fetch(`${API_URL}/integrations/menu-items/${restaurantId}`),
          fetch(`${API_URL}/integrations/mapping/${restaurantId}/${provider}`),
        ]);

        if (itemsRes.status === 'fulfilled' && itemsRes.value.ok) {
          const j = await itemsRes.value.json();
          setPosItems(j.items ?? []);
        } else {
          setErr('Could not load POS menu items.');
        }

        if (mappingRes.status === 'fulfilled' && mappingRes.value.ok) {
          const m = await mappingRes.value.json();
          setMappings(m.itemMappings ?? {});
        }
      } catch {
        setErr('Cannot reach backend.');
      }
      setLoading(false);
    })();
  }, [restaurantId, provider]);

  const handleMappingChange = (docId: string, value: string) => {
    setMappings(prev => ({ ...prev, [docId]: value.slice(0, 64) }));
    setDirty(true);
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(
        `${API_URL}/integrations/mapping/${restaurantId}/${provider}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemMappings: mappings }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Save failed.');
      setDirty(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e: any) {
      setErr(e.message ?? 'Failed to save mappings.');
    }
    setSaving(false);
  };

  if (loading) return (
    <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-muted)' }}>
      <Loader2 size={24} style={{ animation: 'int-spin 1s linear infinite', marginBottom: '10px' }} />
      <p style={{ fontSize: '13px', fontWeight: 600 }}>Loading POS catalog + saved mappings…</p>
    </div>
  );

  if (err) return (
    <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#FFF0F0', border: '1px solid #FFD6D6', color: '#C0392B', fontSize: '13px', fontWeight: 600, display: 'flex', gap: '8px', alignItems: 'center' }}>
      <AlertTriangle size={15} /> {err}
    </div>
  );

  if (!posItems.length) return (
    <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-muted)' }}>
      <Package size={28} style={{ opacity: 0.4, marginBottom: '10px' }} />
      <p style={{ fontSize: '13px', fontWeight: 600 }}>No POS menu items found.<br />Add items to your POS menu first.</p>
    </div>
  );

  const mappedCount = Object.values(mappings).filter(v => v.trim()).length;

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <p style={{ fontWeight: 800, fontSize: '13px', color: 'var(--text-main)', margin: 0 }}>
            {posItems.length} POS Items
          </p>
          <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0, fontWeight: 500 }}>
            {mappedCount} of {posItems.length} mapped to {provider.charAt(0).toUpperCase() + provider.slice(1)}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {saved && (
            <span style={{ fontSize: '12px', color: '#16a34a', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
              <CheckCheck size={13} /> Saved!
            </span>
          )}
          <button
            id="btn-save-mapping"
            onClick={handleSave}
            disabled={!dirty || saving}
            style={{
              padding: '8px 16px',
              background: !dirty ? 'var(--bg-main)' : saving ? accentColor + 'aa' : accentColor,
              color: !dirty ? 'var(--text-muted)' : '#fff',
              border: !dirty ? '1px solid var(--border)' : 'none',
              borderRadius: '10px', fontWeight: 800, fontSize: '12px',
              cursor: !dirty || saving ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', gap: '6px',
              transition: 'all 0.2s',
            }}
          >
            {saving
              ? <><Loader2 size={12} style={{ animation: 'int-spin 1s linear infinite' }} /> Saving…</>
              : <><Zap size={12} /> Save Mappings</>}
          </button>
        </div>
      </div>

      {/* Instruction */}
      <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#FFFBEB', border: '1px solid #FDE68A', marginBottom: '14px', fontSize: '12px', color: '#92400E', fontWeight: 500 }}>
        Paste the exact Item ID from your {provider.charAt(0).toUpperCase() + provider.slice(1)} Partner Portal into the right column. Leave blank to skip an item.
      </div>

      {/* Split table */}
      <div style={{ overflowX: 'auto', borderRadius: '14px', border: '1px solid var(--border)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: 'var(--bg-main)' }}>
              <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', borderBottom: '1px solid var(--border)', width: '50%' }}>
                POS Menu Item
              </th>
              <th style={{ padding: '10px 14px', textAlign: 'left', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', borderBottom: '1px solid var(--border)', width: '50%' }}>
                {provider.charAt(0).toUpperCase() + provider.slice(1)} Item ID
              </th>
            </tr>
          </thead>
          <tbody>
            {posItems.map((item, i) => {
              const mappedVal = mappings[item.id] ?? '';
              const isMapped  = mappedVal.trim().length > 0;
              return (
                <tr
                  key={item.id}
                  style={{ background: i % 2 === 0 ? '#fff' : 'var(--bg-main)', borderBottom: '1px solid var(--border)' }}
                >
                  {/* Left: POS item info */}
                  <td style={{ padding: '10px 14px', verticalAlign: 'middle' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {/* Mapped / unmapped dot */}
                      <span style={{
                        width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0,
                        background: isMapped ? '#22c55e' : '#d1d5db',
                      }} />
                      <div>
                        <p style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-main)', margin: 0 }}>
                          {item.name}
                        </p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                          {item.category && (
                            <span style={{
                              background: accentColor + '18', color: accentColor,
                              padding: '1px 7px', borderRadius: '5px',
                              fontWeight: 600, fontSize: '10px',
                            }}>
                              {item.category}
                            </span>
                          )}
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500 }}>
                            ₹{Number(item.price).toFixed(0)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Right: Aggregator ID input */}
                  <td style={{ padding: '8px 14px', verticalAlign: 'middle' }}>
                    <input
                      id={`mapping-input-${item.id}`}
                      type="text"
                      placeholder={`e.g. ${provider.toUpperCase().slice(0,3)}_ITEM_001`}
                      value={mappedVal}
                      onChange={e => handleMappingChange(item.id, e.target.value)}
                      style={{
                        width: '100%', padding: '8px 12px',
                        border: `1.5px solid ${isMapped ? accentColor + '66' : 'var(--border)'}`,
                        borderRadius: '9px',
                        background: isMapped ? accentColor + '08' : 'var(--bg-main)',
                        fontFamily: 'monospace', fontSize: '12px',
                        color: 'var(--text-main)', outline: 'none',
                        transition: 'border-color 0.2s, background 0.2s',
                        boxSizing: 'border-box',
                      }}
                      onFocus={e => { e.currentTarget.style.borderColor = accentColor; }}
                      onBlur={e => { e.currentTarget.style.borderColor = isMapped ? accentColor + '66' : 'var(--border)'; }}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer save */}
      {dirty && (
        <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: '10px 24px', background: saving ? accentColor + 'aa' : accentColor,
              border: 'none', borderRadius: '12px', color: '#fff',
              fontWeight: 800, fontSize: '13px',
              cursor: saving ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', gap: '6px', transition: 'all 0.2s',
            }}
          >
            {saving
              ? <><Loader2 size={13} style={{ animation: 'int-spin 1s linear infinite' }} /> Saving…</>
              : <><Zap size={13} /> Save {Object.values(mappings).filter(v => v.trim()).length} Mappings</>}
          </button>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Modal
// ─────────────────────────────────────────────────────────────────────────────

export default function IntegrationModal({
  restaurantId, provider, meta, existingRecord, onClose, onConnectionChange,
}: Props) {
  const isConnected = existingRecord?.status === 'connected';
  const [tab, setTab]       = useState<ActiveTab>('status');
  const [form, setForm]     = useState<ConnectForm>({ merchantId: '', clientId: '', clientSecret: '', apiKey: '' });
  const [formErr, setFormErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [copied, setCopied] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  const webhookUrl = buildWebhookUrl(restaurantId, provider);

  // Escape key dismiss
  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', fn);
    return () => document.removeEventListener('keydown', fn);
  }, [onClose]);

  const setField = (f: keyof ConnectForm) => (v: string) => {
    setFormErr(null);
    setForm(prev => ({ ...prev, [f]: v }));
  };

  const copyWebhook = async () => {
    try { await navigator.clipboard.writeText(webhookUrl); setCopied(true); setTimeout(() => setCopied(false), 2200); }
    catch { /* blocked */ }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateForm(form);
    if (err) { setFormErr(err); return; }
    setSubmitting(true); setFormErr(null);
    try {
      const res = await fetch(`${API_URL}/integrations/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId, provider, ...form }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) { setFormErr(json.error ?? 'Connection failed.'); return; }
      onConnectionChange({ provider, status: 'connected', merchantId: form.merchantId.trim(), lastSyncAt: new Date().toISOString(), menuItemCount: 0 });
      setSuccess(true);
    } catch { setFormErr('Network error — ensure the backend server is running.'); }
    setSubmitting(false);
  };

  const handleToggle = (newStatus: 'connected' | 'disconnected') => {
    onConnectionChange({ ...(existingRecord as IntegrationRecord), status: newStatus });
  };

  // ── Drawer styles ─────────────────────────────────────────────────────────

  const accent = meta.accentColor;

  const drawerStyle: React.CSSProperties = {
    position: 'fixed', top: 0, right: 0,
    width: 'min(520px,100vw)', height: '100vh',
    background: 'var(--bg-main,#f9f4f0)',
    boxShadow: '-8px 0 48px rgba(0,0,0,0.14)',
    zIndex: 1050, display: 'flex', flexDirection: 'column',
    animation: 'int-slideIn 0.32s cubic-bezier(0.16,1,0.3,1)',
    overflow: 'hidden',
  };

  const tabBtn = (active: boolean): React.CSSProperties => ({
    flex: 1, padding: '10px 8px',
    background: active ? accent : 'transparent',
    color: active ? '#fff' : 'var(--text-muted)',
    border: active ? 'none' : '1px solid var(--border)',
    borderRadius: '10px', fontWeight: 700, fontSize: '12px',
    cursor: 'pointer', transition: 'all 0.2s',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px',
  });

  const sectionCard: React.CSSProperties = {
    background: 'var(--bg-card,#fff)', borderRadius: '16px',
    padding: '20px 22px', border: '1px solid var(--border)', marginBottom: '16px',
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(5px)',
          zIndex: 1040, animation: 'int-fadeIn 0.2s ease',
        }}
      />

      {/* Drawer */}
      <div
        ref={drawerRef}
        role="dialog" aria-modal="true"
        aria-label={`${meta.displayName} Integration`}
        style={drawerStyle}
      >
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div style={{
          padding: '20px 26px', background: 'var(--bg-card,#fff)',
          borderBottom: '1px solid var(--border)', flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '44px', height: '44px', borderRadius: '14px',
              background: `linear-gradient(135deg,${accent}22,${accent}44)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px',
            }}>
              {meta.logoEmoji}
            </div>
            <div>
              <h2 style={{ fontWeight: 800, fontSize: '17px', color: 'var(--text-main)', margin: 0 }}>
                {isConnected ? `Manage ${meta.displayName}` : `Connect ${meta.displayName}`}
              </h2>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0, fontWeight: 500 }}>
                {isConnected ? 'BullMQ worker active — orders routing live' : 'Enter credentials to activate BullMQ pipeline'}
              </p>
            </div>
          </div>

          <button onClick={onClose} aria-label="Close"
            style={{ background: 'var(--bg-main)', border: '1px solid var(--border)', width: '36px', height: '36px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', transition: 'background 0.2s', flexShrink: 0 }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--border)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-main)')}
          >
            <X size={16} />
          </button>
        </div>

        {/* ── Body ───────────────────────────────────────────────────────── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '22px 26px', scrollbarWidth: 'none' }}>

          {/* ── CONNECTED MODE ───────────────────────────────────────────── */}
          {isConnected ? (
            <>
              {/* Connected badge */}
              <div style={{ ...sectionCard, display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
                <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: accent + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 }}>
                  {meta.logoEmoji}
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 800, fontSize: '15px', color: 'var(--text-main)', margin: 0 }}>{meta.displayName}</p>
                  <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0, fontFamily: 'monospace' }}>
                    MID: {existingRecord?.merchantId ?? '••••••'}
                  </p>
                </div>
                <span style={{ background: '#dcfce7', border: '1px solid #bbf7d0', color: '#16a34a', borderRadius: '20px', padding: '4px 12px', fontSize: '11px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <CheckCircle2 size={11} /> Active
                </span>
              </div>

              {/* Tabs */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '18px' }}>
                <button style={tabBtn(tab === 'status')} onClick={() => setTab('status')}>
                  <Activity size={13} /> Integration Status
                </button>
                <button style={tabBtn(tab === 'menu')} onClick={() => setTab('menu')}>
                  <Layers size={13} /> Menu Sync
                </button>
                <button style={tabBtn(tab === 'mapping')} onClick={() => setTab('mapping')}>
                  <Package size={13} /> Catalog Mapping
                </button>
              </div>

              {tab === 'status' && existingRecord && (
                <StatusTab
                  record={existingRecord} provider={provider}
                  accentColor={accent} restaurantId={restaurantId}
                  onToggle={handleToggle}
                />
              )}
              {tab === 'menu' && (
                <div style={sectionCard}>
                  <MenuSyncTab restaurantId={restaurantId} provider={provider} accentColor={accent} />
                </div>
              )}
              {tab === 'mapping' && (
                <div style={sectionCard}>
                  <CatalogMappingTab restaurantId={restaurantId} provider={provider} accentColor={accent} />
                </div>
              )}
            </>
          ) : (

          /* ── CONNECT FORM MODE ─────────────────────────────────────────── */
            <>
              {/* Security notice */}
              <div style={{
                display: 'flex', gap: '10px', alignItems: 'flex-start',
                padding: '14px 16px', borderRadius: '12px',
                background: '#FFFBEB', border: '1px solid #FDE68A', marginBottom: '20px',
              }}>
                <ShieldCheck size={15} color="#B45309" style={{ flexShrink: 0, marginTop: '1px' }} />
                <p style={{ fontSize: '12px', color: '#92400E', fontWeight: 600, margin: 0, lineHeight: 1.6 }}>
                  Credentials are encrypted at rest in Firestore. The Client Secret becomes the
                  HMAC-SHA256 signing key for webhook verification and is <strong>never returned</strong> to
                  the browser after submission.
                </p>
              </div>

              {success ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', background: '#DCFCE7', borderRadius: '16px', border: '1px solid #BBF7D0' }}>
                  <CheckCircle2 size={40} color="#16a34a" style={{ marginBottom: '12px' }} />
                  <h3 style={{ fontWeight: 800, color: '#15803d', margin: '0 0 6px' }}>{meta.displayName} Connected!</h3>
                  <p style={{ fontSize: '13px', color: '#166534', margin: 0 }}>
                    BullMQ worker is active. Orders will now flow into your kitchen queue.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleConnect} noValidate>
                  <div style={sectionCard}>
                    <SecureInput id={`${provider}-mid`}   label="Merchant ID"    placeholder="e.g. SWG_12345678"            value={form.merchantId}    onChange={setField('merchantId')}    accentColor={accent} />
                    <SecureInput id={`${provider}-cid`}   label="Client ID"      placeholder="Issued from partner portal"   value={form.clientId}      onChange={setField('clientId')}      accentColor={accent} />
                    <SecureInput id={`${provider}-cs`}    label="Client Secret"  placeholder="Min. 8 characters"            value={form.clientSecret}  onChange={setField('clientSecret')}  accentColor={accent} secret />
                    <SecureInput id={`${provider}-ak`}    label="API Key"        placeholder="From developer dashboard"     value={form.apiKey}        onChange={setField('apiKey')}        accentColor={accent} secret />

                    {/* Webhook URL */}
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '7px' }}>
                        Webhook URL — Paste into {meta.displayName} Partner Portal
                      </label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <input
                          readOnly value={webhookUrl}
                          style={{ flex: 1, padding: '10px 14px', border: '1px solid var(--border)', borderRadius: '10px', background: 'var(--bg-main)', fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-muted)', outline: 'none', overflow: 'hidden', textOverflow: 'ellipsis' }}
                        />
                        <button
                          type="button" onClick={copyWebhook}
                          style={{
                            padding: '10px 14px', flexShrink: 0,
                            background: copied ? '#dcfce7' : 'var(--bg-main)',
                            border: `1px solid ${copied ? '#bbf7d0' : 'var(--border)'}`,
                            borderRadius: '10px', cursor: 'pointer',
                            color: copied ? '#16a34a' : 'var(--text-muted)',
                            display: 'flex', alignItems: 'center', gap: '5px',
                            fontSize: '12px', fontWeight: 700, transition: 'all 0.2s',
                          }}
                        >
                          {copied ? <CheckCheck size={14} /> : <Copy size={14} />}
                          {copied ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                      <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px', fontWeight: 500 }}>
                        ⚡ Webhooks validated with HMAC-SHA256 and pushed to BullMQ within &lt;10ms.
                      </p>
                    </div>
                  </div>

                  {/* Error */}
                  {formErr && (
                    <div style={{ background: '#FFF0F0', border: '1px solid #FFD6D6', borderRadius: '10px', padding: '11px 14px', color: '#C0392B', fontSize: '13px', fontWeight: 600, display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '10px' }}>
                      <AlertTriangle size={14} /> {formErr}
                    </div>
                  )}

                  {/* Submit */}
                  <button
                    type="submit" disabled={submitting}
                    style={{
                      width: '100%', padding: '13px',
                      background: submitting ? accent + 'aa' : accent,
                      color: '#fff', border: 'none', borderRadius: '12px',
                      fontSize: '15px', fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={e => { if (!submitting) e.currentTarget.style.transform = 'translateY(-2px)'; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = 'none'; }}
                  >
                    {submitting
                      ? <><Loader2 size={16} style={{ animation: 'int-spin 1s linear infinite' }} /> Connecting…</>
                      : <><Zap size={16} fill="#fff" /> Activate {meta.displayName} Pipeline</>}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      <style>{`
        @keyframes int-fadeIn   { from{opacity:0}    to{opacity:1} }
        @keyframes int-slideIn  { from{transform:translateX(100%)} to{transform:translateX(0)} }
        @keyframes int-spin     { from{transform:rotate(0deg)}      to{transform:rotate(360deg)} }
      `}</style>
    </>
  );
}
