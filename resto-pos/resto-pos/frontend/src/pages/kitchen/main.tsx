import { SessionNotice } from '../../utils/sessionUI';
import { selectClient } from '../../utils/apiFetch';
import React from 'react';
import ReactDOM from 'react-dom/client';
import KitchenGatekeeper from './KitchenGatekeeper';
import '../../index.css';

selectClient('kitchen');
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SessionNotice quietInitialSignIn />
    <KitchenGatekeeper />
  </React.StrictMode>
);
