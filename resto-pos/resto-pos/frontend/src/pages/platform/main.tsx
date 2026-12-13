import React from 'react';
import ReactDOM from 'react-dom/client';
import { selectClient } from '../../utils/apiFetch';
import PlatformApp from './PlatformApp';
import './platform.css';
selectClient('platform');
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><PlatformApp /></React.StrictMode>);
