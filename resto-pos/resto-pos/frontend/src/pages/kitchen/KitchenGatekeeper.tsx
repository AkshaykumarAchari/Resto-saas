import React, { useState } from 'react';
import KitchenApp from './KitchenApp';
import { login, logout } from '../../utils/apiFetch';
import { useSessionAuth } from '../../utils/sessionUI';
import { employeeLaunchContext, employeeLoginContext, matchesLaunch } from '../../utils/employeeSignIn';
import './Kitchengatekeeper.css';

// ─── Tiny inline spinner used inside the submit button ──────────────────────
function Spinner() {
  return <span className="kgk-spinner" />;
}

// ─── Gatekeeper (orchestrator) ───────────────────────────────────────────────
export default function KitchenGatekeeper() {
  const { session: current, checking, error, setError } = useSessionAuth(true);
  const [formData, setFormData] = useState({ login: '', password: '', restaurantId: '' });
  const [useLegacyId, setUseLegacyId] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const principal = current?.principal;
  const launch = employeeLaunchContext();
  const matchedRestaurant = matchesLaunch(principal, launch);
  const session = matchedRestaurant && principal?.kind === 'staff' && principal.capabilities.includes('kitchen.update') ? {
    restaurantId: principal.restaurantId, restaurantName: principal.profile.restaurantName || 'My Restaurant',
    staffName: principal.profile.name || '', employeeId: principal.profile.employeeId || '', phone: principal.profile.phone || '', role: principal.role,
  } : null;
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault(); if (isLoading) return;
    const context = employeeLoginContext(employeeLaunchContext(), formData.restaurantId, useLegacyId);
    if (!context) { setError('Check the Restaurant ID or ask your owner for a new sign-in link.'); return; }
    setError(''); setIsLoading(true);
    try { await login(formData.login, formData.password, context.value, context.type); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to sign in.'); }
    finally { setIsLoading(false); }
  };
  const handleLogout = () => { void logout().catch(e => setError(e.message)); };
  if (checking) {
    return <div className="kgk-wrapper" role="status">Checking session…</div>;
  }

  if (!session) {
    return (
      <div className="kgk-wrapper">
        <div className="kgk-orb kgk-orb--1" />
        <div className="kgk-orb kgk-orb--2" />

        <main className="kgk-main">
          <div className="kgk-card">

            <div className="kgk-icon-container">
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
              </svg>
            </div>

            <h1 className="kgk-title">Kitchen Staff Login</h1>
            <p className="kgk-subtitle">
              Enter your credentials to access the Kitchen dashboard.
            </p>

            {launch.kind === 'invalid' ? <p role="alert" className="kgk-error">This sign-in link is invalid. Ask your owner for a new link.</p> : <form onSubmit={handleLogin} className="kgk-form">
              {launch.kind === 'linked' ? <p>Restaurant ID {launch.context.value}</p> : (
                <div className="kgk-input-group">
                  <label htmlFor="kitchen-restaurant">Restaurant ID</label>
                  <input id="kitchen-restaurant" placeholder="Restaurant ID" pattern="[A-Za-z0-9_\-]{1,128}" maxLength={128} required={useLegacyId} value={formData.restaurantId} onChange={e => setFormData({ ...formData, restaurantId: e.target.value })} className="kgk-input" />
                  <label><input type="checkbox" checked={useLegacyId} onChange={e => setUseLegacyId(e.target.checked)} /> Use a legacy Restaurant ID</label>
                </div>
              )}
              <div className="kgk-input-group">
                <input aria-label="Login" required placeholder="Login" autoComplete="username" value={formData.login} onChange={e => setFormData({ ...formData, login: e.target.value })} className="kgk-input" />
              </div>
              <div className="kgk-input-group">
                <input aria-label="Password" required type="password" placeholder="Password" autoComplete="current-password" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} className="kgk-input" />
              </div>
              {principal && !matchedRestaurant && <p role="alert">Sign in with an employee account for this restaurant.</p>}
              {principal && matchedRestaurant && !session && <p role="alert">Kitchen access is unavailable for this account. Contact your restaurant owner.</p>}
              {error && <p role="alert" className="kgk-error">{error}</p>}

              <button type="submit" disabled={isLoading} className="kgk-btn">
                {isLoading ? (
                  <>
                    <Spinner />
                    Verifying…
                  </>
                ) : (
                  'Connect Kitchen Display'
                )}
              </button>
              <p className="kgk-subtitle">Ask your restaurant owner for your login or a password reset.</p>
            </form>}



          </div>
        </main>
      </div>
    );
  }

  return (
    <KitchenApp key={principal?.userId}
      restaurantId={session.restaurantId}
      restaurantName={session.restaurantName}
      staffUser={{
        name: session.staffName,
        employeeAlias: principal?.profile.employeeAlias, restaurantAlias: principal?.restaurantAlias,
        employeeId: session.employeeId,
        phone: session.phone,
        role: session.role,
      }}
      onLogout={handleLogout}
    />
  );
}
