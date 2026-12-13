import { apiFetch as fetch } from '../../../../utils/apiFetch';
import React, { useState, useEffect } from 'react';
import { Tag, Gift, Image as ImageIcon, MessageCircle, Trash2, Plus } from 'lucide-react';
import { collection, query, where, onSnapshot, doc, setDoc, addDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import './Promotion.css';
import { API_URL } from '../../../../config';
export default function PromotionApp({ restaurantId }: { restaurantId: string }) {
  const [activeTab, setActiveTab] = useState<'loyalty' | 'promos' | 'banners' | 'crm'>('loyalty');
  // 2. ADD THIS: A dedicated state just for the bottom navigation bar
  const [bottomNavTab, setBottomNavTab] = useState<'home' | 'orders' | 'profile'>('home');

  // --- Loyalty States ---
  const [earnRules, setEarnRules] = useState<any[]>([]);
  const [redeemRules, setRedeemRules] = useState<any[]>([]);
  const [unlockRules, setUnlockRules] = useState<any[]>([]);
  const [earnInput, setEarnInput] = useState({ spend: '', points: '', validity: '30' });
  const [redeemInput, setRedeemInput] = useState({ points: '', discount: '' });
  // 🚀 ADDED: Scheduled Date to unlockInput state
  const [unlockInput, setUnlockInput] = useState({ points: '', itemId: '', validity: '7', scheduledDate: '' });

  // --- Promo States ---
  const [promos, setPromos] = useState<any[]>([]);
  // 💻 SURGERY: Added applicableItemId to the promo input state tracker
  const [promoInput, setPromoInput] = useState({ code: '', percent: '', minOrder: '', scheduledDate: '', applicableItemId: '' });

  // --- Banner States ---
  const [banners, setBanners] = useState<any[]>([]);
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [bannerFiles, setBannerFiles] = useState<File[]>([]); // Array for multiple
  const [bannerPreview, setBannerPreview] = useState("");
  const [bannerLink, setBannerLink] = useState("");
  const [bannerExpiry, setBannerExpiry] = useState(""); // Expiry state
  const [isUploading, setIsUploading] = useState(false);

  // Modal States
  const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [editBannerData, setEditBannerData] = useState({ linkedItemId: "", expiryDate: "" });

  // --- CRM States ---
  const [crmData, setCrmData] = useState<any[]>([]);
  // 🏦 LOYALTY LEDGER: Track whether server-side CRM balances loaded successfully
  const [crmServerLoaded, setCrmServerLoaded] = useState(false);

  // --- CRM WhatsApp Campaign Modal States ---
  const [crmModalCustomer, setCrmModalCustomer] = useState<any>(null);
  const [crmMessageText, setCrmMessageText] = useState('');
  const [crmSelectedPromoId, setCrmSelectedPromoId] = useState('');

  // 📲 Build the default outreach message — Option 1 format, sign-off split into
  // two separate paragraphs (closing line + thank-you) to match approved layout.
  const buildDefaultCrmMessage = (customer: any) => {
    const pts = Math.max(0, (customer.earnedValid || 0) - (customer.redeemed || 0));
    const firstName = (customer.name || 'there').split(' ')[0];

    return `👋 *Hi ${firstName}!*
It's been a while—we'd love to welcome you back! 😊

🎁 You have *${pts} Loyalty Points* ready to redeem on your next order.

We are looking forward to serving you again!❤️`;
  };

  // 📲 Open the campaign modal for a specific customer
  const openCrmModal = (customer: any) => {
    setCrmModalCustomer(customer);
    setCrmSelectedPromoId('');
    setCrmMessageText(buildDefaultCrmMessage(customer));
  };

  const closeCrmModal = () => {
    setCrmModalCustomer(null);
    setCrmSelectedPromoId('');
    setCrmMessageText('');
  };

  // 📲 When admin picks a promo code, insert the offer as its own paragraph
  // right BEFORE the sign-off paragraph (last paragraph), regardless of what
  // the sign-off text says — works even if staff already edited the message.
  const handleCrmPromoSelect = (promoId: string) => {
    setCrmSelectedPromoId(promoId);
    if (!promoId) return;
    const promo = promos.find((p: any) => p.id === promoId);
    if (!promo) return;
    if (crmMessageText.includes(promo.code)) return; // already attached, don't duplicate

    const offerBlock = `🎉 We're excited to offer you *${promo.percent}% OFF*!\nUse *${promo.code}*${promo.minOrder ? ` on orders above *₹${promo.minOrder}*` : ''} and enjoy your savings.`;

    setCrmMessageText(prev => {
      const paragraphs = prev.split('\n\n').filter(p => p.trim() !== '');
      if (paragraphs.length === 0) return offerBlock;
      // Insert one position before the last paragraph (the sign-off),
      // so the order stays: greeting → points → offer → sign-off.
      paragraphs.splice(paragraphs.length - 1, 0, offerBlock);
      return paragraphs.join('\n\n');
    });
  };

  // 📲 Actually send — opens WhatsApp with the composed text (same wa.me pattern you already use)
  const sendCrmMessage = () => {
    if (!crmModalCustomer || !crmMessageText.trim()) return;
    const encodedMsg = encodeURIComponent(crmMessageText.trim());
    const cleanPhone = crmModalCustomer.phone.replace(/[^0-9]/g, '');
    window.open(`https://wa.me/${cleanPhone}?text=${encodedMsg}`, '_blank', 'noreferrer');
    closeCrmModal();
  };

  // 1. FETCH DATA VIA API
  const fetchData = async () => {
    if (!restaurantId) return;
    try {
      // Fetch Loyalty
      const loyRes = await fetch(`${API_URL}/loyalty/${restaurantId}`);
      const loyData = await loyRes.json();
      if (loyData.ok) {
        setEarnRules(loyData.loyalty.earnRules || []);
        setRedeemRules(loyData.loyalty.redeemRules || []);
        setUnlockRules(loyData.loyalty.unlockRules || []);
      }

      // Fetch Promos
      const proRes = await fetch(`${API_URL}/promos/${restaurantId}`);
      const proData = await proRes.json();
      if (proData.ok) setPromos(proData.promos);

      // Fetch Banners
      const banRes = await fetch(`${API_URL}/banners/${restaurantId}`);
      const banData = await banRes.json();
      if (banData.ok) setBanners(banData.banners);

      // Fetch Menu Items
      const menuRes = await fetch(`${API_URL}/menu/${restaurantId}`);
      const menuData = await menuRes.json();
      if (menuData.ok) setMenuItems(menuData.items);

      // Fetch Orders for CRM
      const ordRes = await fetch(`${API_URL}/orders/${restaurantId}`);
      const ordData = await ordRes.json();

      // 🐞 FIX (CRM not loading): processCrmData() now RETURNS the freshly
      // computed array instead of only calling setCrmData(). We capture that
      // return value here as `baseCrmData` and hand it directly to
      // enrichCrmWithServerBalances() below. Previously, enrichCrmWithServerBalances()
      // read `crmData` from the component's state closure, which had NOT been
      // updated yet (React state updates are async/batched) — so it was mapping
      // over a stale, usually-empty array and immediately overwriting the real
      // data with setCrmData([]). That's why the CRM tab always showed
      // "No valid customer data yet." regardless of real order data.
      let baseCrmData: any[] = [];
      if (ordData.ok) baseCrmData = processCrmData(ordData.orders, loyData.loyalty?.earnRules || []);

      // 🏦 LOYALTY LEDGER: Enrich CRM with server-side balances (runs AFTER processCrmData)
      enrichCrmWithServerBalances(baseCrmData);
    } catch (e) {
      console.error("Fetch failed:", e);
    }
  };

  useEffect(() => {
    fetchData();
  }, [restaurantId]);

  // 🏦 LOYALTY LEDGER: Server-side CRM balance enrichment
  // This REPLACES the client-side point calculation with the immutable ledger balance.
  // If this fails, the client-side processCrmData result remains visible (graceful fallback).
  // 🐞 FIX (CRM not loading — root cause #2): the previous "merge onto baseData"
  // approach assumed processCrmData() (fed by /api/orders/:restId) had already
  // populated real rows to enrich. It never did: /api/orders/:restId's response
  // objects only contain a merged `customer` display string — they never include
  // a `customerPhone` field — so processCrmData()'s `if (!data.customerPhone) return;`
  // guard silently dropped EVERY order, and baseData was always []. No amount of
  // merging onto an empty array can produce rows.
  //
  // /api/loyalty/crm-balances/:restId (server.js) is the real fix already sitting
  // in the backend — it queries raw Firestore order docs directly (which DO have
  // customerPhone) and returns exactly the shape the CRM tab needs. So we now build
  // crmData FROM data.customers directly. baseData / processCrmData are left in
  // place untouched as a harmless fallback (used only if the ledger call itself
  // fails or returns nothing) — nothing existing was removed.
  const enrichCrmWithServerBalances = async (baseData: any[] = crmData) => {
    try {
      const res = await fetch(`${API_URL}/loyalty/crm-balances/${encodeURIComponent(restaurantId)}`);
      const data = await res.json();

      if (data.ok && Array.isArray(data.customers) && data.customers.length > 0) {
        const fromLedger = data.customers.map((c: any) => ({
          name: c.name,
          phone: c.phone,
          spent: c.totalSpent || 0,
          earnedValid: c.availableBalance || 0, // already nets out redemptions
          redeemed: 0,
          expiringSoon: c.expiringSoon || 0,
          totalEverEarned: c.totalEverEarned || 0,
          orderCount: c.orderCount || 0
        })); // customers array already sorted by totalSpent server-side

        setCrmData(fromLedger);
        setCrmServerLoaded(true);
      } else {
        // Ledger endpoint had no customers (or !ok) — fall back to whatever the
        // client-side calc produced, so we don't blank out a previously-loaded table.
        setCrmData(baseData);
      }
    } catch (e) {
      console.error("CRM server balance enrichment failed (falling back to client calc):", e);
      setCrmData(baseData);
    }
  };

  // 2. PROCESS CRM DATA (kept exactly as-is — serves as fallback for pre-ledger orders)
  const processCrmData = (orders: any[], currentEarnRules: any[]) => {
    const cache: Record<string, any> = {};
    const now = new Date().getTime();

    const calcPts = (spent: number, rules: any[]) => {
      if (!rules || rules.length === 0) return 0;
      let sorted = [...rules].sort((a, b) => b.spend - a.spend);
      let total = 0; let rem = spent;
      for (let r of sorted) {
        if (rem >= r.spend) {
          total += Math.floor(rem / r.spend) * r.points;
          rem = rem % r.spend;
        }
      }
      return total;
    };

    orders.forEach(data => {
      if (!data.customerPhone || data.customerPhone === "0000000000" || data.customerPhone === "N/A") return;

      const key = data.customerPhone;
      if (!cache[key]) cache[key] = { name: data.customerName, phone: data.customerPhone, spent: 0, earnedValid: 0, redeemed: 0 };

      if (data.status === "Completed" || data.status === "Paid") {
        let orderSpent = Number(data.amount) || 0;
        cache[key].spent += orderSpent;

        let earnedFromOrder = calcPts(orderSpent, currentEarnRules);
        let validityDays = 30;
        if (currentEarnRules && currentEarnRules.length > 0) {
          const sortedRules = [...currentEarnRules].sort((a, b) => b.spend - a.spend);
          const appliedRule = sortedRules.find(r => orderSpent >= r.spend);
          if (appliedRule && appliedRule.validity) validityDays = appliedRule.validity;
        }

        const orderTime = data._rawDate || now;
        const daysSinceOrder = (now - orderTime) / (1000 * 60 * 60 * 24);
        if (daysSinceOrder <= validityDays) {
          cache[key].earnedValid += earnedFromOrder;
        }
      }

      if (data.status !== "Cancelled" && data.pointsRedeemed) {
        cache[key].redeemed += Number(data.pointsRedeemed);
      }
    });

    const sortedCustomers = Object.values(cache).sort((a, b) => b.spent - a.spent);
    setCrmData(sortedCustomers);
    // 🐞 FIX (CRM not loading): return the freshly computed array so callers
    // (fetchData -> enrichCrmWithServerBalances) can use it immediately instead
    // of reading the crmData state, which would still be stale in the same tick.
    return sortedCustomers;
  };

  // --- Handlers ---
  const updateLoyalty = async (payload: any) => {
    await fetch(`${API_URL}/loyalty/${restaurantId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    fetchData();
  };

  const saveEarnRule = async () => {
    if (!earnInput.spend || !earnInput.points) return alert("Enter spend and points");
    const newRules = [...earnRules, { spend: Number(earnInput.spend), points: Number(earnInput.points), validity: Number(earnInput.validity) || 30 }].sort((a, b) => b.spend - a.spend);
    await updateLoyalty({ earnRules: newRules });
    setEarnInput({ spend: '', points: '', validity: '30' });
  };

  const saveRedeemRule = async () => {
    if (!redeemInput.points || !redeemInput.discount) return alert("Enter points and discount");
    const newRules = [...redeemRules, { points: Number(redeemInput.points), discount: Number(redeemInput.discount) }].sort((a, b) => b.points - a.points);
    await updateLoyalty({ redeemRules: newRules });
    setRedeemInput({ points: '', discount: '' });
  };

  const saveUnlockRule = async () => {
    if (!unlockInput.points || !unlockInput.itemId) return alert("Enter points and select an item");
    const itemName = menuItems.find(m => m.id === unlockInput.itemId)?.name || "Item";
    // 🚀 ADDED: Include scheduledDate in the payload saved to database
    const newRules = [...unlockRules, {
      points: Number(unlockInput.points),
      itemId: unlockInput.itemId,
      itemName,
      validity: Number(unlockInput.validity) || 7,
      scheduledDate: unlockInput.scheduledDate || null,
      createdTimestamp: Date.now()
    }].sort((a, b) => b.points - a.points);
    await updateLoyalty({ unlockRules: newRules });
    setUnlockInput({ points: '', itemId: '', validity: '7', scheduledDate: '' });
  };

  const deleteRule = async (type: 'earn' | 'redeem' | 'unlock', idx: number) => {
    if (type === 'earn') await updateLoyalty({ earnRules: earnRules.filter((_, i) => i !== idx) });
    if (type === 'redeem') await updateLoyalty({ redeemRules: redeemRules.filter((_, i) => i !== idx) });
    if (type === 'unlock') await updateLoyalty({ unlockRules: unlockRules.filter((_, i) => i !== idx) });
  };

  // 💻 SURGERY: Storing the applicableItemId string attribute inside the database payload
  const savePromo = async () => {
    if (!promoInput.code || !promoInput.percent || !promoInput.scheduledDate) {
      return alert("Code, Percent, and Expiry Date are required");
    }

    await fetch(`${API_URL}/promos/${restaurantId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: promoInput.code.toUpperCase().trim(),
        percent: Number(promoInput.percent),
        minOrder: Number(promoInput.minOrder || 0),
        scheduledDate: promoInput.scheduledDate, // Storing the expiry timestamp
        applicableItemId: promoInput.applicableItemId || "" // "" means entire menu
      })
    });
    fetchData();
    // Reset the form layout tracking states safely
    setPromoInput({ code: '', percent: '', minOrder: '', scheduledDate: '', applicableItemId: '' });
  };

  const isExpired = (expiryDateString: string) => {
    if (!expiryDateString) return false;
    return new Date() > new Date(expiryDateString);
  };

  // 💻 SURGERY: Added a pop up box condition asking the admin for clear item deletion confirmation
  const deletePromo = async (id: string, codeName: string) => {
    const isConfirmed = window.confirm(`Are you sure you want to delete this promo code: ${codeName}?`);
    if (isConfirmed) {
      await fetch(`${API_URL}/promos/${id}`, { method: "DELETE" });
      fetchData();
    }
  };

  const compressToWebP = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.src = e.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          if (w > 1080) { h = (1080 / w) * h; w = 1080; }
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/webp', 0.8));
        };
        img.onerror = reject;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleBannerUpload = async () => {
    if (bannerFiles.length === 0) return alert("Select at least one image");
    if (banners.length + bannerFiles.length > 6) return alert("You can only have a maximum of 6 banners active at a time.");
    if (!bannerExpiry) return alert("Please set an expiry date & time.");

    setIsUploading(true);
    try {
      for (const file of bannerFiles) {
        const base64Image = await compressToWebP(file);
        await fetch(`${API_URL}/banners/${restaurantId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image: base64Image,
            linkedItemId: bannerLink || null,
            expiryDate: bannerExpiry // 🚀 Saved to DB
          })
        });
      }
      setBannerFiles([]);
      setBannerPreview("");
      setBannerLink("");
      setBannerExpiry("");
      fetchData();
    } catch (e) {
      alert("Failed to upload banners");
    } finally {
      setIsUploading(false);
    }
  };

  const deleteBanner = async (id: string) => {
    if (!window.confirm("Delete this banner?")) return;
    await fetch(`${API_URL}/banners/${id}`, { method: "DELETE" });
    fetchData();
  };

  const updateBanner = async (id: string) => {
    await fetch(`${API_URL}/banners/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        linkedItemId: editBannerData.linkedItemId || null,
        expiryDate: editBannerData.expiryDate
      })
    });
    setEditingBannerId(null);
    fetchData();
  };

  return (
    <div className="promo-container">
      {/* Tabs */}
      <div className="promo-tabs">
        <button className={`promo-tab-btn ${activeTab === 'loyalty' ? 'active' : ''}`} onClick={() => setActiveTab('loyalty')}><Gift size={16} /> Loyalty & Rewards</button>
        <button className={`promo-tab-btn ${activeTab === 'promos' ? 'active' : ''}`} onClick={() => setActiveTab('promos')}><Tag size={16} /> Promo Codes</button>
        <button className={`promo-tab-btn ${activeTab === 'banners' ? 'active' : ''}`} onClick={() => setActiveTab('banners')}><ImageIcon size={16} /> Dynamic Banners</button>
        <button className={`promo-tab-btn ${activeTab === 'crm' ? 'active' : ''}`} onClick={() => setActiveTab('crm')}><MessageCircle size={16} /> WhatsApp CRM</button>
      </div>

      {/* LOYALTY TAB */}
      {activeTab === 'loyalty' && (
        <div className="promo-grid">
          {/* Earning Rules */}
          <div className="promo-card">
            <h3 className="promo-card-header">1. Configure Earning Rules</h3>
            <p className="promo-subtitle">Set how many points customers earn per amount spent.</p>

            <div className="promo-form-row">
              <div className="promo-input-group">
                <label>Spent (₹)</label>
                <input type="number" className="promo-input" value={earnInput.spend} onChange={e => setEarnInput({ ...earnInput, spend: e.target.value })} placeholder="100" />
              </div>
              <div className="math-symbol">=</div>
              <div className="promo-input-group">
                <label>LP Earned</label>
                <input type="number" className="promo-input" value={earnInput.points} onChange={e => setEarnInput({ ...earnInput, points: e.target.value })} placeholder="10" />
              </div>
              <div className="promo-input-group">
                <label>Validity (Days)</label>
                <input type="number" className="promo-input" value={earnInput.validity} onChange={e => setEarnInput({ ...earnInput, validity: e.target.value })} placeholder="30" />
              </div>
              <button className="promo-btn" onClick={saveEarnRule}><Plus size={16} /></button>
            </div>

            <div className="promo-table-container">
              <table className="promo-table">
                <thead><tr><th>Spent</th><th>Earned</th><th>Validity</th><th></th></tr></thead>
                <tbody>
                  {earnRules.length === 0 ?
                    <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No rules configured.</td></tr> :
                    earnRules.map((r, i) => (
                      <tr key={i}>
                        <td><span className="promo-tag">₹{r.spend}</span></td>
                        <td><span className="promo-tag orange">{r.points} LP</span></td>
                        <td style={{ color: 'var(--text-muted)', fontSize: '12px' }}>⏳ {r.validity} Days</td>
                        <td style={{ textAlign: 'right' }}><button className="promo-btn-icon" onClick={() => deleteRule('earn', i)}><Trash2 size={14} /></button></td>
                      </tr>
                    ))
                  }
                </tbody>
              </table>
            </div>
          </div>

          {/* Redemption Rules */}
          <div className="promo-card">
            <h3 className="promo-card-header">2. Configure Redemption Rules</h3>
            <p className="promo-subtitle">Set discount amounts for spent loyalty points.</p>

            <div className="promo-form-row">
              <div className="promo-input-group">
                <label>Spent LP</label>
                <input type="number" className="promo-input" value={redeemInput.points} onChange={e => setRedeemInput({ ...redeemInput, points: e.target.value })} placeholder="50" />
              </div>
              <div className="math-symbol">=</div>
              <div className="promo-input-group">
                <label>Discount (₹)</label>
                <input type="number" className="promo-input" value={redeemInput.discount} onChange={e => setRedeemInput({ ...redeemInput, discount: e.target.value })} placeholder="5" />
              </div>
              <button className="promo-btn" onClick={saveRedeemRule}><Plus size={16} /></button>
            </div>

            <div className="promo-table-container">
              <table className="promo-table">
                <thead><tr><th>LP Spent</th><th>Discount</th><th></th></tr></thead>
                <tbody>
                  {redeemRules.length === 0 ?
                    <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No rules configured.</td></tr> :
                    redeemRules.map((r, i) => (
                      <tr key={i}>
                        <td><span className="promo-tag orange">{r.points} LP</span></td>
                        <td><span className="promo-tag green">₹{r.discount} Off</span></td>
                        <td style={{ textAlign: 'right' }}><button className="promo-btn-icon" onClick={() => deleteRule('redeem', i)}><Trash2 size={14} /></button></td>
                      </tr>
                    ))
                  }
                </tbody>
              </table>
            </div>
          </div>

          {/* Unlockables */}
          <div className="promo-card" style={{ gridColumn: '1 / -1' }}>
            <h3 className="promo-card-header">3. Reward Store (Unlockables)</h3>
            <p className="promo-subtitle">Let customers spend points to unlock specific free items from your menu.</p>

            <div className="promo-form-row">
              <div className="promo-input-group" style={{ maxWidth: '120px' }}>
                <label>Spent LP</label>
                <input type="number" className="promo-input" value={unlockInput.points} onChange={e => setUnlockInput({ ...unlockInput, points: e.target.value })} placeholder="150" />
              </div>
              <div className="math-symbol">=</div>
              <div className="promo-input-group">
                <label>Select Free Item</label>
                <select className="promo-select" value={unlockInput.itemId} onChange={e => setUnlockInput({ ...unlockInput, itemId: e.target.value })}>
                  <option value="">-- Select Item --</option>
                  {menuItems.map(m => <option key={m.id} value={m.id}>{m.name} (₹{m.price})</option>)}
                </select>
              </div>
              <div className="promo-input-group" style={{ maxWidth: '100px' }}>
                <label>Validity</label>
                <input type="number" className="promo-input" value={unlockInput.validity} onChange={e => setUnlockInput({ ...unlockInput, validity: e.target.value })} placeholder="7 Days" />
              </div>

              {/* 🚀 ADDED: Scheduled Date Field */}
              <div className="promo-input-group" style={{ maxWidth: '140px' }}>
                <label>Scheduled Date</label>
                <input type="date" className="promo-input" value={unlockInput.scheduledDate} onChange={e => setUnlockInput({ ...unlockInput, scheduledDate: e.target.value })} />
              </div>

              <button className="promo-btn" onClick={saveUnlockRule}>Save Rule</button>
            </div>

            <div className="promo-table-container">
              <table className="promo-table">
                <thead><tr><th>LP Spent</th><th>Free Item</th><th>Validity</th><th>Scheduled For</th><th>Expiry Date</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {unlockRules.length === 0 ?
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No unlockables configured.</td></tr> :
                    unlockRules.map((r, i) => {
                      // Identical expiry formula to MenuApp.tsx isRewardExpired
                      const startDate = r.scheduledDate
                        ? new Date(r.scheduledDate)
                        : r.createdTimestamp
                          ? new Date(r.createdTimestamp)
                          : null;
                      const expiryDate = startDate
                        ? new Date(startDate.getTime() + r.validity * 24 * 60 * 60 * 1000)
                        : null;
                      const ruleExpired = expiryDate ? new Date() > expiryDate : false;
                      return (
                        <tr key={i}>
                          <td><span className="promo-tag orange">{r.points} LP</span></td>
                          <td><strong style={{ color: 'var(--text-main)' }}>{r.itemName}</strong></td>
                          <td style={{ color: 'var(--text-muted)', fontSize: '12px' }}>⏳ {r.validity} Days Offer</td>
                          {/* 🚀 ADDED: Display the scheduled date in the table */}
                          <td style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{r.scheduledDate ? `📅 ${new Date(r.scheduledDate).toLocaleDateString()}` : 'Immediate'}</td>
                          <td style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
                            {expiryDate ? expiryDate.toLocaleDateString() : '—'}
                          </td>
                          <td>
                            {ruleExpired
                              ? <span style={{ fontSize: '10px', backgroundColor: '#fee2e2', color: '#ef4444', padding: '2px 6px', borderRadius: '4px', fontWeight: 800 }}>Expired</span>
                              : <span className="promo-tag green" style={{ fontSize: '10px' }}>Active</span>
                            }
                          </td>
                          <td style={{ textAlign: 'right' }}><button className="promo-btn-icon" onClick={() => deleteRule('unlock', i)}><Trash2 size={14} /></button></td>
                        </tr>
                      );
                    })
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PROMOS TAB */}
      {activeTab === 'promos' && (
        <div className="promo-grid">
          <div className="promo-card">
            <h3 className="promo-card-header">Create Promo Code</h3>

            <div className="promo-input-group" style={{ marginBottom: '15px' }}>
              <label>Code Name</label>
              <input type="text" className="promo-input" style={{ textTransform: 'uppercase' }} value={promoInput.code} onChange={e => setPromoInput({ ...promoInput, code: e.target.value })} placeholder="BIRIYANI10" />
            </div>

            <div className="promo-input-group" style={{ marginBottom: '15px' }}>
              <label>Discount Percentage (%)</label>
              <input type="number" className="promo-input" value={promoInput.percent} onChange={e => setPromoInput({ ...promoInput, percent: e.target.value })} placeholder="10" />
            </div>

            <div className="promo-input-group" style={{ marginBottom: '15px' }}>
              <label>Min Order Amount (₹)</label>
              <input type="number" className="promo-input" value={promoInput.minOrder} onChange={e => setPromoInput({ ...promoInput, minOrder: e.target.value })} placeholder="500" />
            </div>

            {/* 🚀 SURGERY: Dropdown tied to existing database menuItems dynamically */}
            <div className="promo-input-group" style={{ marginBottom: '15px' }}>
              <label>Applies To (Optional)</label>
              <select
                className="promo-select"
                value={promoInput.applicableItemId}
                onChange={e => setPromoInput({ ...promoInput, applicableItemId: e.target.value })}
              >
                <option value="">-- Applies to Entire Menu --</option>
                {menuItems.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.name} (₹{m.price || 0})
                  </option>
                ))}
              </select>
            </div>

            {/* 🚀 NEW: Expiry Date Input */}
            <div className="promo-input-group" style={{ marginBottom: '20px' }}>
              <label>Expiry Date & Time</label>
              <input
                type="datetime-local"
                className="promo-input"
                value={promoInput.scheduledDate}
                onChange={e => setPromoInput({ ...promoInput, scheduledDate: e.target.value })}
              />
            </div>

            <button className="promo-btn" style={{ width: '100%' }} onClick={savePromo}>Create Code</button>
          </div>

          <div className="promo-card">
            <h3 className="promo-card-header">Active Codes</h3>
            <div className="promo-table-container" style={{ maxHeight: '350px' }}>
              <table className="promo-table">
                <tbody>
                  {promos.length === 0 ?
                    <tr><td style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No active codes.</td></tr> :
                    promos.map(p => {
                      const expired = isExpired(p.scheduledDate);
                      return (
                        <tr key={p.id} style={{ opacity: expired ? 0.6 : 1 }}>
                          <td>
                            <div style={{ fontWeight: 800, color: 'var(--accent-orange)', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {p.code}
                              {/* 🚀 NEW: Visual Expired Tag */}
                              {expired && <span style={{ fontSize: '10px', backgroundColor: '#fee2e2', color: '#ef4444', padding: '2px 6px', borderRadius: '4px' }}>EXPIRED</span>}
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>{p.percent}% OFF (Min ₹{p.minOrder})</div>

                            {/* 🚀 SURGERY: Real-time calculation showing item name or entire menu */}
                            <div style={{ fontSize: '11px', color: 'var(--accent-orange)', fontWeight: 600, marginTop: '2px' }}>
                              Applies to: {p.applicableItemId ? (menuItems.find(m => m.id === p.applicableItemId)?.name || "Specific Item") : "Entire Menu"}
                            </div>

                            {/* 🚀 NEW: Show the scheduled end date */}
                            {p.scheduledDate && (
                              <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                Ends: {new Date(p.scheduledDate).toLocaleString()}
                              </div>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {/* 🚀 SURGERY: Pass code name into delete method to handle popup confirmation cleanly */}
                            <button className="promo-btn-icon" onClick={() => deletePromo(p.id, p.code)}><Trash2 size={16} /></button>
                          </td>
                        </tr>
                      );
                    })
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* BANNERS TAB */}
      {activeTab === 'banners' && (
        <div className="promo-grid">
          <div className="promo-card">
            <h3 className="promo-card-header">Upload Menu Banners</h3>
            <p className="promo-subtitle">Upload up to 6 banners. They auto-scroll every 5s.</p>

            <div className="promo-banner-preview" style={{ backgroundImage: bannerPreview ? `url(${bannerPreview})` : 'none' }}>
              {!bannerPreview && "No Image Selected"}
            </div>

            <input
              type="file"
              accept="image/*"
              multiple // 🚀 Allows multiple select
              style={{ marginBottom: '15px', color: 'var(--text-main)', fontSize: '12px' }}
              onChange={e => {
                if (e.target.files) {
                  const files = Array.from(e.target.files);
                  if (files.length + banners.length > 6) return alert("Limit is 6 banners total.");
                  setBannerFiles(files);
                  setBannerPreview(URL.createObjectURL(files[0])); // Preview first selected
                }
              }}
            />

            <div className="promo-input-group" style={{ marginBottom: '15px' }}>
              <label>Merge/Link to Menu Item (Optional)</label>
              <select className="promo-select" value={bannerLink} onChange={e => setBannerLink(e.target.value)}>
                <option value="">-- No Link (Just a visual banner) --</option>
                {menuItems.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>

            <div className="promo-input-group" style={{ marginBottom: '20px' }}>
              <label>Banner Expiry Date & Time (Required)</label>
              <input type="datetime-local" className="promo-input" value={bannerExpiry} onChange={e => setBannerExpiry(e.target.value)} />
            </div>

            <button className="promo-btn" style={{ width: '100%' }} onClick={handleBannerUpload} disabled={isUploading}>
              {isUploading ? "Uploading..." : `Upload ${bannerFiles.length > 0 ? bannerFiles.length : ''} Banner(s)`}
            </button>
          </div>

          <div className="promo-card">
            <h3 className="promo-card-header">Live Banners</h3>
            {banners.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>No banners uploaded.</p>
            ) : (
              <div className="banner-grouped-card">

                {/* 🚀 Wrapper that places text and images next to each other */}
                <div className="banner-grouped-left">
                  <div className="banner-grouped-info">
                    {/* 🚀 Changed "BANNERS" to Dynamic Date & Time */}
                    <strong>
                      {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} / {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </strong>
                    <span>{banners.length} / 6 ACTIVE BANNERS</span>
                  </div>

                  {/* Images are now beside the text content */}
                  <div className="banner-grouped-thumbs">
                    {banners.slice(0, 4).map(b => <img key={b.id} src={b.image} alt="thumb" />)}
                    {banners.length > 4 && <span style={{ marginLeft: '10px', fontSize: '12px', fontWeight: 'bold' }}>+{banners.length - 4}</span>}
                  </div>
                </div>

                <button className="banner-view-btn" onClick={() => setIsBannerModalOpen(true)}>
                  View
                </button>
              </div>
            )}
          </div>

        </div>
      )}

      {/* 🚀 MODAL FOR BANNERS */}
      {isBannerModalOpen && (
        <div className="promo-modal-overlay" onClick={() => setIsBannerModalOpen(false)}>
          <div className="promo-modal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
              <h3 className="promo-card-header" style={{ margin: 0 }}>Manage Banners</h3>
              <button style={{ background: 'transparent', border: 'none', fontSize: '20px', cursor: 'pointer' }} onClick={() => setIsBannerModalOpen(false)}>✕</button>
            </div>

            {banners.map((b, i) => {
              const isExpired = new Date(b.expiryDate).getTime() < new Date().getTime();
              return (
                <div key={b.id} className="promo-banner-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '10px', opacity: isExpired ? 0.6 : 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <img src={b.image} alt="Banner" style={{ width: '80px', height: '50px' }} />
                      <div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Banner {i + 1} {isExpired && <span style={{ color: 'red' }}> (EXPIRED)</span>}</div>
                        <div style={{ fontSize: '13px', color: 'var(--text-main)', fontWeight: 'bold' }}>{b.linkedItemId ? menuItems.find(m => m.id === b.linkedItemId)?.name || "Unknown Item" : "No Item Link"}</div>
                        <div style={{ fontSize: '11px', color: 'var(--accent-orange)' }}>Ends: {new Date(b.expiryDate).toLocaleString()}</div>
                      </div>
                    </div>
                    <div>
                      {editingBannerId === b.id ? (
                        <button className="promo-btn" style={{ padding: '6px 12px', height: 'auto' }} onClick={() => updateBanner(b.id)}>Save</button>
                      ) : (
                        <>
                          <button className="promo-btn-icon" style={{ color: 'var(--accent-orange)' }} onClick={() => { setEditingBannerId(b.id); setEditBannerData({ linkedItemId: b.linkedItemId || "", expiryDate: b.expiryDate }); }}>✎</button>
                          <button className="promo-btn-icon" onClick={() => deleteBanner(b.id)}><Trash2 size={16} /></button>
                        </>
                      )}
                    </div>
                  </div>

                  {editingBannerId === b.id && (
                    <div style={{ display: 'flex', gap: '10px', marginTop: '10px', padding: '10px', background: 'var(--bg-main)', borderRadius: '8px' }}>
                      <select className="promo-select" value={editBannerData.linkedItemId} onChange={e => setEditBannerData({ ...editBannerData, linkedItemId: e.target.value })}>
                        <option value="">-- No Link --</option>
                        {menuItems.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                      </select>
                      <input type="datetime-local" className="promo-input" value={editBannerData.expiryDate} onChange={e => setEditBannerData({ ...editBannerData, expiryDate: e.target.value })} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
      {/* 📲 CRM WHATSAPP CAMPAIGN MODAL */}
      {crmModalCustomer && (
        <div className="promo-modal-overlay" onClick={closeCrmModal}>
          <div className="crm-campaign-modal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 className="promo-card-header" style={{ margin: 0 }}>
                Message {crmModalCustomer.name}
              </h3>
              <button style={{ background: 'transparent', border: 'none', fontSize: '20px', cursor: 'pointer' }} onClick={closeCrmModal}>✕</button>
            </div>

            <div className="crm-modal-body">
              {/* LEFT: Compose panel */}
              <div className="crm-modal-left">
                <div className="promo-input-group" style={{ marginBottom: '14px' }}>
                  <label>Customer</label>
                  <input className="promo-input" value={`${crmModalCustomer.name} • ${crmModalCustomer.phone}`} disabled />
                </div>

                <div className="promo-input-group" style={{ marginBottom: '14px' }}>
                  <label>Attach Promo Code (Optional)</label>
                  <select className="promo-select" value={crmSelectedPromoId} onChange={e => handleCrmPromoSelect(e.target.value)}>
                    <option value="">-- No Promo Code --</option>
                    {promos.filter((p: any) => !isExpired(p.scheduledDate)).map((p: any) => (
                      <option key={p.id} value={p.id}>{p.code} ({p.percent}% off)</option>
                    ))}
                  </select>
                </div>

                <div className="promo-input-group" style={{ marginBottom: '14px' }}>
                  <label>Message</label>
                  <textarea
                    className="crm-message-textarea"
                    value={crmMessageText}
                    onChange={e => setCrmMessageText(e.target.value)}
                    rows={7}
                    placeholder="Type your message..."
                  />
                </div>

                <button className="promo-btn" style={{ width: '100%' }} onClick={sendCrmMessage} disabled={!crmMessageText.trim()}>
                  Send via WhatsApp
                </button>
              </div>

              {/* RIGHT: Live WhatsApp-style preview */}
              <div className="crm-modal-right">
                <label style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px', display: 'block' }}>
                  WhatsApp Preview
                </label>
                <div className="crm-phone-mockup">
                  <div className="crm-chat-header">
                    <div className="crm-chat-avatar">🍴</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13px' }}>{crmModalCustomer.name}</div>
                      <div style={{ fontSize: '10px', opacity: 0.7 }}>online</div>
                    </div>
                  </div>
                  <div className="crm-chat-body">
                    <div className="crm-chat-bubble">
                      {crmMessageText || <span style={{ opacity: 0.5 }}>Your message will appear here...</span>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CRM TAB */}
      {activeTab === 'crm' && (
        <div className="promo-card" style={{ width: '100%' }}>
          <h3 className="promo-card-header">Customer CRM (WhatsApp Direct)</h3>
          {/* 🏦 LOYALTY LEDGER: Show data source indicator */}
          {crmServerLoaded && (
            <p className="promo-subtitle" style={{ color: 'var(--veg-green)', fontSize: '11px', marginBottom: '10px' }}>
              ✅ Ledger-active — Balances from immutable point ledger (server-side)
            </p>
          )}

          {/* 🖥 Desktop/tablet table view — UNCHANGED markup, just given an extra
              class (promo-crm-table-desktop) so CSS can hide it on mobile in favor
              of the card view below, without touching any other .promo-table-container
              elsewhere on the page. */}
          <div className="promo-table-container promo-crm-table-desktop" style={{ maxHeight: '500px' }}>
            <table className="promo-table">
              {/* 🏦 LOYALTY LEDGER: Added "Expiring Soon" column */}
              <thead><tr><th>Customer Name</th><th>Phone Number</th><th>Total Spent</th><th>Valid LP</th><th>Expiring Soon</th><th>Action</th></tr></thead>
              <tbody>
                {crmData.length === 0 ?
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No valid customer data yet.</td></tr> :
                  crmData.map((c, i) => {
                    let pts = c.earnedValid - c.redeemed;
                    if (pts < 0) pts = 0;
                    const waMsg = encodeURIComponent(`Hi ${c.name}, we miss you! Show this message to claim a special discount on your next visit!`);

                    return (
                      <tr key={i}>
                        <td><strong>{c.name}</strong></td>
                        <td style={{ color: 'var(--text-muted)' }}>{c.phone}</td>
                        <td style={{ color: 'var(--text-main)', fontWeight: 600 }}>₹{c.spent.toFixed(2)}</td>
                        <td><span className="promo-tag green">{pts} pts</span></td>
                        {/* 🏦 LOYALTY LEDGER: Expiring soon column */}
                        <td>
                          {(c.expiringSoon || 0) > 0 ? (
                            <span style={{ fontSize: '11px', backgroundColor: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                              ⚠️ {c.expiringSoon} pts
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>—</span>
                          )}
                        </td>
                        <td>
                          <button className="promo-wa-btn" onClick={() => openCrmModal(c)}>
                            WhatsApp
                          </button>
                        </td>
                      </tr>
                    );
                  })
                }
              </tbody>
            </table>
          </div>

          {/* 📱 NEW: Mobile card view — hidden by default, shown only ≤768px via
              CSS (see .promo-crm-cards in Promotion.css). WhatsApp button
              intentionally omitted here per request. */}

        </div>
      )}

    </div>
  );
}