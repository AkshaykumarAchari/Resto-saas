import React from 'react';
import ReactDOM from 'react-dom/client';
import AdminApp from './AdminApp';
import '../../index.css';
import LoginPage from './LoginPage/Login';
import { logout, selectClient } from '../../utils/apiFetch';
import { useSessionAuth, SessionNotice } from '../../utils/sessionUI';

import { OwnerActivation, OwnerSetup } from './OwnerOnboarding';
selectClient('admin');
const activationToken = new URLSearchParams(window.location.hash.slice(1)).get('activate');
if (activationToken) window.history.replaceState(null, '', window.location.pathname);

function MainRouter() {
  const { session, checking, error } = useSessionAuth();
  if (checking) return <div role="status">Checking session…</div>;
  if (!session) return <><p role="status">{error}</p><LoginPage /></>;
  if (session.principal.kind !== 'staff' || !session.principal.capabilities.some(c => ['admin', 'report.read', 'catalog.manage', 'layout.manage', 'assignment.manage'].includes(c))) {
    return <div role="alert">This account does not have dashboard access. <button onClick={() => { void logout(); }}>Sign out</button></div>;
  }
  if (session.principal.role === 'owner' && session.principal.setupStatus === 'incomplete') return <OwnerSetup />;
  return <AdminApp key={session.principal.userId} />;
}
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><SessionNotice />{activationToken ? <OwnerActivation token={activationToken} /> : <MainRouter />}</React.StrictMode>
);
