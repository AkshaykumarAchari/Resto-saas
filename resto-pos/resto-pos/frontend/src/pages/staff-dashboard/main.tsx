import { SessionNotice } from '../../utils/sessionUI';
import { selectClient } from '../../utils/apiFetch';
import React from 'react';
import ReactDOM from 'react-dom/client';
import StaffGatekeeper from "./StaffGatekeeper";
import '../../index.css';

selectClient('staff-dashboard');
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SessionNotice />
    <StaffGatekeeper/>
  </React.StrictMode>
);
