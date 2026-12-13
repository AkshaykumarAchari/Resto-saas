import { useEffect, useState, useSyncExternalStore } from 'react';
import { ApiError, clearSession, getSession, refreshSession, sessionSelector, subscribeErrors, subscribeSession } from './apiFetch';

function isInitialSignIn(error: unknown, quiet: boolean) {
  return quiet && error instanceof ApiError && error.status === 401 && error.code === 'UNAUTHENTICATED' &&
    sessionSelector().binding === 'unbound';
}

// Shared React lifecycle, separate from the reusable HTTP and socket transports.
export function useSessionAuth(quietInitialSignIn = false) {
  const session = useSyncExternalStore(subscribeSession, getSession);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const check = () => refreshSession().catch(e => {
      if (!active || isInitialSignIn(e, quietInitialSignIn)) return;
      if (e instanceof ApiError && e.status === 401) setError(quietInitialSignIn ? e.message : 'Please sign in to continue.');
      else setError('Unable to verify your session. Check your connection and retry.');
    }).finally(() => { if (active) setChecking(false); });
    void check();
    const focus = () => { void check(); };
    window.addEventListener('focus', focus);
    return () => { active = false; window.removeEventListener('focus', focus); };
  }, [quietInitialSignIn]);
  useEffect(() => {
    if (!session) return;
    setError('');
    const timer = setTimeout(() => { clearSession(); setError('Session expired. Please sign in again.'); }, Math.max(0, session.principal.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [session]);
  return { session, checking, error, setError };
}

export function SessionNotice({ quietInitialSignIn = false }: { quietInitialSignIn?: boolean }) {
  const [message, setMessage] = useState('');
  useEffect(() => subscribeErrors(error => { if (!isInitialSignIn(error, quietInitialSignIn)) setMessage(error.message); }), [quietInitialSignIn]);
  useEffect(() => subscribeSession(() => { if (getSession()) setMessage(''); }), []);
  // Older feature handlers did not catch rejected promises. The shared boundary
  // keeps these failures visible, without treating a failed mutation as success.
  useEffect(() => {
    const rejected = (event: PromiseRejectionEvent) => {
      if (event.reason instanceof ApiError) {
        if (!isInitialSignIn(event.reason, quietInitialSignIn)) setMessage(event.reason.message);
        event.preventDefault();
      }
    };
    window.addEventListener('unhandledrejection', rejected);
    return () => window.removeEventListener('unhandledrejection', rejected);
  }, [quietInitialSignIn]);
  if (!message) return null;
  return <div role="alert" style={{ position: 'fixed', bottom: 12, left: 12, right: 12, zIndex: 20000, padding: 12, background: '#fff3cd', color: '#302300', border: '1px solid #d7bd69', borderRadius: 8 }}>
    {message} <button type="button" onClick={() => setMessage('')} aria-label="Dismiss message">×</button>
  </div>;
}
