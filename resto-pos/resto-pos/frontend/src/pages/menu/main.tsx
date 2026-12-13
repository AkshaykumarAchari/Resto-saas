import { selectClient } from '../../utils/apiFetch';
import { SessionNotice } from '../../utils/sessionUI';
import React from 'react';
import ReactDOM from 'react-dom/client';
import MenuApp from './MenuApp';
import '../../index.css';

selectClient('guest');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SessionNotice />
    <MenuApp />
  </React.StrictMode>
);