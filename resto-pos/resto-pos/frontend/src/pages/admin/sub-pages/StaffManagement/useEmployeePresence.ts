import { useEffect, useState } from 'react';
import { apiFetch } from '../../../../utils/apiFetch';

type Application = 'staff-dashboard' | 'kitchen';
type Employee = { staffId: string; applications: Application[] };
type Presence =
  | { status: 'reconnecting' | 'unavailable' }
  | { status: 'verified'; online: Map<string, Application[]> };

const pollMs = 10_000;
const requestMs = 5_000;

export function useEmployeePresence(restaurantId: string, visible: boolean): Presence {
  const [snapshot, setSnapshot] = useState<{ restaurantId: string; readAt: number; presence: Presence }>();
  useEffect(() => {
    if (!restaurantId || !visible) return;
    let active = true;
    let inFlight: AbortController | undefined;
    const show = (presence: Presence) => {
      if (active) setSnapshot({ restaurantId, readAt: performance.now(), presence });
    };

    async function load() {
      if (inFlight || document.hidden || !navigator.onLine) return;
      const controller = new AbortController();
      inFlight = controller;
      const deadline = window.setTimeout(() => controller.abort(), requestMs);
      try {
        const response = await apiFetch('/staff-presence/' + encodeURIComponent(restaurantId),
          { signal: controller.signal }, { reportNetworkError: false });
        const data: { status: Presence['status']; online?: Employee[] } = await response.json();
        if (controller.signal.aborted) {
          if (inFlight === controller) show({ status: 'unavailable' });
          return;
        }
        if (data.status === 'verified' && Array.isArray(data.online) && data.online.every(row =>
          row && typeof row.staffId === 'string' && row.staffId.length > 0 &&
          Array.isArray(row.applications) && row.applications.length > 0 &&
          row.applications.every(app => app === 'staff-dashboard' || app === 'kitchen'))) {
          show({ status: 'verified', online: new Map(data.online.map(row => [row.staffId, row.applications])) });
        } else {
          show({ status: data.status === 'reconnecting' ? 'reconnecting' : 'unavailable' });
        }
      } catch {
        if (inFlight === controller) show({ status: 'unavailable' });
      } finally {
        window.clearTimeout(deadline);
        if (inFlight === controller) inFlight = undefined;
      }
    }
    const reconnect = () => {
      show({ status: 'reconnecting' });
      void load();
    };
    const offline = () => {
      inFlight?.abort();
      inFlight = undefined;
      show({ status: 'unavailable' });
    };
    const visibility = () => {
      if (!document.hidden && navigator.onLine) reconnect();
    };

    if (navigator.onLine) reconnect(); else offline();
    const interval = window.setInterval(() => { void load(); }, pollMs);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('online', reconnect);
    window.addEventListener('offline', offline);
    return () => {
      active = false;
      inFlight?.abort();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('online', reconnect);
      window.removeEventListener('offline', offline);
    };
  }, [restaurantId, visible]);

  if (!visible || snapshot?.restaurantId !== restaurantId) return { status: 'reconnecting' };
  if (snapshot.presence.status === 'verified' && performance.now() - snapshot.readAt > pollMs + requestMs) {
    return { status: 'reconnecting' };
  }
  return snapshot.presence;
}
