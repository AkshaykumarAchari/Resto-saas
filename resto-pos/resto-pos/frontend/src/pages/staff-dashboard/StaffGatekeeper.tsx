import React, { useState } from 'react';
import StaffApp from './StaffApp';
import './StaffGatekeeper.css';

import { login, logout } from '../../utils/apiFetch';
import { useSessionAuth } from '../../utils/sessionUI';
import { employeeLaunchContext, employeeLoginContext, matchesLaunch } from '../../utils/employeeSignIn';

export default function StaffGatekeeper() {
    const { session, checking: loading, error, setError } = useSessionAuth();
    const [formData, setFormData] = useState({ login: '', password: '', restaurantId: '' });
    const [useLegacyId, setUseLegacyId] = useState(false);
    const [pending, setPending] = useState(false);
    const principal = session?.principal;
    const launch = employeeLaunchContext();
    const matchedRestaurant = matchesLaunch(principal, launch);
    const allowed = matchedRestaurant && principal?.kind === 'staff' && principal.capabilities.some(c => ['order.create', 'payment.settle', 'service.request'].includes(c));
    const staffUser = allowed ? { ...principal.profile, restaurantAlias: principal.restaurantAlias, id: principal.staffId || principal.adminId, restaurantId: principal.restaurantId, capabilities: principal.capabilities, role: principal.role } : null;
    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault(); if (pending) return;
        const context = employeeLoginContext(employeeLaunchContext(), formData.restaurantId, useLegacyId);
        if (!context) { setError('Check the Restaurant ID or ask your owner for a new sign-in link.'); return; }
        setError(''); setPending(true);
        try { await login(formData.login, formData.password, context.value, context.type); }
        catch (e) { setError(e instanceof Error ? e.message : 'Unable to sign in.'); }
        finally { setPending(false); }
    };
    if (loading) return <div className="staff-login-wrapper" role="status">Checking session…</div>;

    // if (!staffUser) {
    //     return (
    //         <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#050505', fontFamily: 'system-ui, sans-serif' }}>
    //             <form onSubmit={handleLogin} style={{ background: '#161616', padding: '40px', borderRadius: '24px', width: '90%', maxWidth: '400px', border: '1px solid #2a2a2a', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}>
    //                 <div style={{ textAlign: 'center', marginBottom: '30px' }}>
    //                     <span style={{ fontSize: '40px' }}>🏃</span>
    //                     <h2 style={{ color: 'white', margin: '10px 0 5px 0', fontSize: '24px', fontWeight: 800 }}>Staff Login</h2>
    //                     <p style={{ color: '#888', margin: 0, fontSize: '14px' }}>Enter your exact credentials to access the floor plan.</p>
    //                 </div>

    //                 <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
    //                     <input required type="text" placeholder="Restaurant ID (e.g. RESTO-XXXX)" value={formData.restaurantId} onChange={e => setFormData({ ...formData, restaurantId: e.target.value })} style={inputStyle} />
    //                     <input required type="text" placeholder="Full Name" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} style={inputStyle} />
    //                     <input required type="tel" placeholder="Phone Number" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} style={inputStyle} />
    //                     <input required type="text" placeholder="Employee ID (e.g. EMP-123)" value={formData.employeeId} onChange={e => setFormData({ ...formData, employeeId: e.target.value })} style={inputStyle} />
    //                 </div>

    //                 {error && <p style={{ color: '#ff3b30', fontSize: '13px', textAlign: 'center', marginTop: '15px', marginBottom: 0 }}>{error}</p>}

    //                 <button type="submit" style={{ width: '100%', padding: '16px', background: '#ffb703', color: '#000', borderRadius: '12px', border: 'none', fontWeight: 800, fontSize: '15px', cursor: 'pointer', marginTop: '20px', transition: '0.2s' }}>
    //                     Secure Login
    //                 </button>
    //             </form>
    //         </div>
    //     );
    // }

    // ✅ Tenant verified — mount the full Staff App.
    if (loading) return <div className="staff-login-wrapper" />;

    if (!staffUser) {
        return (
            <div className="staff-login-wrapper">
                <main className="staff-login-main">
                    <div className="staff-login-card">
                        <div className="staff-login-icon-container">
                            <span className="material-symbols-outlined staff-login-icon" style={{ fontVariationSettings: "'FILL' 1" }}>sprint</span>
                        </div>
                        <h1 className="staff-login-title">Staff Login</h1>
                        <p className="staff-login-subtitle">Enter your credentials to access the floor plan.</p>

                        {launch.kind === 'invalid' ? <p role="alert" className="staff-login-error">This sign-in link is invalid. Ask your owner for a new link.</p> : <form onSubmit={handleLogin} className="staff-login-form">
                            {launch.kind === 'linked' ? <p>Restaurant ID {launch.context.value}</p> : (<>
                                <div className="staff-login-input-group">
                                    <label htmlFor="staff-restaurant">Restaurant ID</label>
                                    <input id="staff-restaurant" pattern="[A-Za-z0-9_\-]{1,128}" maxLength={128} required={useLegacyId} value={formData.restaurantId} onChange={e => setFormData({ ...formData, restaurantId: e.target.value })} className="staff-login-input" />
                                </div>
                                <label className="staff-login-legacy"><input type="checkbox" checked={useLegacyId} onChange={e => setUseLegacyId(e.target.checked)} /> Use a legacy Restaurant ID</label>
                            </>)}
                            <div className="staff-login-input-group">
                                <label htmlFor="staff-login">Login</label>
                                <input id="staff-login" required autoComplete="username" value={formData.login} onChange={e => setFormData({ ...formData, login: e.target.value })} className="staff-login-input" />
                            </div>
                            <div className="staff-login-input-group">
                                <label htmlFor="staff-password">Password</label>
                                <input id="staff-password" required type="password" autoComplete="current-password" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} className="staff-login-input" />
                            </div>
                            {principal && !matchedRestaurant && <p role="alert">Sign in with an employee account for this restaurant.</p>}
                            {principal && matchedRestaurant && !allowed && <p role="alert">Staff access is unavailable for this account. Contact your restaurant owner.</p>}
                            {error && <p role="alert" className="staff-login-error">{error}</p>}

                            <button type="submit" disabled={pending} className="staff-login-btn">
                                Secure Login
                            </button>
                            <p className="staff-login-subtitle">Ask your restaurant owner for your login or a password reset.</p>
                        </form>}

                        <div className="staff-login-trust-badge">
                            <span className="material-symbols-outlined staff-login-trust-badge-icon">lock</span>
                            <span className="staff-login-trust-badge-text">Server-verified access</span>
                        </div>
                    </div>
                </main>
            </div>
        );
    }

    return (
        <StaffApp key={principal?.userId}
            restaurantId={staffUser.restaurantId}
            restaurantName={staffUser.restaurantName || "My Restaurant"}
            onLogout={() => { void logout().catch(e => setError(e.message)); }}
            staffUser={staffUser} // 🚀 Passing the verified user down!
        />
    );
}

// const inputStyle = { width: '100%', padding: '14px', borderRadius: '10px', border: '1px solid #2a2a2a', background: '#1a1a1a', color: 'white', fontSize: '14px', boxSizing: 'border-box' as const, outline: 'none' };
const inputStyle = { width: '100%', padding: '11px 12px', borderRadius: '8px', border: '1px solid #CCCCCC', background: '#fff', color: '#1F2733', fontSize: '14px', boxSizing: 'border-box' as const, outline: 'none' };
