// Build-time overrides are origins, never credentials. Production defaults to
// the serving origin (reverse proxy /api and /socket.io); no hardcoded LAN host.
export function resolveOrigin(value: string | undefined, fallback: string): string {
  const url = new URL(value || fallback);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Reztro URL configuration must be an HTTP(S) origin');
  }
  if (window.location.protocol === 'https:' && url.protocol !== 'https:') {
    throw new Error('HTTPS pages require HTTPS Reztro origins');
  }
  return url.origin;
}

const servingOrigin = window.location.origin;
const localBackend = new URL(servingOrigin);
localBackend.port = '5000';
export const APP_CONFIG = {
  BACKEND_BASE_URL: resolveOrigin(import.meta.env.VITE_BACKEND_URL,
    import.meta.env.DEV ? localBackend.origin : servingOrigin),
  FRONTEND_BASE_URL: resolveOrigin(import.meta.env.VITE_FRONTEND_URL, servingOrigin),
} as const;
export const API_URL = `${APP_CONFIG.BACKEND_BASE_URL}/api`;
export const SOCKET_URL = APP_CONFIG.BACKEND_BASE_URL;
export const MENU_BASE_URL = APP_CONFIG.FRONTEND_BASE_URL;

// Presentation mirrors current server-disabled features; this never authorizes access.
export const UI_FEATURES = Object.freeze({ inventory: false, loyalty: false, promotions: false, reservations: false, helpers: false, legacyCheckout: false });
