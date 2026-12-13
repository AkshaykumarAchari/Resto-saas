import { apiFetch as fetch } from '../../../utils/apiFetch';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io, Socket } from '../../../utils/secureSocket';
import { API_URL } from '../../../config';
import './NotificationBell.css';

// API_URL already ends in `/api` elsewhere in this project — the socket
// server is mounted on the same host without that suffix.
const SOCKET_URL = API_URL.replace(/\/api\/?$/, '');

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
  meta?: Record<string, any>;
}

interface NotificationBellProps {
  restaurantId: string;
  onNavigate: (view: string) => void;
}

// One small icon per notification type — keeps the list scannable at a glance
const TYPE_ICON: Record<string, string> = {
  new_order: '🧾',
  waiter_call: '🔔',
  cash_payment: '💵',
  payment_pending: '⏳',
  helper_request: '🤝',
  low_stock: '📦',
  system: 'ℹ️',
};

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function NotificationBell({ restaurantId, onNavigate }: NotificationBellProps) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);

  // --- Initial fetch ---
  useEffect(() => {
    if (!restaurantId) return;
    let cancelled = false;

    fetch(`${API_URL}/notifications/${restaurantId}?limit=30`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.ok) {
          setNotifications(data.notifications || []);
          setUnreadCount(data.unreadCount || 0);
        }
      })
      .catch((err) => console.error('Failed to load notifications:', err))
      .finally(() => { if (!cancelled) setIsLoading(false); });

    return () => { cancelled = true; };
  }, [restaurantId]);

  // --- Live updates over the same restaurant socket room the rest of the app uses ---
  useEffect(() => {
    if (!restaurantId) return;

    const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    // An outbox replay is an invalidation, not an additional unread notification.
    // Read the durable list/count together, including notifications already read.
    let cancelled = false;
    const refreshNotifications = () => fetch(`${API_URL}/notifications/${restaurantId}?limit=30`).then(r => r.json()).then(data => {
      if (!cancelled && data.ok) { setNotifications(data.notifications || []); setUnreadCount(data.unreadCount || 0); }
    }).catch(() => { /* Shared notice reports the failure; retain the previous snapshot. */ });
    socket.on('connect', () => {
      socket.emit('join_restaurant', { restaurantId });
      void refreshNotifications();
    });
    socket.on('new_notification', refreshNotifications);

    return () => {
      cancelled = true;
      socket.disconnect();
    };
  }, [restaurantId]);

  // --- Close dropdown on outside click ---
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleOpen = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const handleMarkAllRead = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    fetch(`${API_URL}/notifications/${restaurantId}/mark-all-read`, { method: 'PUT' })
      .then(() => { setNotifications(prev => prev.map(n => ({ ...n, read: true }))); setUnreadCount(0); })
      .catch((err) => console.error('Failed to mark all read:', err));
  }, [restaurantId]);

  const handleItemClick = useCallback((notif: NotificationItem) => {
    if (!notif.read) {
      fetch(`${API_URL}/notifications/${notif.id}/read`, { method: 'PUT' })
        .then(() => { setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, read: true } : n)); setUnreadCount(prev => Math.max(0, prev - 1)); })
        .catch((err) => console.error('Failed to mark notification read:', err));
    }
    if (notif.link) {
      onNavigate(notif.link);
    }
    setIsOpen(false);
  }, [onNavigate]);

  return (
    <div className="notif-bell-wrapper" ref={wrapperRef}>
      <button className="action-btn notif-bell-btn" onClick={toggleOpen} title="Notifications">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
        </svg>
        {unreadCount > 0 && (
          <span className="notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
        )}
      </button>

      {isOpen && (
        <div className="notif-dropdown">
          <div className="notif-header">
            <span>Notifications</span>
            {unreadCount > 0 && (
              <button className="notif-mark-all" onClick={handleMarkAllRead}>
                Mark all as read
              </button>
            )}
          </div>

          <div className="notif-list">
            {isLoading ? (
              <div className="notif-empty">
                <span>Loading…</span>
              </div>
            ) : notifications.length === 0 ? (
              <div className="notif-empty">
                <strong>You're all caught up</strong>
                <span>New orders, calls, and alerts will show up here.</span>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`notif-item ${notif.read ? '' : 'unread'}`}
                  onClick={() => handleItemClick(notif)}
                >
                  <div className="notif-icon">{TYPE_ICON[notif.type] || TYPE_ICON.system}</div>
                  <div className="notif-content">
                    <div className="notif-title">{notif.title}</div>
                    <div className="notif-message">{notif.message}</div>
                    <div className="notif-time">{timeAgo(notif.createdAt)}</div>
                  </div>
                  {!notif.read && <span className="notif-dot" />}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
