import { useEffect, useState } from 'react';
import { apiFetch, logout, refreshSession } from '../../utils/apiFetch';

const panel = { maxWidth: 680, margin: '40px auto', padding: 24, background: '#fff', color: '#182e29', border: '1px solid #d9e3df', borderRadius: 16 };
const fieldStyle = { display: 'grid', gap: 6, marginBottom: 16 };
export function OwnerActivation({ token }: { token: string }) {
  const [password, setPassword] = useState(''), [confirm, setConfirm] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  return <main style={panel}><h1>Activate your Reztro account</h1>{done ? <><p role="status">Your password is set. Sign in with your owner email.</p><a href="/admin.html">Continue to sign in</a></> : <form onSubmit={async e => {
    e.preventDefault(); setError(''); if (password !== confirm) { setError('Passwords must match.'); return; } setBusy(true);
    try { await apiFetch('/auth/activate-owner', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) }); setPassword(''); setConfirm(''); setDone(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'Activation failed. Please retry.'); } finally { setBusy(false); }
  }}><p>Choose a password of at least 12 characters. This link expires after 30 minutes and works once.</p>
    <label style={fieldStyle}>New password<input autoComplete="new-password" type="password" required minLength={12} maxLength={256} value={password} onChange={e => setPassword(e.target.value)} /></label>
    <label style={fieldStyle}>Confirm password<input autoComplete="new-password" type="password" required value={confirm} onChange={e => setConfirm(e.target.value)} /></label>
    {error && <p role="alert">{error}</p>}<button disabled={busy}>{busy ? 'Activating…' : 'Set password'}</button></form>}</main>;
}
const setupFields = [['restaurantName', 'Restaurant name'], ['brandName', 'Brand / display name'], ['phone', 'Business phone'], ['businessEmail', 'Business email'], ['country', 'Country'], ['state', 'State'], ['city', 'City'], ['address', 'Address'], ['restaurantTimezone', 'Timezone'], ['openingHours', 'Opening hours']];
export function OwnerSetup() {
  const [profile, setProfile] = useState<Record<string, string> | null>(null), [id, setId] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [retry, setRetry] = useState(0);
  useEffect(() => { let active = true; apiFetch('/admin/setup').then(r => r.json()).then(d => { if (active) { setProfile(d.profile); setId(d.restaurantId); setError(''); } }).catch(e => { if (active) setError(e.message); }); return () => { active = false; }; }, [retry]);
  return <main style={panel}><h1>Set up your restaurant</h1><p>Confirm your business details to open your dashboard.</p>{id && <p style={{ overflowWrap: 'anywhere' }}>Restaurant ID: <strong>{id}</strong></p>}
    {error && <p role="alert">{error}</p>}{!profile ? <><p role="status">{error ? 'Setup could not load.' : 'Loading setup…'}</p><button onClick={() => setRetry(v => v + 1)}>Retry</button></> : <form onSubmit={async e => {
      e.preventDefault(); setBusy(true); setError(''); try { await apiFetch('/admin/setup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(profile) }); await refreshSession(); }
      catch (e) { setError(e instanceof Error ? e.message : 'Unable to save setup.'); } finally { setBusy(false); }
    }}>{setupFields.map(([key, label]) => <label key={key} style={fieldStyle}>{label}<input type={key === 'businessEmail' ? 'email' : 'text'} required={key !== 'brandName'} maxLength={['openingHours', 'address'].includes(key) ? 500 : key === 'businessEmail' ? 254 : 120} value={profile[key] || ''} placeholder={key === 'restaurantTimezone' ? 'Asia/Kolkata' : undefined} onChange={e => setProfile({ ...profile, [key]: e.target.value })} /></label>)}<button disabled={busy}>{busy ? 'Saving…' : 'Complete setup'}</button></form>}
    <button style={{ marginTop: 16 }} onClick={() => void logout()}>Sign out</button></main>;
}
