import { apiFetch as fetch } from '../../../../utils/apiFetch';
// =============================================================================
// IntegrationsDashboard.tsx  — v2.0  (BullMQ / Production)
// Additive module: no imports from or writes to any existing core file.
// Styling via scoped inline-styles that read CSS vars from admin.css.
// =============================================================================

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Zap, RefreshCw, CheckCircle2, XCircle, AlertTriangle,
  ExternalLink, Globe, TrendingUp, ShieldCheck,
  Activity, Clock, Package, Layers,
  PauseCircle, PlayCircle, RotateCcw, Skull, Timer,
  AlertCircle, CheckCheck,
} from 'lucide-react';
import IntegrationModal from './IntegrationModal';
import { API_URL } from '../../../../config';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type IntegrationStatus = 'connected' | 'disconnected' | 'action_required';

export interface IntegrationRecord {
  provider: 'swiggy' | 'zomato';
  status: IntegrationStatus;
  merchantId?: string;
  lastSyncAt?: string;
  latencyMs?: number;
  menuItemCount?: number;
  ordersProcessed?: number;
  uptimePct?: number;
}

// Phase 2 — D3: DLQ failed job shape
export interface FailedJob {
  jobId: string;
  provider: 'swiggy' | 'zomato' | 'unknown';
  restaurantId: string;
  orderNumber?: string | null;
  failedReason: string;
  attemptsMade: number;
  maxAttempts: number;
  receivedAt: string | null;
  failedAt: string | null;
}

export interface ProviderMeta {
  key: 'swiggy' | 'zomato';
  displayName: string;
  tagline: string;
  accentColor: string;
  accentDark: string;
  bgGradient: string;
  logoEmoji: string;
  docsUrl: string;
  queueName: string; // BullMQ queue name on backend
}

// ─────────────────────────────────────────────────────────────────────────────
// Static provider catalogue
// ─────────────────────────────────────────────────────────────────────────────

const PROVIDERS: ProviderMeta[] = [
  {
    key: 'swiggy',
    displayName: 'Swiggy',
    tagline: "India's largest food-delivery platform",
    accentColor: '#FC8019',
    accentDark: '#C85E00',
    bgGradient: 'linear-gradient(140deg,#FFF8F2 0%,#FFE8CF 100%)',
    logoEmoji: '🟠',
    docsUrl: 'https://partner.swiggy.com/docs',
    queueName: 'webhook-orders-swiggy',
  },
  {
    key: 'zomato',
    displayName: 'Zomato',
    tagline: 'Restaurant discovery & real-time delivery',
    accentColor: '#E23744',
    accentDark: '#B01C29',
    bgGradient: 'linear-gradient(140deg,#FFF2F3 0%,#FFD6D9 100%)',
    logoEmoji: '🔴',
    docsUrl: 'https://www.zomato.com/developer',
    queueName: 'webhook-orders-zomato',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function statusCfg(s: IntegrationStatus) {
  if (s === 'connected')
    return { label: 'Active', color: '#16a34a', bg: '#dcfce7', border: '#bbf7d0', dot: '#22c55e', Icon: CheckCircle2 };
  if (s === 'action_required')
    return { label: 'Setup Required', color: '#b45309', bg: '#fef3c7', border: '#fde68a', dot: '#f59e0b', Icon: AlertTriangle };
  return { label: 'Disconnected', color: '#6b7280', bg: '#f3f4f6', border: '#e5e7eb', dot: '#9ca3af', Icon: XCircle };
}

function relativeTime(iso?: string): string {
  if (!iso) return 'Never';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

interface Props { restaurantId: string; }

export default function IntegrationsDashboard({ restaurantId }: Props) {
  const [integrations, setIntegrations] = useState<Record<string, IntegrationRecord>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<'swiggy' | 'zomato' | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Phase 2 D1: Kitchen Panic Button state ──────────────────────────────
  const [isThrottled, setIsThrottled] = useState(false);
  const [throttledUntil, setThrottledUntil] = useState<string | null>(null);
  const [throttleRemaining, setThrottleRemaining] = useState(0); // seconds
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [pauseDuration, setPauseDuration] = useState<15 | 30 | 60>(30);
  const [pauseSubmitting, setPauseSubmitting] = useState(false);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Phase 2 D3: DLQ failed jobs state ───────────────────────────────────
  const [failedJobs, setFailedJobs] = useState<FailedJob[]>([]);
  const [retryingJob, setRetryingJob] = useState<string | null>(null);

  // ── Toast ────────────────────────────────────────────────────────────────
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);
  const toastRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToast(null), 3500);
  };

  // ── Fetch ────────────────────────────────────────────────────────────────

  const fetchIntegrations = useCallback(async (silent = false) => {
    if (!restaurantId) return;
    silent ? setRefreshing(true) : setLoading(true);
    try {
      // Parallelized fetch — all three calls land simultaneously
      const [intRes, throttleRes, failedRes] = await Promise.allSettled([
        fetch(`${API_URL}/integrations/${restaurantId}`),
        fetch(`${API_URL}/integrations/throttle/${restaurantId}`),
        fetch(`${API_URL}/integrations/failed-jobs?restId=${restaurantId}`),
      ]);

      // Integrations
      if (intRes.status === 'fulfilled' && intRes.value.ok) {
        const json = await intRes.value.json();
        const map: Record<string, IntegrationRecord> = {};
        (json.integrations ?? []).forEach((r: IntegrationRecord) => { map[r.provider] = r; });
        setIntegrations(map);
      }

      // Throttle state (restore banner on page refresh)
      if (throttleRes.status === 'fulfilled' && throttleRes.value.ok) {
        const tj = await throttleRes.value.json();
        if (tj.throttled && tj.ttlSeconds > 0) {
          setIsThrottled(true);
          setThrottledUntil(tj.throttledUntil);
          setThrottleRemaining(tj.ttlSeconds);
        } else {
          setIsThrottled(false);
          setThrottledUntil(null);
          setThrottleRemaining(0);
        }
      }

      // Failed jobs (DLQ)
      if (failedRes.status === 'fulfilled' && failedRes.value.ok) {
        const fj = await failedRes.value.json();
        setFailedJobs(fj.failedJobs ?? []);
      }
    } catch { /* keep UI alive if server offline */ }
    finally { setLoading(false); setRefreshing(false); }
  }, [restaurantId]);

  useEffect(() => {
    fetchIntegrations();
    pollRef.current = setInterval(() => fetchIntegrations(true), 30_000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [fetchIntegrations]);

  // Countdown timer: ticks every second while throttle is active
  useEffect(() => {
    if (isThrottled && throttleRemaining > 0) {
      countdownRef.current = setInterval(() => {
        setThrottleRemaining(prev => {
          if (prev <= 1) {
            clearInterval(countdownRef.current!);
            setIsThrottled(false);
            setThrottledUntil(null);
            showToast('Store is back online — orders will resume.');
            return 0;
          }
          return prev - 1;
        });
      }, 1_000);
    }
    return () => { if (countdownRef.current) clearInterval(countdownRef.current); };
  }, [isThrottled, throttleRemaining]);

  const handleChange = useCallback((updated: IntegrationRecord) => {
    setIntegrations(prev => ({ ...prev, [updated.provider]: updated }));
  }, []);

  // D1: Pause all online orders
  const handlePause = async () => {
    setPauseSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/integrations/throttle/${restaurantId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ durationMinutes: pauseDuration }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to pause.');
      setIsThrottled(true);
      setThrottledUntil(json.throttledUntil);
      setThrottleRemaining(pauseDuration * 60);
      setShowPauseModal(false);
      showToast(`All channels paused for ${pauseDuration} minutes.`, 'ok');
    } catch (e: any) {
      showToast(e.message ?? 'Failed to pause.', 'err');
    }
    setPauseSubmitting(false);
  };

  // D1: Resume orders early
  const handleResume = async () => {
    try {
      await fetch(`${API_URL}/integrations/throttle/${restaurantId}`, { method: 'DELETE' });
      setIsThrottled(false);
      setThrottledUntil(null);
      setThrottleRemaining(0);
      if (countdownRef.current) clearInterval(countdownRef.current);
      showToast('Orders resumed — all channels online.', 'ok');
    } catch {
      showToast('Failed to resume. Try again.', 'err');
    }
  };

  // D3: Retry a failed BullMQ job
  const handleRetry = async (jobId: string) => {
    setRetryingJob(jobId);
    try {
      const res = await fetch(`${API_URL}/integrations/retry-job/${jobId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Retry failed.');
      // Optimistically remove from DLQ list
      setFailedJobs(prev => prev.filter(j => j.jobId !== jobId));
      showToast('Job re-queued successfully.', 'ok');
    } catch (e: any) {
      showToast(e.message ?? 'Retry failed.', 'err');
    }
    setRetryingJob(null);
  };

  // ── Derived stats ─────────────────────────────────────────────────────────

  const connectedCount = PROVIDERS.filter(p => integrations[p.key]?.status === 'connected').length;
  const totalItems = Object.values(integrations).reduce((s, r) => s + (r.menuItemCount ?? 0), 0);
  const totalOrders = Object.values(integrations).reduce((s, r) => s + (r.ordersProcessed ?? 0), 0);
  const avgLatency = (() => {
    const lats = Object.values(integrations).map(r => r.latencyMs).filter(Boolean) as number[];
    return lats.length ? Math.round(lats.reduce((a, b) => a + b, 0) / lats.length) : null;
  })();

  // ── Styles ────────────────────────────────────────────────────────────────

  const css = {
    page: { fontFamily: 'var(--font-sans,Manrope,sans-serif)', paddingBottom: '32px' } as React.CSSProperties,

    heroBanner: {
      background: 'linear-gradient(135deg,#1a1a1a 0%,#2d1a0e 50%,#1a1a1a 100%)',
      borderRadius: '20px',
      padding: '28px 32px',
      marginBottom: '24px',
      position: 'relative' as const,
      overflow: 'hidden',
      boxShadow: '0 8px 32px rgba(255,109,34,0.15)',
    } as React.CSSProperties,

    heroOrb1: {
      position: 'absolute' as const, top: '-40px', right: '-40px',
      width: '180px', height: '180px', borderRadius: '50%',
      background: 'radial-gradient(circle,rgba(255,109,34,0.35) 0%,transparent 70%)',
      pointerEvents: 'none' as const,
    } as React.CSSProperties,

    heroOrb2: {
      position: 'absolute' as const, bottom: '-60px', left: '30%',
      width: '240px', height: '240px', borderRadius: '50%',
      background: 'radial-gradient(circle,rgba(255,109,34,0.12) 0%,transparent 70%)',
      pointerEvents: 'none' as const,
    } as React.CSSProperties,

    heroTitle: {
      fontSize: '22px', fontWeight: 800, color: '#fff', margin: '0 0 4px',
      display: 'flex', alignItems: 'center', gap: '10px',
    } as React.CSSProperties,

    heroSub: {
      fontSize: '13px', color: 'rgba(255,255,255,0.55)', fontWeight: 500, margin: 0,
    } as React.CSSProperties,

    statChip: {
      display: 'flex', flexDirection: 'column' as const, alignItems: 'center',
      background: 'rgba(255,255,255,0.07)', borderRadius: '14px',
      padding: '14px 22px', border: '1px solid rgba(255,255,255,0.1)',
      minWidth: '100px',
    } as React.CSSProperties,

    statChipVal: { fontSize: '22px', fontWeight: 800, color: '#fff', lineHeight: 1 } as React.CSSProperties,
    statChipLbl: { fontSize: '10px', fontWeight: 700, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase' as const, letterSpacing: '0.6px', marginTop: '4px' } as React.CSSProperties,

    grid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill,minmax(340px,1fr))',
      gap: '20px', marginBottom: '24px',
    } as React.CSSProperties,

    securityStrip: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))',
      gap: '14px',
    } as React.CSSProperties,

    secCard: {
      background: 'var(--bg-card,#fff)',
      borderRadius: '16px', padding: '16px 20px',
      border: '1px solid var(--border,#F3F4F6)',
      boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
    } as React.CSSProperties,
  };

  // ── Helpers ───────────────────────────────────────────────────────────────

  const fmtCountdown = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div style={css.page}>

      {/* ── Toast ─────────────────────────────────────────────────────────── */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: '28px', right: '28px', zIndex: 2000,
          background: toast.type === 'ok' ? '#15803d' : '#b91c1c',
          color: '#fff', borderRadius: '14px', padding: '13px 20px',
          display: 'flex', alignItems: 'center', gap: '10px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
          fontWeight: 700, fontSize: '13px',
          animation: 'int-fadeIn 0.25s ease',
          maxWidth: '360px',
        }}>
          {toast.type === 'ok' ? <CheckCheck size={16} /> : <AlertCircle size={16} />}
          {toast.msg}
        </div>
      )}

      {/* ── Store Status Banner (D1) ──────────────────────────────────────── */}
      <div style={{
        borderRadius: '16px',
        padding: '14px 20px',
        marginBottom: '16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap',
        background: isThrottled
          ? 'linear-gradient(135deg,#7f1d1d 0%,#991b1b 50%,#7f1d1d 100%)'
          : 'linear-gradient(135deg,#052e16 0%,#14532d 50%,#052e16 100%)',
        boxShadow: isThrottled ? '0 4px 24px rgba(239,68,68,0.30)' : '0 4px 24px rgba(34,197,94,0.20)',
        transition: 'background 0.6s ease, box-shadow 0.6s ease',
      }}>
        {/* Left: Status indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '10px', flexShrink: 0,
            background: isThrottled ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {isThrottled
              ? <PauseCircle size={20} color="#fca5a5" />
              : <PlayCircle size={20} color="#86efac" />}
          </div>
          <div>
            <p style={{ fontWeight: 800, fontSize: '13px', color: '#fff', margin: 0 }}>
              {isThrottled ? '⛔ All Online Orders Paused' : '✅ All Channels Online'}
            </p>
            <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', margin: 0, fontWeight: 500 }}>
              {isThrottled && throttleRemaining > 0
                ? `Resumes in ${fmtCountdown(throttleRemaining)} — webhooks returning 503`
                : 'BullMQ ingestion pipeline accepting orders normally'}
            </p>
          </div>
        </div>

        {/* Right: Action button */}
        <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
          {isThrottled ? (
            <button
              id="btn-resume-store"
              onClick={handleResume}
              style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '9px 18px',
                background: '#22c55e', border: 'none',
                borderRadius: '10px', color: '#fff', fontSize: '12px', fontWeight: 800,
                cursor: 'pointer', transition: 'transform 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.transform = 'translateY(-2px)')}
              onMouseLeave={e => (e.currentTarget.style.transform = 'none')}
            >
              <PlayCircle size={14} /> Resume Orders
            </button>
          ) : (
            <button
              id="btn-pause-store"
              onClick={() => setShowPauseModal(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '9px 18px',
                background: 'rgba(239,68,68,0.85)', border: '1px solid rgba(239,68,68,0.5)',
                borderRadius: '10px', color: '#fff', fontSize: '12px', fontWeight: 800,
                cursor: 'pointer', transition: 'all 0.15s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = '#dc2626'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.85)'; }}
            >
              <PauseCircle size={14} /> Pause All Online Orders
            </button>
          )}
        </div>
      </div>

      {/* ── Pause Modal (D1) ──────────────────────────────────────────────── */}
      {showPauseModal && (
        <>
          <div
            onClick={() => !pauseSubmitting && setShowPauseModal(false)}
            style={{
              position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
              backdropFilter: 'blur(4px)', zIndex: 1100,
              animation: 'int-fadeIn 0.2s ease',
            }}
          />
          <div style={{
            position: 'fixed', top: '50%', left: '50%',
            transform: 'translate(-50%,-50%)',
            width: 'min(400px, 92vw)',
            background: '#1a1a1a',
            borderRadius: '20px', padding: '28px',
            zIndex: 1101,
            border: '1px solid rgba(255,255,255,0.1)',
            boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
            animation: 'int-scaleIn 0.25s cubic-bezier(0.16,1,0.3,1)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '14px', background: 'rgba(239,68,68,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Timer size={22} color="#f87171" />
              </div>
              <div>
                <h3 style={{ fontWeight: 800, fontSize: '16px', color: '#fff', margin: 0 }}>Pause Online Orders</h3>
                <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', margin: 0 }}>Webhooks will return 503 for the selected duration</p>
              </div>
            </div>

            <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'rgba(255,255,255,0.4)', marginBottom: '10px' }}>Select Duration</p>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '24px' }}>
              {([15, 30, 60] as const).map(d => (
                <button
                  key={d}
                  id={`btn-pause-${d}m`}
                  onClick={() => setPauseDuration(d)}
                  style={{
                    flex: 1, padding: '12px 8px',
                    background: pauseDuration === d ? '#ef4444' : 'rgba(255,255,255,0.07)',
                    border: `1.5px solid ${pauseDuration === d ? '#ef4444' : 'rgba(255,255,255,0.12)'}`,
                    borderRadius: '12px', color: '#fff',
                    fontWeight: 800, fontSize: '13px', cursor: 'pointer',
                    transition: 'all 0.18s',
                  }}
                >
                  {d}m
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={() => setShowPauseModal(false)}
                disabled={pauseSubmitting}
                style={{
                  flex: 1, padding: '12px', background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px',
                  color: 'rgba(255,255,255,0.7)', fontWeight: 700, fontSize: '13px', cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                id="btn-confirm-pause"
                onClick={handlePause}
                disabled={pauseSubmitting}
                style={{
                  flex: 2, padding: '12px',
                  background: pauseSubmitting ? 'rgba(239,68,68,0.5)' : '#ef4444',
                  border: 'none', borderRadius: '12px',
                  color: '#fff', fontWeight: 800, fontSize: '13px',
                  cursor: pauseSubmitting ? 'not-allowed' : 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                  transition: 'all 0.2s',
                }}
              >
                {pauseSubmitting
                  ? <><RefreshCw size={14} style={{ animation: 'int-spin 1s linear infinite' }} /> Pausing…</>
                  : <><PauseCircle size={14} /> Confirm Pause ({pauseDuration}m)</>}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Hero Banner ─────────────────────────────────────────────────── */}
      <div style={css.heroBanner}>
        <div style={css.heroOrb1} />
        <div style={css.heroOrb2} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '20px', position: 'relative' }}>
          <div>
            <h2 style={css.heroTitle}>
              <Zap size={22} color="#ff6d22" fill="#ff6d22" />
              Channel Operations Centre
            </h2>
            <p style={css.heroSub}>
              BullMQ-powered queue • HMAC-SHA256 verified • Real-time Socket.IO broadcast
            </p>
          </div>

          <button
            onClick={() => fetchIntegrations(true)}
            disabled={refreshing}
            style={{
              display: 'flex', alignItems: 'center', gap: '7px',
              padding: '10px 20px',
              background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '12px', color: '#fff', fontSize: '13px', fontWeight: 700,
              cursor: refreshing ? 'not-allowed' : 'pointer', transition: 'all 0.2s',
              backdropFilter: 'blur(4px)',
            }}
            onMouseEnter={e => { if (!refreshing) e.currentTarget.style.background = 'rgba(255,255,255,0.18)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
          >
            <RefreshCw size={14} style={{ animation: refreshing ? 'int-spin 1s linear infinite' : 'none' }} />
            {refreshing ? 'Syncing…' : 'Refresh Status'}
          </button>
        </div>

        {/* Stats row inside hero */}
        <div style={{ display: 'flex', gap: '12px', marginTop: '24px', flexWrap: 'wrap', position: 'relative' }}>
          {[
            { val: `${connectedCount} / ${PROVIDERS.length}`, lbl: 'Active Channels', Icon: Activity },
            { val: String(totalItems), lbl: 'Synced Items', Icon: Package },
            { val: String(totalOrders), lbl: 'Orders Queued', Icon: Layers },
            { val: avgLatency !== null ? `${avgLatency}ms` : '—', lbl: 'Avg Latency', Icon: TrendingUp },
          ].map(({ val, lbl, Icon: Ic }) => (
            <div key={lbl} style={css.statChip}>
              <p style={css.statChipVal}>{val}</p>
              <p style={css.statChipLbl}>{lbl}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Provider Cards Grid ──────────────────────────────────────────── */}
      {loading ? (
        <LoadingSkeleton />
      ) : (
        <div style={css.grid}>
          {PROVIDERS.map(p => (
            <ProviderCard
              key={p.key}
              meta={p}
              record={integrations[p.key] ?? null}
              onClick={() => setSelected(p.key)}
            />
          ))}
        </div>
      )}

      {/* ── Security & Queue Footer Strip ────────────────────────────────── */}
      {!loading && (
        <div style={css.securityStrip}>
          {[
            { Icon: ShieldCheck, color: '#16a34a', label: 'HMAC-SHA256', sub: 'Signature verified on every payload' },
            { Icon: Layers, color: '#2563eb', label: 'BullMQ Queue', sub: 'Redis-backed job persistence + retries' },
            { Icon: Zap, color: '#ff6d22', label: '< 10ms ACK', sub: 'Webhook responds before Firestore write' },
            { Icon: Activity, color: '#7c3aed', label: 'Socket.IO Push', sub: 'KDS & POS notified in real time' },
          ].map(({ Icon, color, label, sub }) => (
            <div key={label} style={css.secCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                <div style={{
                  width: '32px', height: '32px', borderRadius: '10px',
                  background: color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon size={16} color={color} />
                </div>
                <p style={{ fontWeight: 800, fontSize: '13px', color: 'var(--text-main)', margin: 0 }}>{label}</p>
              </div>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500, margin: 0, lineHeight: 1.5 }}>{sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Failed Transactions (D3 DLQ Dashboard) ──────────────────────── */}
      {!loading && failedJobs.length > 0 && (
        <div style={{ marginTop: '24px' }}>
          {/* Warning banner */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '14px',
            padding: '14px 20px', borderRadius: '16px 16px 0 0',
            background: 'linear-gradient(135deg,#7f1d1d,#991b1b)',
            border: '1px solid rgba(239,68,68,0.4)',
            borderBottom: 'none',
          }}>
            <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'rgba(239,68,68,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Skull size={18} color="#fca5a5" />
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontWeight: 800, fontSize: '14px', color: '#fff', margin: 0 }}>
                {failedJobs.length} Failed Transaction{failedJobs.length !== 1 ? 's' : ''} Require Attention
              </p>
              <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', margin: 0, fontWeight: 500 }}>
                These orders exhausted all 3 BullMQ retry attempts and are in the Dead Letter Queue
              </p>
            </div>
            <button
              id="btn-refresh-dlq"
              onClick={() => fetchIntegrations(true)}
              style={{
                padding: '7px 13px', background: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.2)', borderRadius: '9px',
                color: '#fff', fontWeight: 700, fontSize: '11px', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: '5px',
              }}
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>

          {/* DLQ table */}
          <div style={{ overflowX: 'auto', background: 'var(--bg-card,#fff)', borderRadius: '0 0 16px 16px', border: '1px solid rgba(239,68,68,0.25)', borderTop: 'none' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: 'var(--bg-main,#f9f4f0)' }}>
                  {['Time', 'Aggregator', 'Order #', 'Error', 'Attempts', 'Action'].map(h => (
                    <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {failedJobs.map((job, i) => (
                  <tr
                    key={job.jobId}
                    style={{ background: i % 2 === 0 ? '#fff' : 'var(--bg-main,#f9f4f0)', borderBottom: '1px solid var(--border)' }}
                  >
                    <td style={{ padding: '11px 14px', color: 'var(--text-muted)', fontSize: '12px', fontWeight: 500, whiteSpace: 'nowrap' }}>
                      {job.failedAt ? relativeTime(job.failedAt) : '—'}
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <span style={{
                        background: job.provider === 'swiggy' ? '#FFF1E6' : '#FFF0F2',
                        color: job.provider === 'swiggy' ? '#C85E00' : '#B01C29',
                        padding: '3px 9px', borderRadius: '6px',
                        fontWeight: 700, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.4px',
                      }}>
                        {job.provider}
                      </span>
                    </td>
                    <td style={{ padding: '11px 14px', fontWeight: 700, color: 'var(--text-main)', fontFamily: 'monospace', fontSize: '12px' }}>
                      {job.orderNumber ?? <span style={{ color: 'var(--text-muted)', fontFamily: 'inherit', fontWeight: 500 }}>—</span>}
                    </td>
                    <td style={{ padding: '11px 14px', color: '#b91c1c', fontSize: '12px', fontWeight: 500, maxWidth: '220px' }}>
                      <span title={job.failedReason} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {job.failedReason}
                      </span>
                    </td>
                    <td style={{ padding: '11px 14px', textAlign: 'center' }}>
                      <span style={{ fontWeight: 700, color: job.attemptsMade >= job.maxAttempts ? '#ef4444' : 'var(--text-muted)', fontSize: '12px' }}>
                        {job.attemptsMade} / {job.maxAttempts}
                      </span>
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <button
                        id={`btn-retry-${job.jobId}`}
                        onClick={() => handleRetry(job.jobId)}
                        disabled={retryingJob === job.jobId}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '5px',
                          padding: '7px 13px',
                          background: retryingJob === job.jobId ? 'rgba(37,99,235,0.5)' : '#2563eb',
                          border: 'none', borderRadius: '8px',
                          color: '#fff', fontWeight: 700, fontSize: '11px',
                          cursor: retryingJob === job.jobId ? 'not-allowed' : 'pointer',
                          transition: 'all 0.18s', whiteSpace: 'nowrap',
                        }}
                        onMouseEnter={e => { if (retryingJob !== job.jobId) e.currentTarget.style.transform = 'translateY(-1px)'; }}
                        onMouseLeave={e => { e.currentTarget.style.transform = 'none'; }}
                      >
                        <RotateCcw size={12} style={{ animation: retryingJob === job.jobId ? 'int-spin 1s linear infinite' : 'none' }} />
                        {retryingJob === job.jobId ? 'Retrying…' : '↺ Retry Sync'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Modal ──────────────────────────────────────────────────────────── */}
      {selected && (
        <IntegrationModal
          restaurantId={restaurantId}
          provider={selected}
          meta={PROVIDERS.find(p => p.key === selected)!}
          existingRecord={integrations[selected] ?? null}
          onClose={() => setSelected(null)}
          onConnectionChange={handleChange}
        />
      )}

      <style>{`
        @keyframes int-spin    { from { transform:rotate(0deg) } to { transform:rotate(360deg) } }
        @keyframes int-pulse   { 0%,100% { opacity:1; transform:scale(1) } 50% { opacity:0.5; transform:scale(0.85) } }
        @keyframes int-fadeIn  { from { opacity:0 } to { opacity:1 } }
        @keyframes int-scaleIn { from { opacity:0; transform:translate(-50%,-50%) scale(0.92) } to { opacity:1; transform:translate(-50%,-50%) scale(1) } }
      `}</style>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ProviderCard
// ─────────────────────────────────────────────────────────────────────────────

function ProviderCard({ meta, record, onClick }: {
  meta: ProviderMeta;
  record: IntegrationRecord | null;
  onClick: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const status: IntegrationStatus = record?.status ?? 'disconnected';
  const { label, color, bg, border, dot, Icon } = statusCfg(status);
  const isActive = status === 'connected';

  return (
    <div
      role="button" tabIndex={0}
      onClick={onClick}
      onKeyDown={e => e.key === 'Enter' && onClick()}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={`Configure ${meta.displayName}`}
      style={{
        background: hovered ? meta.bgGradient : 'var(--bg-card,#fff)',
        borderRadius: '22px',
        border: `1.5px solid ${hovered ? meta.accentColor + '55' : 'var(--border,#F3F4F6)'}`,
        padding: '26px 24px 22px',
        cursor: 'pointer',
        transition: 'all 0.28s cubic-bezier(0.16,1,0.3,1)',
        transform: hovered ? 'translateY(-5px)' : 'none',
        boxShadow: hovered ? `0 16px 40px ${meta.accentColor}25` : '0 2px 12px rgba(0,0,0,0.04)',
        position: 'relative', overflow: 'hidden',
      }}
    >
      {/* Decorative orb */}
      <div style={{
        position: 'absolute', top: '-30px', right: '-30px',
        width: '120px', height: '120px', borderRadius: '50%',
        background: `radial-gradient(circle,${meta.accentColor}22 0%,transparent 70%)`,
        transition: 'transform 0.4s ease',
        transform: hovered ? 'scale(1.5)' : 'scale(1)',
        pointerEvents: 'none',
      }} />

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '18px' }}>
        {/* Logo */}
        <div style={{
          width: '58px', height: '58px', borderRadius: '18px',
          background: `linear-gradient(135deg,${meta.accentColor}22,${meta.accentColor}44)`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '30px', boxShadow: `0 6px 16px ${meta.accentColor}33`,
          flexShrink: 0,
        }}>
          {meta.logoEmoji}
        </div>

        {/* Status pill with animated dot */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: '6px',
          background: bg, border: `1px solid ${border}`,
          borderRadius: '20px', padding: '5px 12px',
          fontSize: '11px', fontWeight: 700, color, flexShrink: 0,
        }}>
          <span style={{
            width: '7px', height: '7px', borderRadius: '50%', background: dot,
            display: 'inline-block',
            animation: isActive ? 'int-pulse 2s ease-in-out infinite' : 'none',
          }} />
          <Icon size={12} />
          {label}
        </div>
      </div>

      {/* Name + tagline */}
      <h3 style={{ fontSize: '19px', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 4px' }}>
        {meta.displayName}
      </h3>
      <p style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 500, margin: '0 0 18px' }}>
        {meta.tagline}
      </p>

      {/* Metrics row — only when connected */}
      {isActive && record && (
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(3,1fr)',
          gap: '1px', background: 'var(--border)',
          borderRadius: '14px', overflow: 'hidden',
          border: '1px solid var(--border)', marginBottom: '20px',
        }}>
          {[
            { val: String(record.menuItemCount ?? '—'), lbl: 'Items' },
            { val: record.latencyMs ? `${record.latencyMs}ms` : '—', lbl: 'Latency' },
            { val: relativeTime(record.lastSyncAt), lbl: 'Synced' },
          ].map(({ val, lbl }) => (
            <div key={lbl} style={{ background: 'rgba(255,255,255,0.75)', padding: '10px 8px', textAlign: 'center' }}>
              <p style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>{val}</p>
              <p style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', margin: '2px 0 0' }}>{lbl}</p>
            </div>
          ))}
        </div>
      )}

      {/* Queue badge — visible when connected */}
      {isActive && (
        <div style={{
          fontSize: '10px', fontWeight: 700, color: meta.accentDark,
          background: meta.accentColor + '14', borderRadius: '6px',
          padding: '4px 8px', display: 'inline-flex', alignItems: 'center', gap: '4px',
          marginBottom: '18px',
        }}>
          <Layers size={10} /> {meta.queueName}
        </div>
      )}

      {/* Footer row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button style={{
          background: isActive ? 'var(--bg-main,#f9f4f0)' : meta.accentColor,
          color: isActive ? 'var(--text-main)' : '#fff',
          border: isActive ? '1px solid var(--border)' : 'none',
          borderRadius: '10px', padding: '9px 18px',
          fontSize: '12px', fontWeight: 700,
          cursor: 'pointer', pointerEvents: 'none',
        }}>
          {isActive ? 'Manage ↗' : 'Connect Now'}
        </button>

        <a
          href={meta.docsUrl} target="_blank" rel="noopener noreferrer"
          onClick={e => e.stopPropagation()}
          style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textDecoration: 'none' }}
          onMouseEnter={e => (e.currentTarget.style.color = meta.accentColor)}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
        >
          <Globe size={11} /> Docs <ExternalLink size={10} />
        </a>
      </div>

      {/* Latency colour bar at bottom */}
      {isActive && record?.latencyMs && (
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0, height: '3px',
          background: record.latencyMs < 150 ? '#22c55e'
            : record.latencyMs < 350 ? '#f59e0b'
              : '#ef4444',
          borderRadius: '0 0 22px 22px',
        }} />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Loading skeleton
// ─────────────────────────────────────────────────────────────────────────────

function LoadingSkeleton() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(340px,1fr))', gap: '20px', marginBottom: '24px' }}>
      {[1, 2].map(i => (
        <div key={i} style={{
          height: '280px', borderRadius: '22px',
          background: 'linear-gradient(90deg,#f0f0f0 25%,#e8e8e8 50%,#f0f0f0 75%)',
          backgroundSize: '400% 100%',
          animation: 'int-shimmer 1.5s infinite',
        }} />
      ))}
      <style>{`@keyframes int-shimmer { 0%{background-position:100% 0} 100%{background-position:-100% 0} }`}</style>
    </div>
  );
}
