import { apiFetch as fetch, sessionCommandId, pendingOrder, submitOrder, ApiError, getSession, refreshSession, selectClient, sessionSelector, subscribeSession, logout,
  recoverGuestReceipt, type GuestPaymentReceipt } from '../../utils/apiFetch';
import { sendCommand } from '../../utils/secureSocket';
import { UI_FEATURES } from '../../config';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { io, Socket } from '../../utils/secureSocket';
import './menu.css';
import { API_URL, SOCKET_URL } from '../../config';
import PaymentModal from './PaymentModal';
import { calculateDynamicTotal } from '../../utils/billingMath';
import InvoicePreview from '../admin/sub-pages/BillingAndTax/InvoicePreview';

const getDietType = (isVeg: boolean) => isVeg ? 'veg' : 'non-veg';


// ============================================================
// ⚡ PHASE 1: CLOUDINARY MEDIA OPTIMIZER UTILITY
// ============================================================

/**
 * Transforms a raw Cloudinary image URL into a fully optimized version.
 * - f_auto: Serves WebP to Chrome, AVIF to supported browsers (25-35% smaller)
 * - q_auto:good: Dynamic quality compression (30-40% smaller)
 * - w_{width}: Resize to exactly what the UI needs (50-80% smaller)
 * - dpr_auto: Retina/HiDPI-aware sizing
 * - isLqip: Generates a ~200 byte blurred thumbnail placeholder
 */
const cloudinaryOptimize = (
  url: string,
  options?: {
    width?: number;
    quality?: 'auto' | 'auto:good' | 'auto:best' | 'auto:eco';
    format?: 'auto' | 'webp' | 'avif';
    isLqip?: boolean;
  }
): string => {
  if (!url || typeof url !== 'string' || !url.includes('cloudinary.com')) return url;

  const {
    width = 400,
    quality = 'auto:good',
    format = 'auto',
    isLqip = false,
  } = options || {};

  const transforms = isLqip
    ? 'w_20,q_10,e_blur:200,f_auto'
    : `f_${format},q_${quality},w_${width},c_fill,dpr_auto`;

  return url.replace(/\/upload\/(v\d+\/)?/, (_match, version) =>
    `/upload/${transforms}/${version || ''}`
  );
};

/**
 * Transforms a raw Cloudinary VIDEO URL into an optimized version.
 * - f_auto: Best format (WebM for Chrome, MP4 for others)
 * - q_auto:good: Smart compression
 * - vc_auto: Best video codec
 * - br_1m: 1 Mbps bitrate cap (prevents large downloads on mobile)
 * - so_0: Screenshot at 0 seconds (for use as poster image)
 */
const cloudinaryVideoOptimize = (
  url: string,
  options?: { width?: number; asPoster?: boolean }
): string => {
  if (!url || typeof url !== 'string' || !url.includes('cloudinary.com')) return url;

  const { width = 400, asPoster = false } = options || {};

  if (asPoster) {
    const transforms = `f_auto,q_auto:good,w_${width},so_0`;
    return url.replace(/\/upload\/(v\d+\/)?/, (_match, version) =>
      `/upload/${transforms}/${version || ''}`
    );
  }

  const transforms = `f_auto,q_auto:good,vc_auto,br_1m,w_${width}`;
  return url.replace(/\/upload\/(v\d+\/)?/, (_match, version) =>
    `/upload/${transforms}/${version || ''}`
  );
};

// ============================================================
// ⚡ PHASE 2: CUSTOM HOOKS FOR MEDIA LOADING
// ============================================================

/**
 * useIntersectionObserver
 * Returns a [ref, isVisible] pair.
 * rootMargin: pre-triggers before the element enters the screen.
 * Disconnects after first intersection → zero ongoing cost.
 */
const useIntersectionObserver = (
  rootMargin: string = '300px',
  threshold: number = 0.01,
  disconnectAfterVisible: boolean = true
): [React.RefObject<HTMLDivElement>, boolean] => {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (disconnectAfterVisible) observer.disconnect();
        }
      },
      { rootMargin, threshold }
    );
    const el = ref.current;
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin, threshold, disconnectAfterVisible]);

  return [ref, isVisible];
};

/**
 * useProgressiveImage
 * Loads LQIP immediately (< 50ms), then silently loads full image.
 * Returns current src (starts as LQIP, switches to full when loaded)
 * and isFullyLoaded flag for transition control.
 * Technique used by: Medium, Facebook, Pinterest, Amazon.
 */
const useProgressiveImage = (
  fullSrc: string,
  lqipSrc: string
): { currentSrc: string; isFullyLoaded: boolean } => {
  const [currentSrc, setCurrentSrc] = useState(lqipSrc || '');
  const [isFullyLoaded, setIsFullyLoaded] = useState(false);

  useEffect(() => {
    if (!fullSrc) return;

    setCurrentSrc(lqipSrc || '');
    setIsFullyLoaded(false);

    const img = new window.Image();
    img.onload = () => {
      setCurrentSrc(fullSrc);
      setIsFullyLoaded(true);
    };
    img.onerror = () => {
      setCurrentSrc(fullSrc);
      setIsFullyLoaded(true);
    };
    img.src = fullSrc;

    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [fullSrc, lqipSrc]);

  return { currentSrc, isFullyLoaded };
};

// ============================================================
// ⚡ PHASE 3: OPTIMIZED MEDIA COMPONENTS
// ============================================================

/**
 * OptimizedMenuImage
 * Drop-in replacement for the menu card's backgroundImage div.
 * 1. IntersectionObserver (pre-loads 300px before visible)
 * 2. LQIP blur placeholder (~200 bytes, shows in < 50ms)
 * 3. Blur-up transition to full image (Medium-style)
 * 4. Skeleton shimmer before any image loads
 */
interface OptimizedMenuImageProps {
  src: string;
  displayWidth?: number;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
}

const OptimizedMenuImage: React.FC<OptimizedMenuImageProps> = ({
  src,
  displayWidth = 400,
  className = 'menu-card__image',
  style,
  onClick,
}) => {
  const [containerRef, isNearViewport] = useIntersectionObserver('300px', 0.01, true);

  const lqipSrc = isNearViewport ? cloudinaryOptimize(src, { isLqip: true }) : '';
  const fullSrc = isNearViewport
    ? cloudinaryOptimize(src, { width: displayWidth, quality: 'auto:good', format: 'auto' })
    : '';

  const { currentSrc, isFullyLoaded } = useProgressiveImage(fullSrc, lqipSrc);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        ...style,
        backgroundImage: currentSrc ? `url('${currentSrc}')` : undefined,
        background: !currentSrc
          ? 'linear-gradient(90deg, var(--bg-input) 25%, var(--bg-card) 50%, var(--bg-input) 75%)'
          : undefined,
        backgroundSize: !currentSrc ? '200% 100%' : 'cover',
        backgroundPosition: 'center',
        filter: style?.filter
          ? style.filter
          : currentSrc && !isFullyLoaded
            ? 'blur(8px)'
            : 'none',
        transition: 'filter 0.4s ease',
        animation: !currentSrc ? 'skeletonShimmer 1.5s ease-in-out infinite' : 'none',
        cursor: onClick ? 'pointer' : 'default',
        overflow: 'hidden',
      }}
      onClick={onClick}
    />
  );
};

/**
 * OptimizedVideoClip
 * Used for menu items that have a modelUrl (6–10s video clips).
 * 1. Video is NOT in the DOM until near viewport (saves memory & bandwidth)
 * 2. Auto-plays when 50% of card is visible
 * 3. Auto-pauses and releases memory when scrolled away
 * 4. Shows poster frame (video thumbnail) as placeholder
 * 5. Loops silently (muted, playsInline for mobile)
 */
interface OptimizedVideoClipProps {
  src: string;
  displayWidth?: number;
  style?: React.CSSProperties;
  onClose?: () => void;
}

const OptimizedVideoClip: React.FC<OptimizedVideoClipProps> = ({
  src,
  displayWidth = 400,
  style,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false);

  const posterSrc = cloudinaryVideoOptimize(src, { width: displayWidth, asPoster: true });
  const optimizedVideoSrc = cloudinaryVideoOptimize(src, { width: displayWidth });

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldLoadVideo(true);
          requestAnimationFrame(() => {
            videoRef.current?.play().catch(() => {
              // Autoplay blocked — poster still shows
            });
          });
        } else {
          videoRef.current?.pause();
        }
      },
      { threshold: 0.5 }
    );

    const el = containerRef.current;
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        background: '#000',
        borderRadius: '12px',
        overflow: 'hidden',
        ...style,
      }}
    >
      {shouldLoadVideo ? (
        <video
          ref={videoRef}
          src={optimizedVideoSrc}
          poster={posterSrc}
          loop
          muted
          playsInline
          autoPlay
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            backgroundImage: `url('${posterSrc}')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}

      {onClose && (
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            background: 'rgba(0,0,0,0.6)',
            border: 'none',
            borderRadius: '50%',
            width: '32px',
            height: '32px',
            color: '#fff',
            cursor: 'pointer',
            fontSize: '16px',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          ✕
        </button>
      )}
    </div>
  );
};

// Replicates the isExpired() helper from PromotionApp.tsx for consistency.
// promos use scheduledDate as an expiry datetime string.
const isExpired = (expiryDateString: string): boolean => {
  if (!expiryDateString) return false;
  return new Date() > new Date(expiryDateString);
};

// 🏦 LOYALTY LEDGER FIX: Tiered LP preview calculator.
// Mirrors the exact same tiered-rule logic already used server-side
// (calculatePointsEarned in server.js) and in the client-side fallback
// effect further down this file, so the "You will earn X pts" preview
// always matches whatever earnRules the admin has actually configured —
// instead of the old hardcoded Math.floor(grandTotal/100)*5 formula.
const calcLoyaltyPreviewPoints = (amount: number, rules: any[]): number => {
  if (!rules || rules.length === 0 || amount <= 0) return 0;
  const sorted = [...rules].sort((a, b) => b.spend - a.spend);
  let total = 0;
  let rem = amount;
  for (const r of sorted) {
    if (rem >= r.spend) {
      total += Math.floor(rem / r.spend) * r.points;
      rem = rem % r.spend;
    }
  }
  return total;
};

export default function MenuApp() {
  const [restaurantId, setRestaurantId] = useState('');
  const [invalidQr, setInvalidQr] = useState(false);
  const [tableId, setTableId] = useState('Guest');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [session, setSession] = useState({ name: '', phone: '' });
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [recoveredPayment, setRecoveredPayment] = useState<GuestPaymentReceipt | null>(null);
  const terminalClosed = useRef(false);
  const livePaymentConfirmed = useRef(false);
  const enrollment = useRef<Promise<any> | null>(null);
  const [cartReady, setCartReady] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [contactPending, setContactPending] = useState(false);

  // 🚀 1. ADDED: 'tab-offers' to the activeTab state
  const [activeTab, setActiveTab] = useState<'tab-home' | 'tab-offers' | 'tab-orders' | 'tab-profile'>('tab-home');
  // 🚀 2. ADDED: Internal toggle for Offers tab (Rewards vs Promos)
  const [offerSubTab, setOfferSubTab] = useState<'rewards' | 'promos'>('rewards');

  const [cart, setCart] = useState<{ [key: string]: number }>({});

  // 🚀 DYNAMIC DATA STATES
  const [liveMenuData, setLiveMenuData] = useState<any[]>([]);
  const [liveCategories, setLiveCategories] = useState<any[]>([]);
  const [liveBanners, setLiveBanners] = useState<any[]>([]);
  const [placedOrders, setPlacedOrders] = useState<any[]>([]);
  const [billingConfig, setBillingConfig] = useState<any>(null);

  // 🚀 NEW: MARKETING STATES
  const [earnRules, setEarnRules] = useState<any[]>([]);
  const [redeemRules, setRedeemRules] = useState<any[]>([]);
  const [unlockRules, setUnlockRules] = useState<any[]>([]);
  const [promos, setPromos] = useState<any[]>([]);


  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non-veg'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notification, setNotification] = useState({ text: '', isResting: true });

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [activeOrderIds, setActiveOrderIds] = useState<string[]>([]);

  const [isConnected, setIsConnected] = useState(false);

  const [viewingItemDetails, setViewingItemDetails] = useState<any>(null);
  const [activeDetailTab, setActiveDetailTab] = useState<'instructions' | 'ingredients'>('instructions');
  const [isClosingDetails, setIsClosingDetails] = useState(false);

  const bannerRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);

  const showSideNotification = (text: string) => {
    setNotification({ text, isResting: false });
    setTimeout(() => setNotification(prev => ({ ...prev, isResting: true })), 5000);
  };


  // 🚀 1. ADDED: State for the customer's actual calculated points
  const [myLoyaltyPoints, setMyLoyaltyPoints] = useState(0);

  // 🏦 LOYALTY LEDGER: Flag to prevent client-side fallback from overwriting server balance
  const [serverBalanceLoaded, setServerBalanceLoaded] = useState(false);
  const fetchLoyaltyBalanceRef = useRef<() => Promise<void>>(async () => { });


  const [redeemedPoints, setRedeemedPoints] = useState(0);
  const [redeemedDiscount, setRedeemedDiscount] = useState(0);
  const [isRedeeming, setIsRedeeming] = useState(false);

  // 🎟️ PROMO CODE: input text, applied promo details, and in-flight flag
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; percent: number; discountAmount: number } | null>(null);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);

  useEffect(() => {
    const fetchServerBalance = async () => {
      if (!UI_FEATURES.loyalty || !session.phone || !restaurantId) return;
      try {
        const cleanRestId = encodeURIComponent(String(restaurantId).trim());
        const cleanPhone = encodeURIComponent(String(session.phone).trim());
        const res = await fetch(`${API_URL}/loyalty/balance/${cleanRestId}/${cleanPhone}`);
        const data = await res.json();
        if (data.ok) {
          const balance = data.balance || 0;
          setMyLoyaltyPoints(balance > 0 ? balance : 0);
          setServerBalanceLoaded(true);
        }
      } catch (e) {
        console.error("Server balance fetch failed, will fallback to client calc", e);
      }
    };
    fetchLoyaltyBalanceRef.current = fetchServerBalance;   // 🆕 ADD THIS LINE — keeps the ref pointing at the latest closure
    fetchServerBalance();
  }, [session.phone, restaurantId]);

  // Add near your other refs
  const sessionIdRef = useRef<string | null>(null);

  // Keep it in sync with state
  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);


  // 🆕 Fetch the shared bill as soon as sessionId is known/changes —
  // this is what makes person B immediately see person A's already-placed
  // orders instead of waiting for the next socket event.
  useEffect(() => {
    if (sessionId) fetchMyBill();
  }, [sessionId]);

  // 🚀 2. ADDED: Dynamic Loyalty Points Calculator — CLIENT-SIDE FALLBACK ONLY
  // 🏦 LOYALTY LEDGER: Now skips if server balance was successfully loaded.
  // This ensures backward compatibility for orders placed before the ledger system was active.
  useEffect(() => {
    // 🏦 Skip entirely if server-side balance already loaded successfully
    if (!UI_FEATURES.loyalty || serverBalanceLoaded) return;

    const fetchAndCalcPoints = async () => {
      // Don't run if not logged in or rules aren't loaded
      if (!session.phone || !restaurantId || earnRules.length === 0) return;

      try {
        const cleanRestId = encodeURIComponent(String(restaurantId).trim());
        const cleanPhone = encodeURIComponent(String(session.phone).trim());
        const res = await fetch(`${API_URL}/loyalty/history/${cleanRestId}/${cleanPhone}`);
        const data = await res.json();

        if (data.ok) {
          // Orders are pre-filtered by backend for security & performance
          const myOrders = data.orders;

          let earnedValid = 0;
          let redeemed = 0;
          const now = new Date().getTime();

          // Calculate points using the exact same ghost-expiration math as Admin CRM
          myOrders.forEach((o: any) => {
            let orderSpent = Number(o.totalAmount) || 0;
            let pts = 0;
            let rem = orderSpent;
            let sorted = [...earnRules].sort((a, b) => b.spend - a.spend);
            let validityDays = 30;

            for (let r of sorted) {
              if (rem >= r.spend) {
                pts += Math.floor(rem / r.spend) * r.points;
                rem = rem % r.spend;
              }
            }

            const appliedRule = sorted.find(r => orderSpent >= r.spend);
            if (appliedRule && appliedRule.validity) validityDays = appliedRule.validity;

            const orderTime = new Date(o.receivedAt).getTime();
            const daysSinceOrder = (now - orderTime) / (1000 * 60 * 60 * 24);

            if (daysSinceOrder <= validityDays) {
              earnedValid += pts; // Points are still valid
            }
            if (o.pointsRedeemed) redeemed += Number(o.pointsRedeemed);
          });

          // Final balance
          let finalPts = earnedValid - redeemed;
          setMyLoyaltyPoints(finalPts > 0 ? finalPts : 0);
        }
      } catch (e) {
        console.error("Failed to calculate points", e);
      }
    };

    fetchAndCalcPoints();
  }, [session.phone, restaurantId, earnRules, serverBalanceLoaded]);










  const closeDetailsModal = () => {
    setIsClosingDetails(true);
    setTimeout(() => {
      setViewingItemDetails(null);
      setIsClosingDetails(false);
    }, 350);
  };

  const fetchRestaurantData = async (restId: string) => {
    try {
      // Required catalog is independent of server-disabled marketing features.
      const [menuData, catData] = await Promise.all([
        fetch(`${API_URL}/menu/${restId}`).then(r => r.json()),
        fetch(`${API_URL}/categories/${restId}`).then(r => r.json()),
      ]);

      if (menuData.ok) {
        const cleanItems = menuData.items.filter((item: any) => {
          if (!item.name?.trim()) return false;
          if (!item.imageUrl || item.imageUrl.includes('via.placeholder.com')) return false;
          const numericPrice = Number(String(item.price ?? '').replace(/[^0-9.-]+/g, ''));
          if (item.price === '₹0' || item.price === '₹0.00' || numericPrice <= 0) return false;
          return true;
        });
        setLiveMenuData(cleanItems);
      }

      if (catData.ok) {
        const sortedCats = catData.categories.sort((a: any, b: any) => (a.priority || 99) - (b.priority || 99));
        setLiveCategories(sortedCats);
      }

      const [banData, loyData, proData, billData] = await Promise.all([
        UI_FEATURES.promotions ? fetch(`${API_URL}/banners/${restId}`).then(r => r.json()).catch(() => null) : null,
        UI_FEATURES.loyalty ? fetch(`${API_URL}/loyalty/${restId}`).then(r => r.json()).catch(() => null) : null,
        UI_FEATURES.promotions ? fetch(`${API_URL}/promos/${restId}`).then(r => r.json()).catch(() => null) : null,
        fetch(`${API_URL}/billing-config/${restId}`).then(r => r.json()),
      ]);
      if (banData?.ok) {
        const now = new Date().getTime();
        const validBanners = banData.banners.filter((b: any) => {
          if (!b.expiryDate) return true;
          return new Date(b.expiryDate).getTime() > now;
        });
        setLiveBanners(validBanners);
      }

      if (loyData?.ok) {
        setEarnRules(loyData.loyalty?.earnRules || []);
        setRedeemRules(loyData.loyalty?.redeemRules || []);
        setUnlockRules(loyData.loyalty?.unlockRules || []);
      }

      if (proData?.ok) setPromos(proData.promos);
      if (billData.ok && billData.config) setBillingConfig(billData.config);

    } catch (e) {
      console.error("Failed to fetch restaurant data:", e);
    }
  };

  const fetchMyBill = async () => {
    const sid = sessionIdRef.current;   // ✅ always the latest value, even inside stale closures
    if (!sid || terminalClosed.current) return;
    try {
      const res = await fetch(`${API_URL}/sessions/${sid}/bill`);
      const data = await res.json();
      if (data.ok) {
        setPlacedOrders(data.items);
        setActiveOrderIds(data.orders.map((o: any) => o._id));
      } else {
        setPlacedOrders([]);
        setActiveOrderIds([]);
      }
    } catch (err) { console.error(err); }
  };

  // 🏦 NEW: Restores any pending (already-redeemed but not-yet-paid)
  // discount on refresh/reopen, instead of relying only on local state.
  const fetchTableDiscount = async () => {
    if (!UI_FEATURES.loyalty || !restaurantId || !tableId || tableId === 'Guest') return;
    try {
      const cleanRestId = encodeURIComponent(String(restaurantId).trim());
      const cleanTable = encodeURIComponent(String(tableId).trim());
      const res = await fetch(`${API_URL}/tables/discount/${cleanRestId}/${cleanTable}`);
      const data = await res.json();
      if (data.ok && data.discount > 0) {
        setRedeemedDiscount(data.discount);
        setRedeemedPoints(data.points);
      }
    } catch (e) {
      console.error("Failed to fetch table discount", e);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node) && !notification.isResting) {
        setNotification(prev => ({ ...prev, isResting: true }));
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [notification.isResting]);

  useEffect(() => {
    if (!restaurantId || !sessionId) return;

    fetchRestaurantData(restaurantId);
    fetchMyBill();
    fetchTableDiscount();

    const newSocket = io(SOCKET_URL, {
      extraHeaders: { 'Bypass-Tunnel-Reminder': 'true' },
    });
    socketRef.current = newSocket;
    const preparationEvents = new Set<string>();
    const seenPreparationEvent = (id?: string) => {
      if (!id) return false;
      if (preparationEvents.has(id)) return true;
      preparationEvents.add(id);
      return false;
    };

    newSocket.on('connect', () => {
      setIsConnected(true);
      newSocket.emit('join_restaurant', { restaurantId });
      fetchMyBill();
    });

    newSocket.on('disconnect', () => setIsConnected(false));
    newSocket.on('new_order', () => fetchMyBill());

    newSocket.on('offers_updated', () => {
      fetchRestaurantData(restaurantId);
    });

    newSocket.on('order_updated', (updatedOrder) => {
      if (updatedOrder.sessionId !== sessionId) return;
      if (seenPreparationEvent(updatedOrder.eventId)) return;
      if (updatedOrder.status !== 'Paid') fetchMyBill();
      if (String(updatedOrder.tableNumber) === String(tableId)) {
        if (updatedOrder.status === 'In-Progress') {
          showSideNotification("🔥 The chef has started cooking your order!");
        } else if (updatedOrder.status === 'Ready') {
          showSideNotification("✅ Your food is ready!");
        }
      }
      // 🆕 🏦 LOYALTY LEDGER: the moment ANY order for this table/session goes Paid,
      // refresh the LP balance so the Profile tab / bill screen reflect it live.
      if (updatedOrder.status === 'Paid') {
        terminalClosed.current = true;
        setSessionEnded(true);
      }
    });

    // 🆕 🏦 LOYALTY LEDGER: also catch the customer's own "payment_confirmed" event
    // (fired right after staff/socket confirms payment) as a second safety net.
    const onTerminal = (payload: any) => {
      if (payload?.sessionId !== sessionId) return;
      terminalClosed.current = true;
      setSessionEnded(true);
    };
    newSocket.on('session_closed', onTerminal);
    newSocket.on('payment_confirmed', payload => {
      if (payload?.sessionId === sessionId) livePaymentConfirmed.current = true;
      onTerminal(payload);
    });

    newSocket.on('item_ready', (payload) => {
      if (payload.sessionId === sessionId && String(payload.tableNumber) === String(tableId) && !seenPreparationEvent(payload.eventId)) {
        showSideNotification(`🍳 ${payload.itemName} is cooked!`);
      }
    });

    return () => { newSocket.disconnect(); };
  }, [tableId, restaurantId, sessionId]);

  useEffect(() => {
    let active = true;
    const qrToken = new URLSearchParams(window.location.search).get('t');
    // Legacy ?q= identity-only codes cannot grant a guest capability. Reprint
    // an opaque table QR from authorized Table Management; no public table list.
    if (!qrToken) { setInvalidQr(true); return; }
    if (!enrollment.current) enrollment.current = (async () => {
      const resolved = await fetch(`${API_URL}/tables/resolve/${encodeURIComponent(qrToken)}`).then(r => r.json());
      if (!resolved.ok) throw new Error('Invalid QR');
      const locatorKey = `reztro:qr:${qrToken}`;
      const savedSid = sessionStorage.getItem(locatorKey);
      if (savedSid) {
        selectClient('guest', savedSid);
        const pinned = sessionSelector().binding !== 'unbound';
        try {
          const current = await refreshSession();
          if (current.principal.tableDocId === resolved.tableDocId && current.principal.restaurantId === resolved.restaurantId) {
            return { ...resolved, tableName: current.principal.profile.tableName || resolved.tableName, sessionId: savedSid };
          }
        } catch (error) {
          if (!(error instanceof ApiError) || ![401, 403].includes(error.status)) throw error;
          const receipt = await recoverGuestReceipt(savedSid, { restaurantId: resolved.restaurantId, tableDocId: resolved.tableDocId });
          if (receipt) return { receipt };
        }
        if (pinned) return { requiresRescan: true };
      }
      selectClient('guest');
      const commandKey = `${locatorKey}:pending-open`;
      const commandId = sessionStorage.getItem(commandKey) || sessionCommandId();
      sessionStorage.setItem(commandKey, commandId);
      const joined = await fetch(`${API_URL}/sessions/join`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId: resolved.restaurantId, tableDocId: resolved.tableDocId, qrToken, commandId }),
      }).then(r => r.json()).catch(error => {
        if (error instanceof ApiError && ['SESSION_CLOSED', 'COMMAND_CONFLICT'].includes(error.code)) sessionStorage.removeItem(commandKey);
        throw error;
      });
      sessionStorage.setItem(locatorKey, joined.sessionId);
      sessionStorage.removeItem(commandKey);
      return { ...resolved, tableName: joined.session.tableName, sessionId: joined.sessionId };
    })();
    enrollment.current.then(data => {
      if (!active) return;
      if (data.receipt || data.requiresRescan) {
        terminalClosed.current = true;
        setSessionEnded(true);
        if (data.receipt) setRecoveredPayment(data.receipt);
        return;
      }
      setRestaurantId(data.restaurantId); setTableId(data.tableName);
      sessionIdRef.current = data.sessionId; setSessionId(data.sessionId);
      // Contact details are display-only and restored only after server verification.
      try {
        const contact = JSON.parse(sessionStorage.getItem(`reztro:guest:${data.sessionId}:profile`) || 'null');
        if (contact?.name && contact?.phone) { setSession(contact); setIsLoggedIn(true); }
      } catch { /* Ignore malformed display data. */ }
    }).catch(() => { if (active) setInvalidQr(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    let active = true, confirmed = false;
    const checkPayment = async () => {
      if (confirmed || livePaymentConfirmed.current) return;
      try {
        const receipt = await recoverGuestReceipt(sessionId);
        if (active && !confirmed && receipt && !livePaymentConfirmed.current) {
          confirmed = true;
          terminalClosed.current = true;
          setSessionEnded(true);
          setRecoveredPayment(receipt);
          setShowPaymentModal(false);
        }
      } catch { /* A later reconnect or reload can retry a failed read. */ }
    };
    const end = () => { terminalClosed.current = true; setSessionEnded(true); void checkPayment(); };
    const visible = () => {
      if (document.visibilityState !== 'visible') return;
      if (getSession()) void refreshSession().catch(() => {});
      void checkPayment();
    };
    const unsubscribe = subscribeSession(() => {
      if (!getSession()) {
        setShowPaymentModal(false);
        end();
      }
    });
    const timer = window.setTimeout(end, Math.max(0, (getSession()?.principal.expiresAt || 0) - Date.now()));
    window.addEventListener('online', checkPayment);
    document.addEventListener('visibilitychange', visible);
    return () => {
      active = false;
      unsubscribe(); window.clearTimeout(timer);
      window.removeEventListener('online', checkPayment);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    try { setCart(JSON.parse(localStorage.getItem(`reztro:cart:${sessionId}`) || '{}')); }
    catch { setCart({}); }
    setCartReady(sessionId);
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId || cartReady !== sessionId) return;
    const key = `reztro:cart:${sessionId}`;
    if (Object.keys(cart).length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(cart));
  }, [cart, sessionId, cartReady]);

  useEffect(() => {
    const container = bannerRef.current;
    if (!container || liveBanners.length <= 1) return;

    const scrollInterval = setInterval(() => {
      if (container.scrollLeft + container.clientWidth >= container.scrollWidth - 10) {
        container.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        container.scrollBy({ left: container.clientWidth, behavior: 'smooth' });
      }
    }, 5000); // 5 seconds scroll

    return () => clearInterval(scrollInterval);
  }, [liveBanners]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (contactPending || terminalClosed.current) return;
    if (!session.name || !session.phone || !sessionId) return alert("Enter name and phone");

    setContactPending(true);
    try {
      const res = await fetch(`${API_URL}/sessions/${sessionId}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: session.name, phone: session.phone })
      });

      if (res.status === 410) {
        setSessionEnded(true);
        return;
      }

      const data = await res.json();
      if (data.ok) {
        sessionStorage.setItem(`reztro:guest:${sessionId}:profile`, JSON.stringify(session));
        setIsLoggedIn(true);
      }
    } catch (err) {
      console.error(err);
    } finally { setContactPending(false); }
  };


  // 🏦 LOYALTY LEDGER: Redemption Preview — calls server to calculate discount without consuming points
  // Returns { ok, discountApplied, error } — use this to show "you'll save ₹X" before placing order
  const previewRedemption = async (pointsToRedeem: number): Promise<{ ok: boolean; discountApplied: number; error?: string; availableBalance?: number }> => {
    try {
      const res = await fetch(`${API_URL}/loyalty/redeem-preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          phone: session.phone,
          pointsToRedeem
        })
      });
      const data = await res.json();
      return {
        ok: data.ok,
        discountApplied: data.discountApplied || 0,
        error: data.error,
        availableBalance: data.availableBalance
      };
    } catch (e) {
      return { ok: false, discountApplied: 0, error: "Network error" };
    }
  };


  // 🆕 Actually claims/redeems the customer's available LP against the current bill.
  const handleClaimReward = async () => {
    if (!UI_FEATURES.loyalty) return showSideNotification('Rewards are temporarily unavailable.');
    if (myLoyaltyPoints <= 0 || isRedeeming || redeemedDiscount > 0) return;
    setIsRedeeming(true);
    try {
      const res = await fetch(`${API_URL}/loyalty/redeem`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          phone: session.phone,
          pointsToRedeem: myLoyaltyPoints,
          tableNumber: tableId
        })
      });
      const data = await res.json();
      if (data.ok) {
        setRedeemedPoints(data.pointsRedeemed);
        setRedeemedDiscount(data.discountApplied);
        showSideNotification(`🎉 Redeemed ${data.pointsRedeemed} LP for ₹${data.discountApplied} off!`);
        fetchLoyaltyBalanceRef.current(); // refresh balance immediately, don't wait for a socket round trip
      } else {
        alert(data.error || "Could not redeem points right now.");
      }
    } catch (e) {
      alert("Network error while redeeming points.");
    } finally {
      setIsRedeeming(false);
    }
  };


  // 🎟️ Validates + applies a promo code against the current bill subtotal.
  // Server enforces one-time-per-customer usage, so this can't be reused
  // by the same phone number even if the code itself is still valid.
  const handleApplyPromo = async () => {
    if (!UI_FEATURES.promotions) return showSideNotification('Promotions are temporarily unavailable.');
    const trimmedCode = promoCodeInput.trim();
    if (!trimmedCode || isApplyingPromo || appliedPromo) return;
    if (!session.phone) {
      alert("Please log in to apply a promo code.");
      return;
    }
    setIsApplyingPromo(true);
    try {

      const res = await fetch(`${API_URL}/promos/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          phone: session.phone,
          code: trimmedCode,
          orderAmount: billSubtotal,
          tableNumber: tableId
        })
      });

      const data = await res.json();
      if (data.ok) {
        setAppliedPromo({ code: data.code, percent: data.percent, discountAmount: data.discountAmount });
        showSideNotification(`🎟️ Promo ${data.code} applied — ₹${data.discountAmount} off!`);
      } else {
        alert(data.error || "Could not apply this promo code.");
      }
    } catch (e) {
      alert("Network error while applying promo code.");
    } finally {
      setIsApplyingPromo(false);
    }
  };


  useEffect(() => {
    if (!sessionId) return;
    const saved = pendingOrder(`guest:${sessionId}`);
    if (saved) {
      setCart(Object.fromEntries(saved.body.items.map((item: any) => [item.id, item.quantity])));
      showSideNotification('Previous order not confirmed. Retry the restored cart to recover its result.');
    }
  }, [sessionId]);

  const placeOrder = async () => {
    if (cartItemCount === 0 || submitting || terminalClosed.current) return;
    const recovering = pendingOrder(`guest:${sessionId}`);
    if (!recovering && Object.keys(cart).some(id => !liveMenuData.some(i => i.id === id))) return showSideNotification('An item is no longer available. Update your cart.');
    setSubmitting(true);
    const itemsArray = Object.entries(cart).map(([id, qty]) => {
      const item = liveMenuData.find(i => i.id === id) || recovering?.body.items.find((i: any) => i.id === id);
      const rawPrice = typeof item?.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g, "")) : item?.price;
      return { id, name: item?.name || "", price: rawPrice, quantity: qty };
    });

    try {
      await submitOrder(`guest:${sessionId}`, {
        restaurantId, tableNumber: tableId, name: session.name, phone: session.phone,
        orderType: "dine-in", items: itemsArray, totalAmount: cartTotal, sessionId
      });
      setCart({});
      setActiveTab('tab-orders');
      showSideNotification("🛎️ Order sent to Kitchen...");
      fetchMyBill();
    } catch (err) {
      alert(err instanceof Error ? err.message + " Retry this order to recover its result." : "Order not confirmed. Retry this order to recover its result.");
    } finally { setSubmitting(false); }
  };

  const adjustQty = (id: string, delta: number) => {
    setCart(prev => {
      const newQty = (prev[id] || 0) + delta;
      const newCart = { ...prev };
      if (newQty <= 0) delete newCart[id];
      else newCart[id] = newQty;
      return newCart;
    });
  };

  const handleNotificationClick = () => {
    setNotification(p => {
      if (p.isResting && !p.text) return { text: "🍽️ Please place an order first.", isResting: false };
      return { ...p, isResting: !p.isResting };
    });
  };

  const cartItemCount = Object.values(cart).reduce((a, b) => a + b, 0);
  const cartTotal = Object.entries(cart).reduce((sum, [id, qty]) => {
    const item = liveMenuData.find(i => i.id === id);
    if (!item) return sum;
    const rawPrice = typeof item.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g, "")) : item.price;
    return sum + (rawPrice * qty);
  }, 0);

  const billSubtotal = placedOrders.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  // 🎟️ Combine LP redemption discount with any applied promo code discount
  const discount = redeemedDiscount + (appliedPromo ? (Number(appliedPromo.discountAmount) || 0) : 0);
  const billingMath = calculateDynamicTotal(billSubtotal, discount, billingConfig);
  // 🏦 LOYALTY LEDGER v2: Points are earned on the pre-tax, post-discount basis
  // (subtotal − redemption discount) — NOT the tax-inclusive grand total. This is
  // a live PREVIEW only; the actual freeze happens server-side at payment
  // confirmation via settleTableLoyaltyEarning() in server.js, so this number
  // should always match what the server will actually credit.
  const loyaltyEarnBasis = Math.max(0, billingMath.subtotal - billingMath.discount);
  const loyaltyPoints = calcLoyaltyPreviewPoints(loyaltyEarnBasis, earnRules);

  const filteredMenu = useMemo(() => {
    return liveMenuData.filter(item => {
      const itemDiet = getDietType(item.isVeg);
      if (dietFilter !== 'all' && itemDiet !== dietFilter) return false;
      if (searchQuery && !item.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [liveMenuData, dietFilter, searchQuery]);


  if (invalidQr) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: 'var(--bg-main)', color: 'var(--text-main)', textAlign: 'center', padding: '20px' }}>
        <div style={{ fontSize: '64px', marginBottom: '20px' }}>⚠️</div>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '10px', color: 'var(--accent-orange)' }}>Invalid QR Code</h1>
        <p style={{ color: 'var(--text-muted)' }}>Restaurant Not Found. Please scan a valid table QR code to view the menu.</p>
      </div>
    );
  }
  if (sessionEnded && !showPaymentModal) {
    const startNewSitting = () => {
      const qrToken = new URLSearchParams(window.location.search).get('t');
      if (qrToken) sessionStorage.removeItem(`reztro:qr:${qrToken}`);
      window.location.reload();
    };
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: 'var(--bg-main)', color: 'var(--text-main)', textAlign: 'center', padding: '20px' }}>
        <div style={{ fontSize: '64px', marginBottom: '20px' }}>🔄</div>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '10px', color: 'var(--accent-gold)' }}>{recoveredPayment ? 'Payment Successful!' : 'Session Ended'}</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>{recoveredPayment ?
          `Staff confirmed payment on ${new Date(recoveredPayment.paidAt).toLocaleString()}.` :
          "Your table's session has ended. Please rescan the QR code to start a new order."}</p>
        <button onClick={startNewSitting} style={{ background: 'var(--accent-gold)', color: '#000', border: 'none', padding: '14px 24px', borderRadius: '12px', fontWeight: 'bold', cursor: 'pointer' }}>
          {recoveredPayment ? 'Start a new sitting' : 'Rescan / Reload'}
        </button>
      </div>
    );
  }

  return (
    <div className={`menu-body ${!isLoggedIn ? 'menu-body--locked' : ''} ${cartItemCount > 0 ? 'cart-active' : ''}`} data-active-tab={activeTab} style={{ overflowX: 'clip' }}>

      <style>{`
        @keyframes slideUpDetailsModal {
          from { transform: translateY(100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes slideDownDetailsModal {
          from { transform: translateY(0); opacity: 1; }
          to { transform: translateY(100%); opacity: 0; }
        }
        .hide-scroll::-webkit-scrollbar {
          display: none;
        }
      `}</style>

      {/* Immersive Item Details Modal */}
      {viewingItemDetails && (
        <div
          className="login-overlay bottom-sheet-overlay is-open"
          style={{ display: 'flex', zIndex: 9999, alignItems: 'flex-end', padding: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDetailsModal();
          }}
        >
          <div className="bottom-sheet-card hide-scroll" style={{
            background: '#242426', width: '100%', maxWidth: '600px', height: '85dvh', margin: '0 auto',
            borderTopLeftRadius: '28px', borderTopRightRadius: '28px', overflowY: 'auto', display: 'flex', flexDirection: 'column', color: '#fff',
            scrollbarWidth: 'none', msOverflowStyle: 'none',
            animation: isClosingDetails ? 'slideDownDetailsModal 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards' : 'slideUpDetailsModal 0.4s cubic-bezier(0.16, 1, 0.3, 1)'
          }}>

            <div style={{ position: 'relative', width: '100%', height: '30vh', minHeight: '220px', flexShrink: 0 }}>
              {viewingItemDetails.modelUrl ? (
                <OptimizedVideoClip
                  src={viewingItemDetails.modelUrl}
                  displayWidth={800}
                  style={{
                    width: '100%',
                    height: '100%',
                    borderTopLeftRadius: '28px',
                    borderTopRightRadius: '28px',
                  }}
                />
              ) : (
                <OptimizedMenuImage
                  src={viewingItemDetails.imageUrl || viewingItemDetails.image || ''}
                  displayWidth={800}
                  style={{
                    width: '100%',
                    height: '100%',
                    borderTopLeftRadius: '28px',
                    borderTopRightRadius: '28px',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                />
              )}

              <button onClick={closeDetailsModal} style={{ position: 'absolute', top: '20px', right: '20px', background: 'rgba(24,24,26,0.5)', backdropFilter: 'blur(8px)', border: 'none', borderRadius: '50%', width: '38px', height: '38px', display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer', zIndex: 10 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>

            <div style={{ flex: 1, padding: '25px 24px', display: 'flex', flexDirection: 'column' }}>

              <h1 style={{ fontSize: '28px', margin: '0 0 25px', fontWeight: '900', letterSpacing: '-0.5px' }}>{viewingItemDetails.name}</h1>

              <div style={{ display: 'flex', background: '#18181A', borderRadius: '18px', padding: '6px', marginBottom: '25px' }}>
                <button
                  onClick={() => setActiveDetailTab('instructions')}
                  style={{ flex: 1, padding: '14px', borderRadius: '14px', background: activeDetailTab === 'instructions' ? '#2C2C2E' : 'transparent', color: activeDetailTab === 'instructions' ? '#fff' : '#888', border: 'none', fontWeight: 'bold', fontSize: '14px', cursor: 'pointer', transition: 'all 0.3s' }}
                >
                  📖 Description
                </button>






                <button
                  onClick={() => setActiveDetailTab('ingredients')}
                  style={{ flex: 1, padding: '14px', borderRadius: '14px', background: activeDetailTab === 'ingredients' ? '#2C2C2E' : 'transparent', color: activeDetailTab === 'ingredients' ? 'var(--accent-gold)' : '#888', border: 'none', fontWeight: 'bold', fontSize: '14px', cursor: 'pointer', transition: 'all 0.3s' }}
                >
                  🥗 Ingredients
                </button>
              </div>

              {activeDetailTab === 'ingredients' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <h3 style={{ margin: 0, fontSize: '18px', color: '#fff' }}>Ingredients</h3>
                    <span style={{ color: '#888', fontSize: '13px' }}>{viewingItemDetails.ingredients?.length || 0} items</span>
                  </div>
                  <div className="hide-scroll" style={{ display: 'flex', gap: '15px', overflowX: 'auto', paddingBottom: '10px', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                    {viewingItemDetails.ingredients && viewingItemDetails.ingredients.length > 0 ? (
                      viewingItemDetails.ingredients.map((ing: any, i: number) => (
                        <div key={i} style={{ background: '#18181A', borderRadius: '20px', padding: '15px 10px', minWidth: '95px', display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0, border: '1px solid #333' }}>
                          <div style={{ width: '50px', height: '50px', borderRadius: '50%', background: '#2C2C2E', display: 'grid', placeItems: 'center', fontSize: '22px', marginBottom: '12px' }}>🥘</div>
                          <div style={{ fontSize: '12px', fontWeight: 'bold', textAlign: 'center', marginBottom: '6px', color: '#eee' }}>{ing.name}</div>
                          <div style={{ fontSize: '11px', color: 'var(--accent-gold)', fontWeight: 'bold' }}>{ing.weight}</div>
                        </div>
                      ))
                    ) : (
                      <p style={{ color: '#888', fontSize: '14px', fontStyle: 'italic' }}>No specific ingredients listed by the chef.</p>
                    )}
                  </div>
                </div>
              )}

              {activeDetailTab === 'instructions' && (
                <div>
                  <h3 style={{ margin: '0 0 15px', fontSize: '18px', color: '#fff' }}>Dish Details</h3>
                  <p style={{ color: '#bbb', fontSize: '14px', lineHeight: '1.7' }}>
                    {viewingItemDetails.description || "No description provided for this item."}
                  </p>
                  {viewingItemDetails.weight && (
                    <p style={{ color: '#bbb', fontSize: '14px', marginTop: '15px', background: '#18181A', padding: '12px', borderRadius: '10px', display: 'inline-block' }}><strong>Serving Weight:</strong> {viewingItemDetails.weight}</p>
                  )}
                </div>
              )}

              <div style={{ marginTop: 'auto', paddingTop: '30px', paddingBottom: '10px' }}>
                <button
                  onClick={() => {
                    adjustQty(viewingItemDetails.id, 1);
                    showSideNotification(`Added ${viewingItemDetails.name} to cart`);
                    closeDetailsModal();
                  }}
                  style={{ width: '100%', padding: '18px', background: 'var(--accent-gold)', color: '#000', border: 'none', borderRadius: '16px', fontSize: '16px', fontWeight: '900', boxShadow: '0 8px 25px rgba(255, 183, 3, 0.3)', cursor: 'pointer', transition: 'transform 0.2s' }}
                >
                  Add to Cart • ₹{typeof viewingItemDetails.price === 'string' ? parseFloat(viewingItemDetails.price.replace(/[^0-9.-]+/g, "")) : viewingItemDetails.price}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div id="sideNotificationDock" ref={notificationRef} className={`side-dock-notification ${notification.isResting ? 'is-resting' : ''}`} onClick={handleNotificationClick}>
        <span className="dock-content">{notification.text}</span>
      </div>

      {!isLoggedIn && (
        <div className="login-overlay bottom-sheet-overlay is-open" style={{ display: 'flex' }}>
          <div className="bottom-sheet-card">
            <div className="bottom-sheet-header">
              <div className="bs-logo-placeholder">NPHA</div>
              <h2 id="loginModalTitle" style={{ color: 'white', margin: '0 0 5px', fontSize: '24px' }}>Join your table</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>Table: {tableId}</p>
            </div>
            <div className="bottom-sheet-body">
              <form onSubmit={handleLogin} className="login-modal__step is-active">
                <label className="bs-label">Name</label>
                <input required className="bs-input" type="text" placeholder="e.g. Akshay" value={session.name} onChange={e => setSession({ ...session, name: e.target.value })} />
                <div style={{ height: '1.2rem' }}></div>
                <label className="bs-label">Phone number</label>
                <input required className="bs-input" type="tel" placeholder="+91 555 123 4567" value={session.phone} onChange={e => setSession({ ...session, phone: e.target.value })} />
                <div style={{ marginTop: '25px' }}>
                  <button type="submit" disabled={contactPending || !sessionId} className="bs-submit-btn">Start ordering</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}



      <div className="app-container">

        <header className="app-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="app-header__left">
            <div className="app-brand">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
              SaaS POS Tech
            </div>
            <div className="app-venue">Table {tableId}</div>
          </div>

          <div
            title={isConnected ? "Live & Synced" : "Offline"}
            style={{
              width: '10px', height: '10px', marginRight: '15px', borderRadius: '50%',
              backgroundColor: isConnected ? 'var(--veg-green)' : 'var(--non-veg-red)',
              boxShadow: `0 0 8px ${isConnected ? 'var(--veg-green)' : 'var(--non-veg-red)'}`, flexShrink: 0
            }}
          ></div>
        </header>

        {activeTab !== 'tab-profile' && activeTab !== 'tab-offers' && (
          <div id="commonOrderingHeader">
            {liveBanners.length > 0 && (
              <div ref={bannerRef} className="banner-carousel-container" style={{ overflowX: 'auto', scrollBehavior: 'smooth', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', paddingBottom: '10px' }}>
                <div className="banner-track" style={{ gap: '15px' }}>
                  {liveBanners.map(banner => (
                    <div
                      key={banner.id}
                      className="banner-slide"
                      style={{
                        backgroundImage: `url('${banner.image}')`,
                        flexShrink: 0,
                        scrollSnapAlign: 'start',
                        cursor: banner.linkedItemId ? 'pointer' : 'default'
                      }}
                      onClick={() => {
                        if (banner.linkedItemId) {
                          const linkedItem = liveMenuData.find(i => i.id === banner.linkedItemId);
                          if (linkedItem) {
                            setViewingItemDetails(linkedItem);
                          }
                        }
                      }}
                    ></div>
                  ))}
                </div>
              </div>
            )}

            <div className="mobile-toolbar mobile-only" style={{ paddingBottom: '10px' }}>
              <div className="category-scroll">
                <a href="#" className="cat-item active" style={{ flexShrink: 0 }} onClick={(e) => { e.preventDefault(); setActiveTab('tab-home'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                  <div className="cat-icon">🔥</div><span>Popular</span>
                </a>

                {liveCategories.map(cat => (
                  <a href={`#cat-${cat.id}`} key={cat.id} className="cat-item" style={{ flexShrink: 0 }} onClick={(e) => {
                    e.preventDefault();
                    setActiveTab('tab-home');
                    setTimeout(() => {
                      const target = document.getElementById(`cat-${cat.id}`);
                      if (target) target.scrollIntoView({ behavior: 'smooth' });
                    }, 50);
                  }}>
                    <div className="cat-icon" style={{ fontSize: '20px' }}>🍽️</div><span>{cat.name}</span>
                  </a>
                ))}
              </div>

              <div className="search-bar" style={{ marginBottom: 0 }}>
                <div className="search-wrapper">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#888" strokeWidth="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                  <input type="text" placeholder="Search any recipe" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                </div>
                <div className="diet-toggles">
                  <button className={`diet-toggle veg ${dietFilter === 'veg' ? 'active' : ''}`} onClick={() => setDietFilter(dietFilter === 'veg' ? 'all' : 'veg')}><span className="indicator"></span>Veg</button>
                  <button className={`diet-toggle non-veg ${dietFilter === 'non-veg' ? 'active' : ''}`} onClick={() => setDietFilter(dietFilter === 'non-veg' ? 'all' : 'non-veg')}><span className="indicator"></span>Non-veg</button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="desktop-layout">
          <div className="main-content">

            {/* TAB: MENU */}
            <section id="tab-home" className="app-tab" style={{ display: activeTab === 'tab-home' ? 'block' : 'none' }}>
              <main className="menu-main">
                {liveCategories.map(category => {
                  const catItems = filteredMenu.filter(i => i.category === category.id);
                  if (catItems.length === 0) return null;

                  return (
                    <section key={category.id} className="menu-section" id={`cat-${category.id}`}>
                      <h2 style={{ fontSize: '1.5rem', marginBottom: '15px', color: 'var(--accent-gold)', paddingTop: '20px' }}>{category.name}</h2>
                      <div className="menu-grid">
                        {catItems.map(item => {
                          const rawPrice = typeof item.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g, "")) : item.price;
                          return (
                            <article key={item.id} className="menu-card" id={`menu-item-${item.id}`}>
                              {!item.inStock ? (
                                <>
                                  <OptimizedMenuImage
                                    src={item.imageUrl || item.image || ''}
                                    displayWidth={400}
                                    className="menu-card__image"
                                    style={{ filter: 'grayscale(100%)', opacity: 0.6 }}
                                  />
                                  <h3 className="menu-card__name" style={{ opacity: 0.6 }}>{item.name}</h3>
                                  <div className="menu-card__stars" style={{ opacity: 0.6 }}>★★★★★</div>
                                  <div className="menu-card__meta-row" style={{ opacity: 0.6 }}>

                                    <div title={item.isVeg ? 'Veg' : 'Non-Veg'} style={{ width: '12px', height: '12px', border: `2px solid var(--${item.isVeg ? 'veg-green' : 'non-veg-red'})`, borderRadius: '3px', display: 'grid', placeItems: 'center' }}>
                                      <div style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: `var(--${item.isVeg ? 'veg-green' : 'non-veg-red'})` }}></div>
                                    </div>

                                    <div className="menu-card__divider"></div>
                                    <span className="menu-card__price">₹{rawPrice}</span>
                                  </div>
                                  <div className="card-actions">
                                    <button type="button" className="btn-action" style={{ background: '#333', color: '#888', border: 'none', cursor: 'not-allowed', width: '100%', borderRadius: '10px', fontWeight: 'bold' }} disabled>Out of Stock</button>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <OptimizedMenuImage
                                    src={item.imageUrl || item.image || ''}
                                    displayWidth={400}
                                    className={`menu-card__image${item.modelUrl ? ' menu-card__has-video' : ''}`}
                                    onClick={() => setViewingItemDetails(item)}
                                  />
                                  {/* Video badge pill — only shown when item has a clip */}
                                  {item.modelUrl && (
                                    <div className="menu-card__video-badge">▶ Clip</div>
                                  )}
                                  <h3
                                    className="menu-card__name"
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => setViewingItemDetails(item)}
                                  >
                                    {item.name}
                                  </h3>
                                  <div className="menu-card__stars">★★★★★</div>
                                  <div className="menu-card__meta-row">

                                    <div title={item.isVeg ? 'Veg' : 'Non-Veg'} style={{ width: '12px', height: '12px', border: `2px solid var(--${item.isVeg ? 'veg-green' : 'non-veg-red'})`, borderRadius: '3px', display: 'grid', placeItems: 'center' }}>
                                      <div style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: `var(--${item.isVeg ? 'veg-green' : 'non-veg-red'})` }}></div>
                                    </div>

                                    <div className="menu-card__divider"></div>
                                    <span className="menu-card__price">₹{rawPrice}</span>
                                  </div>
                                  <div className="card-actions">
                                    {cart[item.id] ? (
                                      <div className="quantity-selector-wrapper" style={{ width: '100%' }}>
                                        <button type="button" className="btn-qty-adjust decrement" onClick={() => adjustQty(item.id, -1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg></button>
                                        <span className="quantity-display">{cart[item.id]}</span>
                                        <button type="button" className="btn-qty-adjust increment" onClick={() => adjustQty(item.id, 1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg></button>
                                      </div>
                                    ) : (
                                      <button type="button" className="btn-action btn-add" onClick={() => adjustQty(item.id, 1)}>Add to cart</button>
                                    )}
                                  </div>
                                </>
                              )}
                            </article>
                          )
                        })}
                      </div>
                    </section>
                  );
                })}
              </main>
            </section>

            {/* 🚀 NEW TAB: OFFERS */}
            <section id="tab-offers" className="app-tab" style={{ display: activeTab === 'tab-offers' ? 'block' : 'none' }}>
              {!UI_FEATURES.promotions && !UI_FEATURES.loyalty && <p role="status">Offers and rewards are currently unavailable.</p>}



              {/* Loyalty Explanation Box */}
              <div style={{ background: 'linear-gradient(135deg, var(--accent-gold), #ff8c00)', borderRadius: '16px', padding: '20px', color: '#000', marginBottom: '20px' }}>
                <h2 style={{ margin: '0 0 10px', fontSize: '18px', fontWeight: 900 }}>Loyalty Program</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', fontWeight: 700 }}>
                  <div>💰 Spend ₹{earnRules[0]?.spend || '-'} = Earn {earnRules[0]?.points || '-'} LP</div>
                  <div>🎁 Redeem {redeemRules[0]?.points || '-'} LP = Get ₹{redeemRules[0]?.discount || '-'} Off</div>
                </div>
              </div>

              {/* Segmented Toggle for Rewards vs Promo Codes */}
              <div style={{ display: 'flex', background: 'var(--bg-input)', borderRadius: '12px', padding: '4px', marginBottom: '20px' }}>
                <button onClick={() => setOfferSubTab('rewards')} style={{ flex: 1, padding: '10px', borderRadius: '10px', background: offerSubTab === 'rewards' ? 'var(--bg-card)' : 'transparent', color: offerSubTab === 'rewards' ? 'var(--accent-gold)' : 'var(--text-muted)', border: 'none', fontWeight: 800, fontSize: '14px' }}>Reward Store</button>
                <button onClick={() => setOfferSubTab('promos')} style={{ flex: 1, padding: '10px', borderRadius: '10px', background: offerSubTab === 'promos' ? 'var(--bg-card)' : 'transparent', color: offerSubTab === 'promos' ? 'var(--accent-gold)' : 'var(--text-muted)', border: 'none', fontWeight: 800, fontSize: '14px' }}>Promo Codes</button>
              </div>

              {/* REWARD STORE SECTION */}
              {offerSubTab === 'rewards' && (() => {
                // Pre-filter: only rules where item exists AND reward is not expired
                const activeRules = unlockRules.filter(rule => {
                  const item = liveMenuData.find(i => i.id === rule.itemId);
                  if (!item) return false;
                  const startDate = rule.scheduledDate
                    ? new Date(rule.scheduledDate)
                    : rule.createdTimestamp
                      ? new Date(rule.createdTimestamp)
                      : null;
                  const expired = startDate
                    ? new Date() > new Date(startDate.getTime() + rule.validity * 24 * 60 * 60 * 1000)
                    : false;
                  return !expired;
                });

                return (
                  <div className="menu-grid">
                    {activeRules.map((rule, idx) => {
                      const item = liveMenuData.find(i => i.id === rule.itemId)!;
                      return (
                        <article className="menu-card" key={idx}>
                          <OptimizedMenuImage
                            src={item.imageUrl || item.image || ''}
                            displayWidth={400}
                            className="menu-card__image"
                          />
                          <h3 className="menu-card__name">{item.name}</h3>

                          {/* 🚀 FIXED: Wrapped in meta-row to fix alignment and push buttons down */}
                          <div className="menu-card__meta-row" style={{ flexDirection: 'column', gap: '2px', opacity: 1 }}>
                            <span style={{ color: 'var(--accent-gold)', fontSize: '16px', fontWeight: 900 }}>{rule.points} LP</span>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 'bold', textTransform: 'uppercase' }}>
                              Valid: {rule.validity} Days
                            </span>
                          </div>

                          <div className="card-actions">
                            {cart[item.id] ? (
                              <div className="quantity-selector-wrapper" style={{ width: '100%' }}>
                                <button type="button" className="btn-qty-adjust decrement" onClick={() => adjustQty(item.id, -1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg></button>
                                <span className="quantity-display">{cart[item.id]}</span>
                                <button type="button" className="btn-qty-adjust increment" onClick={() => adjustQty(item.id, 1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg></button>
                              </div>
                            ) : (
                              <button type="button" className="btn-action btn-add" onClick={() => adjustQty(item.id, 1)}>Unlock</button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                    {/* Covers: no rules at all, OR all rules expired, OR all items missing */}
                    {activeRules.length === 0 && (
                      <p style={{ color: 'var(--text-muted)', fontSize: '13px', gridColumn: '1 / -1', textAlign: 'center' }}>
                        No rewards available to unlock yet.
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* PROMO CODES SECTION */}
              {offerSubTab === 'promos' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                  {promos.map(p => {
                    const expired = isExpired(p.scheduledDate);
                    return (
                      <div className="promo-code-card" key={p.id} style={{ opacity: expired ? 0.55 : 1 }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '18px', fontWeight: 900, color: 'var(--accent-gold)', letterSpacing: '1px', textTransform: 'uppercase' }}>{p.code}</span>
                            {expired && <span style={{ fontSize: '10px', background: '#fee2e2', color: '#ef4444', padding: '2px 6px', borderRadius: '4px', fontWeight: 800 }}>EXPIRED</span>}
                          </div>
                          <div style={{ fontSize: '13px', color: 'var(--text-main)', marginTop: '4px', fontWeight: 'bold' }}>{p.percent}% OFF</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>Min Order: ₹{p.minOrder}</div>
                          {p.scheduledDate && (
                            <div style={{ fontSize: '10px', color: 'var(--non-veg-red)', marginTop: '6px', fontWeight: 'bold' }}>Expires: {new Date(p.scheduledDate).toLocaleDateString()}</div>
                          )}
                        </div>
                        <button
                          onClick={() => {
                            if (expired) return;
                            // ✅ FIX: clipboard writes can silently fail (insecure context,
                            // permissions denied, older browsers) — previously there was no
                            // .catch and no fallback, so a failure looked like "nothing happened".
                            const fallbackCopy = () => {
                              const tempInput = document.createElement('textarea');
                              tempInput.value = p.code;
                              tempInput.style.position = 'fixed';
                              tempInput.style.opacity = '0';
                              document.body.appendChild(tempInput);
                              tempInput.select();
                              try {
                                document.execCommand('copy');
                                showSideNotification(`Code ${p.code} copied!`);
                              } catch {
                                showSideNotification(`Copy failed — code is ${p.code}`);
                              }
                              document.body.removeChild(tempInput);
                            };
                            if (navigator.clipboard && navigator.clipboard.writeText) {
                              navigator.clipboard.writeText(p.code)
                                .then(() => showSideNotification(`Code ${p.code} copied!`))
                                .catch(fallbackCopy);
                            } else {
                              fallbackCopy();
                            }
                          }}
                          disabled={expired}
                          style={{ background: 'var(--bg-input)', border: '1px solid var(--border)', color: expired ? '#666' : '#fff', padding: '10px 15px', borderRadius: '8px', fontWeight: 700, cursor: expired ? 'not-allowed' : 'pointer', opacity: expired ? 0.5 : 1 }}
                        >
                          {expired ? 'Expired' : 'Copy'}
                        </button>
                      </div>
                    );
                  })}
                  {promos.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: '13px', textAlign: 'center' }}>No active promo codes right now.</p>}
                </div>
              )}
            </section>

            {/* TAB: ORDERS / BILLING */}
            <section id="tab-orders" className="app-tab" style={{ display: activeTab === 'tab-orders' ? 'block' : 'none' }}>

              {cartItemCount === 0 && placedOrders.length === 0 && (
                <div style={{ background: 'var(--bg-card)', borderRadius: '20px', padding: '40px 20px', border: '1px solid var(--border)', textAlign: 'center', marginTop: '20px' }}>
                  <div style={{ fontSize: '50px', marginBottom: '15px' }}>🍽️</div>
                  <h3 style={{ margin: '0 0 5px', fontSize: '1.3rem', color: 'var(--text-main)' }}>No orders yet</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '13px', margin: 0 }}>Browse the menu to start adding items.</p>
                </div>
              )}

              <div id="unplacedCartSection" style={{ background: 'var(--bg-card)', borderRadius: '20px', padding: '20px', border: '1px solid var(--border)', marginBottom: '25px', display: cartItemCount > 0 ? 'block' : 'none', marginTop: '20px' }}>
                <h3 style={{ margin: '0 0 15px', fontSize: '1.1rem', color: 'var(--accent-gold)' }}>Current Order</h3>
                <div className="scrollable-list">
                  <ul className="cart__list" style={{ marginBottom: 0 }}>
                    {Object.entries(cart).map(([id, qty]) => {
                      const item = liveMenuData.find(i => i.id === id);
                      if (!item) return null;
                      const rawPrice = typeof item.price === 'string' ? parseFloat(item.price.replace(/[^0-9.-]+/g, "")) : item.price;
                      return (
                        <li key={id} className="cart__item">
                          <div className="cart__item-main">
                            <div className="cart__item-name" style={{ fontSize: '14px', marginBottom: '2px' }}>{item.name}</div>
                            <div className="cart__item-meta" style={{ color: 'var(--text-muted)', fontSize: '12px' }}>₹{rawPrice * qty}</div>
                          </div>
                          <div className="cart__item-actions">
                            <div className="quantity-selector-wrapper" style={{ width: '80px', height: '28px' }}>
                              <button className="btn-qty-adjust decrement" onClick={() => adjustQty(item.id, -1)}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg></button>
                              <span className="quantity-display">{qty}</span>
                              <button className="btn-qty-adjust increment" onClick={() => adjustQty(item.id, 1)}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg></button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <button type="button" className="btn btn--primary" disabled={submitting || sessionEnded} onClick={placeOrder} style={{ marginTop: '20px' }}>Place Order</button>
              </div>

              <div id="placedOrdersSection" style={{ background: 'var(--bg-card)', borderRadius: '20px', padding: '20px', border: '1px solid var(--border)', marginBottom: '25px', display: placedOrders.length > 0 ? 'block' : 'none', marginTop: '20px', position: 'relative' }}>

                <h3 style={{ margin: '0 0 20px', fontSize: '1.2rem', fontWeight: 800 }}>Your Orders (Bill)</h3>

                <div className="bill-items-list" style={{ marginBottom: '25px' }}>
                  {placedOrders.map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <div>
                        <div style={{ fontWeight: 'bold', fontSize: '14px', color: 'var(--text-main)' }}>{item.name}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '4px' }}>{item.quantity}x ₹{item.price.toFixed(2)}</div>
                      </div>
                      <div style={{ fontWeight: 'bold', color: 'var(--accent-gold)' }}>₹{(item.price * item.quantity).toFixed(2)}</div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                  <input
                    type="text"
                    placeholder="ENTER PROMO CODE"
                    value={appliedPromo ? appliedPromo.code : promoCodeInput}
                    onChange={(e) => setPromoCodeInput(e.target.value)}
                    disabled={!UI_FEATURES.promotions || !!appliedPromo || isApplyingPromo}
                    style={{ flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)', padding: '14px 15px', borderRadius: '10px', color: 'white', textTransform: 'uppercase', fontSize: '12px', outline: 'none', opacity: appliedPromo ? 0.6 : 1 }}
                  />
                  <button
                    onClick={handleApplyPromo}
                    disabled={!UI_FEATURES.promotions || !!appliedPromo || isApplyingPromo || !promoCodeInput.trim()}
                    style={{ background: '#fff', color: '#000', border: 'none', padding: '0 20px', borderRadius: '10px', fontWeight: 'bold', cursor: (appliedPromo || isApplyingPromo || !promoCodeInput.trim()) ? 'not-allowed' : 'pointer', opacity: (appliedPromo || isApplyingPromo) ? 0.6 : 1 }}
                  >
                    {!UI_FEATURES.promotions ? 'Unavailable' : appliedPromo ? 'Applied ✓' : isApplyingPromo ? 'Applying...' : 'Apply'}
                  </button>
                </div>

                <div style={{ background: 'rgba(157, 78, 221, 0.15)', border: '1px dashed var(--accent-purple)', padding: '15px', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
                  <div>
                    <div style={{ color: 'var(--accent-purple)', fontWeight: 'bold', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '5px' }}>{UI_FEATURES.loyalty ? '🎁 Reward Unlocked!' : 'Rewards unavailable'}</div>
                    {/* 🚀 FIXED: Dynamic LP injection for billing tab */}
                    {/* 🆕 Shows the claimed state once redemption succeeds */}
                    <div style={{ color: 'var(--text-muted)', fontSize: '11px', marginTop: '4px' }}>
                      {redeemedDiscount > 0
                        ? `✅ ${redeemedPoints} LP redeemed — ₹${redeemedDiscount} off applied!`
                        : UI_FEATURES.loyalty ? `You have ${myLoyaltyPoints} LP available to redeem.` : 'Rewards are currently unavailable.'}
                    </div>
                  </div>
                  <button
                    onClick={handleClaimReward}
                    disabled={!UI_FEATURES.loyalty || isRedeeming || myLoyaltyPoints <= 0 || redeemedDiscount > 0}
                    style={{
                      background: 'var(--accent-purple)', color: 'white', border: 'none', padding: '8px 15px',
                      borderRadius: '8px', fontWeight: 'bold', fontSize: '12px',
                      cursor: (isRedeeming || myLoyaltyPoints <= 0 || redeemedDiscount > 0) ? 'not-allowed' : 'pointer',
                      opacity: (isRedeeming || myLoyaltyPoints <= 0 || redeemedDiscount > 0) ? 0.6 : 1
                    }}
                  >
                    {redeemedDiscount > 0 ? 'Claimed ✓' : isRedeeming ? 'Claiming...' : 'Claim'}
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '14px', color: 'var(--text-muted)' }}>
                  <span>Subtotal</span>
                  <span>₹{billingMath.subtotal.toFixed(2)}</span>
                </div>
                {billingMath.discount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '14px', color: 'var(--veg-green)', fontWeight: 'bold' }}>
                    <span>Discount</span>
                    <span>-₹{billingMath.discount.toFixed(2)}</span>
                  </div>
                )}
                {billingMath.taxesAndFees > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', fontSize: '14px', color: 'var(--text-muted)' }}>
                    <span>Taxes &amp; Fees</span>
                    <span>₹{billingMath.taxesAndFees.toFixed(2)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', fontSize: '20px', fontWeight: 900, borderTop: '1px solid var(--border)', paddingTop: '20px', color: 'var(--text-main)' }}>
                  <span>Estimated total</span>
                  <span>₹{billingMath.finalTotal.toFixed(2)}</span>
                </div>

                <div style={{ textAlign: 'center', color: 'var(--accent-gold)', fontSize: '12px', fontWeight: 'bold', marginBottom: '20px' }}>
                  {UI_FEATURES.loyalty ? `You will earn ${loyaltyPoints} loyalty pts!` : 'Rewards are currently unavailable.'}
                </div>

                <button type="button" className="btn btn--primary" style={{ background: 'var(--veg-green)', color: 'white', fontSize: '16px', padding: '16px' }} onClick={() => setShowPaymentModal(true)}>
                  Pay Now
                </button>
                <div style={{ textAlign: 'center', marginTop: '12px' }}>
                  <a href="#" onClick={async (e) => {
                    e.preventDefault();
                    if (isGeneratingPdf) return;
                    setIsGeneratingPdf(true);

                    // Match the receipt's own native width (defined in InvoicePreview.css
                    // as .bt-receipt-paper { width: 340px }). Forcing a different width here
                    // (e.g. 302px) without updating that CSS is what was causing the
                    // logo/QR misalignment, since several elements use % -based offsets
                    // tuned for 340px.
                    const TARGET_WIDTH = 340;

                    try {
                      // ✅ FIX: html2pdf was never guaranteed to be loaded — load it on demand
                      //    instead of silently failing/alerting forever.
                      if (!(window as any).html2pdf) {
                        await new Promise<void>((resolve, reject) => {
                          const existing = document.querySelector('script[data-html2pdf]');
                          if (existing) {
                            existing.addEventListener('load', () => resolve());
                            existing.addEventListener('error', () => reject(new Error('html2pdf failed to load')));
                            return;
                          }
                          const script = document.createElement('script');
                          script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
                          script.setAttribute('data-html2pdf', 'true');
                          script.onload = () => resolve();
                          script.onerror = () => reject(new Error('html2pdf failed to load'));
                          document.body.appendChild(script);
                        });
                      }

                      const element = document.getElementById('hidden-invoice-preview');
                      if (!element || !(window as any).html2pdf) {
                        alert("PDF generation is not ready yet. Please try again in a moment.");
                        return;
                      }

                      // ✅ FIX: wait for images to actually finish (not just "complete", which is
                      //    also true for broken/CORS-blocked images) with a hard timeout fallback
                      //    so a stuck image can't hang the whole download forever.
                      const imgs = Array.from(element.querySelectorAll('img'));
                      await Promise.all(imgs.map(img => {
                        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
                        return new Promise(resolve => {
                          img.onload = () => resolve(null);
                          img.onerror = () => resolve(null);
                          setTimeout(() => resolve(null), 4000);
                        });
                      }));

                      element.style.width = `${TARGET_WIDTH}px`;
                      element.style.maxWidth = `${TARGET_WIDTH}px`;
                      element.style.margin = '0';
                      element.style.padding = '8px';
                      element.style.boxSizing = 'border-box';
                      element.style.background = '#ffffff';
                      element.style.color = '#000000';
                      // ✅ FIX: the wrapper around this element is positioned off-screen
                      //    (top: -9999px) for capture purposes; bring this node's own
                      //    positioning back to normal so html2canvas measures it correctly.
                      element.style.position = 'relative';
                      element.style.top = '0';
                      element.style.left = '0';

                      // ✅ FIX: double rAF instead of a flat setTimeout — waits for the browser
                      //    to actually flush layout/paint before measuring height, which is more
                      //    reliable across devices than a fixed 250ms guess.
                      await new Promise(r => requestAnimationFrame(() => r(null)));
                      await new Promise(r => requestAnimationFrame(() => r(null)));

                      const pageHeight = element.scrollHeight + 20;

                      const opt = {
                        margin: 0,
                        filename: `Invoice-${tableId}.pdf`,
                        image: { type: 'jpeg', quality: 1 },
                        html2canvas: {
                          scale: 2,
                          useCORS: true,
                          backgroundColor: '#ffffff',
                          windowWidth: TARGET_WIDTH,
                          width: TARGET_WIDTH,
                          logging: false,
                        },
                        jsPDF: {
                          unit: 'px',
                          hotfixes: ['px_scaling'],
                          format: [TARGET_WIDTH, pageHeight],
                          orientation: 'portrait'
                        }
                      };
                      await (window as any).html2pdf().set(opt).from(element).save();
                    } catch (err) {
                      console.error("PDF generation failed:", err);
                      alert("Could not generate the bill. Please try again.");
                    } finally {
                      setIsGeneratingPdf(false);
                      // ✅ FIX: previously the element was left at opacity 0.01 with mutated
                      //    width/padding/position after generation, so a second attempt started
                      //    from a half-broken state. Reset it back to its original inline styles.
                      const el = document.getElementById('hidden-invoice-preview');
                      if (el) {
                        el.style.width = '';
                        el.style.maxWidth = '';
                        el.style.margin = '';
                        el.style.padding = '';
                        el.style.boxSizing = '';
                        el.style.background = '';
                        el.style.color = '';
                        el.style.position = '';
                        el.style.top = '';
                        el.style.left = '';
                      }
                    }
                  }} style={{ color: 'var(--accent-gold)', fontSize: '12px', textDecoration: 'underline' }}>
                    {isGeneratingPdf ? 'Generating PDF...' : 'View detailed bill'}
                  </a>
                </div>
              </div>
            </section>

            {/* TAB: PROFILE */}
            <section id="tab-profile" className="app-tab" style={{ display: activeTab === 'tab-profile' ? 'block' : 'none' }}>
              <div className="profile-header" style={{ display: 'flex', alignItems: 'center', gap: '15px', background: 'var(--bg-card)', border: '1px solid var(--border)', padding: '15px', borderRadius: '16px', marginTop: '10px', marginBottom: '20px' }}>
                <div style={{ width: '55px', height: '55px', borderRadius: '50%', background: 'var(--bg-input)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                </div>
                <div>
                  <h2 style={{ fontSize: '18px', margin: '0 0 2px' }}>{session.name || 'Guest'}</h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: '12px', margin: 0 }}>{session.phone || 'No phone provided'}</p>
                </div>
              </div>

              <div style={{ background: 'linear-gradient(135deg, var(--accent-gold), #ff8c00)', borderRadius: '16px', padding: '15px 20px', color: 'white', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 15px rgba(255, 140, 0, 0.2)' }}>
                <div>
                  <h3 style={{ margin: '0 0 2px', fontSize: '14px', color: 'white', opacity: 0.9 }}>{UI_FEATURES.loyalty ? 'My Rewards' : 'Rewards unavailable'}</h3>
                  {/* 🚀 FIXED: Dynamic LP Injection */}
                  <p style={{ margin: 0, fontSize: '24px', fontWeight: 800 }}>{myLoyaltyPoints} <span style={{ fontSize: '12px', fontWeight: 600, opacity: 0.8 }}>pts</span></p>
                </div>
                <div style={{ fontSize: '2rem', opacity: 0.8 }}>🎁</div>
              </div>

              <div className="profile-links" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button onClick={() => { void logout().then(() => { sessionStorage.removeItem(`reztro:guest:${sessionId}:profile`); localStorage.removeItem(`reztro:cart:${sessionId}`); setSessionEnded(true); }).catch(() => showSideNotification('Logout was not confirmed. Please retry.')); }} style={{ background: 'transparent', border: '1px solid var(--non-veg-red)', padding: '16px 15px', borderRadius: '12px', color: 'var(--non-veg-red)', textAlign: 'center', fontSize: '14px', fontWeight: 'bold', cursor: 'pointer', marginTop: '15px' }}>
                  Log Out
                </button>
              </div>
            </section>

          </div>
        </div>

        {/* HIDDEN INVOICE FOR PDF GENERATION */}
        {/* <div style={{ position: 'fixed', top: 0, left: '-9999px', width: '302px', background: '#fff', zIndex: -9999, pointerEvents: 'none', boxSizing: 'border-box', overflow: 'hidden' }}> */}
        <div style={{ position: 'absolute', top: '-9999px', left: 0, width: '302px', background: '#fff', zIndex: -1, pointerEvents: 'none', boxSizing: 'border-box' }}>
          <InvoicePreview
            id="hidden-invoice-preview"
            config={billingConfig || { taxSettings: { gstMode: 'exclusive', defaultGstRate: 5 }, extraCharges: { packingFee: 0, deliveryFee: 0 }, header: {}, footer: {} }}
            orderData={{
              items: placedOrders.map(item => ({ name: item.name, qty: item.quantity, rate: item.price })),
              orderNumber: "CUST-APP",
              tableNumber: tableId
            }}
          />
        </div>

        {showPaymentModal && (
          <PaymentModal
            restaurantId={restaurantId}
            sessionId={sessionId || ''}
            sessionClosed={sessionEnded}
            activeOrderIds={activeOrderIds}
            tableNumber={tableId}
            items={placedOrders}
            onClose={() => setShowPaymentModal(false)}
            onSuccess={() => {
              terminalClosed.current = true;
              setSessionEnded(true);
              setCart({});
              // Keep the existing receipt/items mounted for final confirmation.
            }}
            socketRef={socketRef}
          />
        )}

        <div className={`floating-cart-widget ${cartItemCount > 0 ? 'is-visible' : ''}`} onClick={() => setActiveTab('tab-orders')}>
          <div className="floating-cart__info"><span className="floating-cart__title">CART</span><span className="floating-cart__count">{cartItemCount} ITEMS</span></div>
          <div className="floating-cart__images">
            {Object.keys(cart).slice(0, 3).map(id => {
              const item = liveMenuData.find(i => i.id === id);
              return item ? <div key={id} className="floating-cart__img" style={{ backgroundImage: `url('${item.imageUrl || item.image}')` }}></div> : null;
            })}
          </div>
          <div className="floating-cart__arrow">
            <span style={{ fontWeight: 800, fontSize: '0.9rem', marginRight: '5px' }}>View</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
          </div>
        </div>

        <button className="call-waiter-btn" onClick={() => {
          if (!terminalClosed.current && sendCommand(socketRef.current, 'waiter_call', { restaurantId, tableNumber: tableId, sessionId })) showSideNotification('Assistance request sent. Please wait for staff.');
        }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
        </button>

        <nav className="bottom-nav mobile-only">
          {/* 🚀 FIXED: Transform uses 4 states (0%, 100%, 200%, 300%) for the 4 tabs */}
          <div className="nav-indicator-wrapper" style={{ transform: `translateX(${activeTab === 'tab-home' ? '0%' : activeTab === 'tab-offers' ? '100%' : activeTab === 'tab-orders' ? '200%' : '300%'})` }}>
            <div className="nav-indicator-circle"></div>
          </div>

          <a href="#" className={`nav-item ${activeTab === 'tab-home' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); setActiveTab('tab-home'); }}>
            <span className="nav-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg></span>
          </a>
          {/* 🚀 NEW: OFFERS TAB */}
          <a href="#" className={`nav-item ${activeTab === 'tab-offers' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); setActiveTab('tab-offers'); }}>
            <span className="nav-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg></span>
          </a>
          <a href="#" className={`nav-item ${activeTab === 'tab-orders' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); setActiveTab('tab-orders'); }}>
            <span className="nav-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg></span>
          </a>
          <a href="#" className={`nav-item ${activeTab === 'tab-profile' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); setActiveTab('tab-profile'); }}>
            <span className="nav-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg></span>
          </a>
        </nav>

      </div>
    </div>
  );
}
