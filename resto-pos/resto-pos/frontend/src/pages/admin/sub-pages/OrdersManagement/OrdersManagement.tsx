import { apiFetch as fetch, getPrincipal } from '../../../../utils/apiFetch';
import React, { useState, useMemo, useEffect, useCallback } from "react";
import { io } from "../../../../utils/secureSocket";
import {
  Search,
  ChevronDown,
  Download,
  ChevronLeft,
  ChevronRight,
  Receipt,
  Loader,
  CheckCircle2,
  XSquare,
  MoreHorizontal,
  X,
} from "lucide-react";
import * as XLSX from "xlsx";
import "./OrdersManagement.css";
import { API_URL, SOCKET_URL } from '../../../../config';

// ─── Types ──────────────────────────────────────────────────────────────────

type OrderStatus = "Completed" | "Cancelled" | "On Process";
type OrderType = "Dine-In" | "Takeaway" | "Online";

interface Order {
  id: string;
  date: string;
  time: string;
  customer: string;
  orderType: OrderType;
  items: string;
  qty: number;
  amount: number;
  status: OrderStatus;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const STATUS_FILTERS: { label: string; key: string; color: string }[] = [
  { label: "All", key: "All", color: "#6b7280" },
  { label: "On Process", key: "On Process", color: "#ff6d22" },
  { label: "Completed", key: "Completed", color: "#16a34a" },
  { label: "Cancelled", key: "Cancelled", color: "#1f2937" },
];

const ORDER_TYPES: OrderType[] = ["Dine-In", "Takeaway", "Online"];

const TYPE_COLORS: Record<OrderType, string> = {
  "Dine-In": "#ff6d22",
  "Takeaway": "#f59e0b",
  "Online": "#1f2937",
};

const DONUT_COLORS: Record<OrderType, string> = {
  "Dine-In": "#386ae8",
  "Takeaway": "#f59e0b",
  "Online": "#5b6072",
};

const DONUT_PERIODS = ["Today", "This Week", "Last Week", "A Month", "6 Months", "Year"];

const PAGE_SIZES = [10, 20, 50];

// ─── Avatar colours — deterministic from name ─────────────────────────────

const AVATAR_PALETTE = [
  "#ff6d22", "#2563eb", "#16a34a", "#7c3aed",
  "#db2777", "#0891b2", "#65a30d", "#ea580c",
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function initials(name: string): string {
  const parts = name.trim().split(" ");
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return parts[0][0].toUpperCase();
}

// ─── Badge helpers ────────────────────────────────────────────────────────────

function badgeClass(status: OrderStatus): string {
  const map: Record<OrderStatus, string> = {
    "Completed": "om-badge om-badge--completed",
    "Cancelled": "om-badge om-badge--cancelled",
    "On Process": "om-badge om-badge--on-process",
  };
  return map[status] ?? "om-badge";
}

// ─── Top Dashboard Components ─────────────────────────────────────────────────

function MiniStatsGrid({ total, onProcess, completed, cancelled }: { total: number, onProcess: number, completed: number, cancelled: number }) {
  const stats = [
    { label: "Total Orders", value: total, icon: Receipt, variant: "blue" },
    { label: "On Process", value: onProcess, icon: Loader, variant: "orange" },
    { label: "Completed", value: completed, icon: CheckCircle2, variant: "green" },
    { label: "Canceled", value: cancelled, icon: XSquare, variant: "red" },
  ];

  return (
    <div className="om-mini-stats-grid">
      {stats.map((s, i) => {
        const Icon = s.icon;
        return (
          <div key={i} className="om-mini-stat-card">
            <div className="om-mini-stat-top">
              <div className={`om-mini-stat-icon om-mini-stat-icon--${s.variant}`}>
                <Icon size={18} strokeWidth={2.5} />
              </div>
              <MoreHorizontal size={16} className="om-mini-stat-more" />
            </div>
            <div className="om-mini-stat-val">{s.value}</div>
            <div className="om-mini-stat-label">{s.label}</div>
          </div>
        );
      })}
    </div>
  );
}

function OverviewLineChart({ orders }: { orders: Order[] }) {
  const [period, setPeriod] = useState("This Week");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [hoverState, setHoverState] = useState<{ activeIdx: number, mouseX: number, mouseY: number } | null>(null);
  const [chartFontSize, setChartFontSize] = useState({ axis: 14, tooltipDate: 13, tooltipVal: 17, tooltipTspan: 14 });

  useEffect(() => {
    const updateFontSize = () => {
      if (window.innerWidth <= 480) {
        // Mobile: ~355px container / 600px viewBox = 0.59x scale → 11 / 0.59 ≈ 19
        setChartFontSize({ axis: 22, tooltipDate: 18, tooltipVal: 22, tooltipTspan: 17 });
      } else if (window.innerWidth <= 768) {
        // Tablet: ~736px container / 600px viewBox = 1.22x scale → 11 / 1.22 ≈ 9
        setChartFontSize({ axis: 9, tooltipDate: 9, tooltipVal: 12, tooltipTspan: 9 });
      } else {
        setChartFontSize({ axis: 14, tooltipDate: 13, tooltipVal: 17, tooltipTspan: 14 });
      }
    };
    updateFontSize();
    window.addEventListener('resize', updateFontSize);
    return () => window.removeEventListener('resize', updateFontSize);
  }, []);
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const dataBins: { label: string; dateStr: string; count: number }[] = [];

  if (period === "This Week" || period === "Last Week") {
    const offset = period === "Last Week" ? -7 : 0;
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay() + offset);

    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      dataBins.push({
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dateStr: d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' }),
        count: 0
      });
    }
  } else if (period === "This Month") {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    for (let i = 1; i <= 4; i++) {
      dataBins.push({ label: `Wk ${i}`, dateStr: `Week ${i}`, count: 0 });
    }
  }

  orders.forEach(o => {
    if (!o.date) return;
    const [y, m, d] = o.date.split("-").map(Number);
    const orderDate = new Date(y, m - 1, d);

    if (period === "This Week" || period === "Last Week") {
      const targetDateStr = orderDate.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
      const bin = dataBins.find(b => b.dateStr === targetDateStr);
      if (bin) bin.count += 1;
    } else if (period === "This Month") {
      if (orderDate.getMonth() === now.getMonth() && orderDate.getFullYear() === now.getFullYear()) {
        const date = orderDate.getDate();
        let week = 1;
        if (date > 7 && date <= 14) week = 2;
        else if (date > 14 && date <= 21) week = 3;
        else if (date > 21) week = 4;
        dataBins[week - 1].count += 1;
      }
    }
  });

  const maxRaw = Math.max(...dataBins.map(d => d.count), 0);
  const maxVal = maxRaw <= 5 ? 5 : Math.ceil(maxRaw / 100) * 100 || 10;

  const yLabels = [];
  if (maxVal <= 5) {
    for (let i = maxVal; i >= 0; i--) yLabels.push(i);
  } else {
    for (let i = 4; i >= 0; i--) yLabels.push(Math.round((maxVal / 4) * i));
  }

  const w = 600;
  const h = 220;
  const padding = { top: 20, bottom: 30, left: 40, right: 20 };

  const graphW = w - padding.left - padding.right;
  const graphH = h - padding.top - padding.bottom;
  const xStep = graphW / (dataBins.length - 1 || 1);

  const getX = (index: number) => padding.left + index * xStep;
  const getY = (val: number) => padding.top + graphH - ((val / maxVal) * graphH);

  const points = dataBins.map((d, i) => ({ x: getX(i), y: getY(d.count), val: d.count, ...d }));

  let pathD = `M${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const cp1x = prev.x + (curr.x - prev.x) / 2;
    const cp2x = curr.x - (curr.x - prev.x) / 2;
    pathD += ` C${cp1x},${prev.y} ${cp2x},${curr.y} ${curr.x},${curr.y}`;
  }
  const fillPathD = `${pathD} L${points[points.length - 1].x},${padding.top + graphH} L${points[0].x},${padding.top + graphH} Z`;

  return (
    <div className="om-top-card om-overview-chart" style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="om-top-card-header" style={{ marginBottom: '15px' }}>
        <h3 className="om-top-card-title">Orders Overview</h3>
        <div style={{ position: 'relative' }}>
          <div
            className="om-top-dropdown"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            {period} <ChevronDown size={14} />
          </div>
          {isDropdownOpen && (
            <div style={{
              position: 'absolute', top: '100%', right: 0, marginTop: '4px',
              background: '#1d1f27', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px',
              boxShadow: '0 12px 28px rgba(0,0,0,0.55)', zIndex: 100, minWidth: '120px', overflow: 'hidden'
            }}>
              {['This Week', 'Last Week', 'This Month'].map(p => (
                <div
                  key={p}
                  onClick={() => { setPeriod(p); setIsDropdownOpen(false); }}
                  style={{
                    padding: '10px 16px', fontSize: '13px', cursor: 'pointer',
                    background: period === p ? 'rgba(56,106,232,0.16)' : 'transparent',
                    color: period === p ? '#8aa0ff' : '#e2e2ec',
                    fontWeight: period === p ? 'bold' : 'normal',
                  }}
                  onMouseEnter={(e) => { if (period !== p) e.currentTarget.style.background = 'rgba(255,255,255,0.06)' }}
                  onMouseLeave={(e) => { if (period !== p) e.currentTarget.style.background = 'transparent' }}
                >
                  {p}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ flex: 1, position: 'relative', width: '100%', minHeight: '180px' }} onMouseLeave={() => setHoverState(null)}>
        <style>{`
          @keyframes drawChartLine {
            from { stroke-dashoffset: 2000; }
            to { stroke-dashoffset: 0; }
          }
          @keyframes fadeChartArea {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}</style>

        <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: '100%', overflow: 'visible' }}>
          <defs>
            <linearGradient id="omChartGradFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#386ae8" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#386ae8" stopOpacity="0" />
            </linearGradient>
            <filter id="omTooltipShadow">
              <feDropShadow dx="0" dy="4" stdDeviation="6" floodOpacity="0.35" />
            </filter>
          </defs>

          {yLabels.map((val, i) => {
            const y = padding.top + graphH - ((val / maxVal) * graphH);
            return (
              <g key={`y-${i}`}>
                <line x1={padding.left} y1={y} x2={w - padding.right} y2={y} stroke="rgba(255,255,255,0.06)" strokeWidth="1.5" />
                <text x={padding.left - 10} y={y + 4} textAnchor="end" fill="#9a9da8" fontSize={chartFontSize.axis} fontWeight="600">{val}</text>
              </g>
            );
          })}

          {points.map((p, i) => (
            <text key={`x-${i}`} x={p.x} y={h - 5} textAnchor="middle" fill="#9a9da8" fontSize={chartFontSize.axis} fontWeight="600">{p.label}</text>
          ))}

          <path
            d={fillPathD}
            fill="url(#omChartGradFill)"
            style={{ animation: 'fadeChartArea 1s ease-out forwards', transformOrigin: 'bottom' }}
          />

          <path
            d={pathD}
            fill="none"
            stroke="#386ae8"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="2000"
            strokeDashoffset="2000"
            style={{ animation: 'drawChartLine 1.5s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          />

          <rect
            x="0" y="0" width={w} height={h}
            fill="transparent"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const mouseX = (e.clientX - rect.left) * (w / rect.width);
              const mouseY = (e.clientY - rect.top) * (h / rect.height);

              let closestIdx = 0;
              let minDiff = Infinity;
              points.forEach((p, i) => {
                const diff = Math.abs(p.x - mouseX);
                if (diff < minDiff) {
                  minDiff = diff;
                  closestIdx = i;
                }
              });

              setHoverState({ activeIdx: closestIdx, mouseX, mouseY });
            }}
            onMouseLeave={() => setHoverState(null)}
            style={{ cursor: 'crosshair' }}
          />

          {hoverState && (
            <g style={{ pointerEvents: 'none' }}>
              <line
                x1={points[hoverState.activeIdx].x} y1={points[hoverState.activeIdx].y}
                x2={points[hoverState.activeIdx].x} y2={padding.top + graphH}
                stroke="rgba(255,255,255,0.18)" strokeWidth="1.5"
              />
              <circle cx={points[hoverState.activeIdx].x} cy={points[hoverState.activeIdx].y} r="5.5" fill="#11131a" stroke="#386ae8" strokeWidth="3" />
              <g
                transform={`translate(${Math.max(10, Math.min(hoverState.mouseX - 55, w - 120))}, ${Math.max(10, Math.min(hoverState.mouseY - 60, h - 60))})`}
                style={{ transition: 'transform 0.05s linear' }}
              >
                <rect
                  x="0" y="0" width="110" height="48" rx="8"
                  fill="#1d1f27" filter="url(#omTooltipShadow)" stroke="rgba(255,255,255,0.12)" strokeWidth="1"
                />
                <text x="55" y="19" textAnchor="middle" fill="#9a9da8" fontSize={chartFontSize.tooltipDate} fontWeight="600">
                  {points[hoverState.activeIdx].dateStr}
                </text>
                <text x="55" y="38" textAnchor="middle" fill="#f4f4f6" fontSize={chartFontSize.tooltipVal} fontWeight="800">
                  {points[hoverState.activeIdx].val} <tspan fill="#9a9da8" fontSize={chartFontSize.tooltipTspan} fontWeight="600">orders</tspan>
                </text>
              </g>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

function OrderTypesDonut({ orders }: { orders: Order[] }) {
  const [period, setPeriod] = useState("Today");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Filter orders based on selected period
  const filteredOrders = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    return orders.filter((o) => {
      if (!o.date) return false;
      const [yy, mm, dd] = o.date.split("-").map(Number);
      const orderDate = new Date(yy, mm - 1, dd);

      if (period === "Today") {
        return orderDate.getTime() === now.getTime();
      } else if (period === "This Week") {
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        return orderDate >= startOfWeek;
      } else if (period === "Last Week") {
        const startOfLastWeek = new Date(now);
        startOfLastWeek.setDate(now.getDate() - now.getDay() - 7);
        const endOfLastWeek = new Date(now);
        endOfLastWeek.setDate(now.getDate() - now.getDay());
        endOfLastWeek.setHours(0, 0, 0, 0);
        return orderDate >= startOfLastWeek && orderDate < endOfLastWeek;
      } else if (period === "A Month") {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        return orderDate >= startOfMonth;
      } else if (period === "6 Months") {
        const startOf6m = new Date(now.getFullYear(), now.getMonth() - 5, 1);
        return orderDate >= startOf6m;
      } else if (period === "Year") {
        const startOfYear = new Date(now.getFullYear(), 0, 1);
        return orderDate >= startOfYear;
      }

      return true;
    });
  }, [orders, period]);

  // Calculate counts from filtered orders
  const { dineIn, takeaway, online, total } = useMemo(() => {
    let d = 0, t = 0, o = 0;
    filteredOrders.forEach(order => {
      if (order.orderType === "Dine-In") d++;
      else if (order.orderType === "Takeaway") t++;
      else if (order.orderType === "Online") o++;
    });
    return { dineIn: d, takeaway: t, online: o, total: d + t + o };
  }, [filteredOrders]);

  const c = 251.327;
  const dDash = total > 0 ? (dineIn / total) * c : 0;
  const tDash = total > 0 ? (takeaway / total) * c : 0;
  const oDash = total > 0 ? (online / total) * c : 0;

  return (
    <div className="om-top-card om-types-donut">
      <div className="om-top-card-header">
        <h3 className="om-top-card-title">Order Types</h3>
        <div style={{ position: 'relative' }}>
          <div
            className="om-top-dropdown"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            {period} <ChevronDown size={14} />
          </div>
          {isDropdownOpen && (
            <div style={{
              position: 'absolute', top: '100%', right: 0, marginTop: '4px',
              background: '#1d1f27', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px',
              boxShadow: '0 12px 28px rgba(0,0,0,0.55)', zIndex: 100, minWidth: '120px', overflow: 'hidden'
            }}>
              {DONUT_PERIODS.map(p => (
                <div
                  key={p}
                  onClick={() => { setPeriod(p); setIsDropdownOpen(false); }}
                  style={{
                    padding: '10px 16px', fontSize: '13px', cursor: 'pointer',
                    background: period === p ? 'rgba(56,106,232,0.16)' : 'transparent',
                    color: period === p ? '#8aa0ff' : '#e2e2ec',
                    fontWeight: period === p ? 'bold' : 'normal',
                  }}
                  onMouseEnter={(e) => { if (period !== p) e.currentTarget.style.background = 'rgba(255,255,255,0.06)' }}
                  onMouseLeave={(e) => { if (period !== p) e.currentTarget.style.background = 'transparent' }}
                >
                  {p}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="om-donut-layout">
        <div className="om-donut-graphic">
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="16" />
            <circle cx="50" cy="50" r="40" fill="none" stroke={DONUT_COLORS["Online"]} strokeWidth="16" strokeDasharray={`${oDash} ${c}`} strokeDashoffset={-(dDash + tDash)} />
            <circle cx="50" cy="50" r="40" fill="none" stroke={DONUT_COLORS["Takeaway"]} strokeWidth="16" strokeDasharray={`${tDash} ${c}`} strokeDashoffset={-dDash} />
            <circle cx="50" cy="50" r="40" fill="none" stroke={DONUT_COLORS["Dine-In"]} strokeWidth="16" strokeDasharray={`${dDash} ${c}`} strokeDashoffset="0" />
          </svg>
          <div className="om-donut-center-text">
            <span className="om-donut-label">Total Order</span>
            <span className="om-donut-val">{total}</span>
          </div>
        </div>

        <div className="om-donut-legend">
          <div className="om-legend-item">
            <span className="om-legend-color" style={{ background: DONUT_COLORS["Dine-In"] }} />
            <div className="om-legend-text">
              <span className="om-l-title">Dine In</span>
              <span className="om-l-val">{dineIn}</span>
            </div>
          </div>
          <div className="om-legend-item">
            <span className="om-legend-color" style={{ background: DONUT_COLORS["Takeaway"] }} />
            <div className="om-legend-text">
              <span className="om-l-title">Takeaway</span>
              <span className="om-l-val">{takeaway}</span>
            </div>
          </div>
          <div className="om-legend-item">
            <span className="om-legend-color" style={{ background: DONUT_COLORS["Online"] }} />
            <div className="om-legend-text">
              <span className="om-l-title">Online</span>
              <span className="om-l-val">{online}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Order Detail Modal ───────────────────────────────────────────────────────

function OrderModal({
  order,
  onClose,
}: {
  order: Order;
  onClose: () => void;
}) {
  const itemName = order.items.split(" ×")[0];
  const itemQty = order.items.split(" ×")[1] ?? "1";

  return (
    <div
      className="om-modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Order details for ${order.id}`}
    >
      <div
        className="om-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="om-modal-header">
          <div>
            <h2 className="om-modal-title">Order Details</h2>
            <span className="om-modal-subtitle">{order.id}</span>
          </div>
          <button
            className="om-modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="om-modal-section">
          <div className="om-modal-customer">
            <div
              className="om-avatar om-avatar--lg"
              style={{ background: avatarColor(order.customer) }}
            >
              {initials(order.customer)}
            </div>
            <div>
              <div className="om-modal-cname">{order.customer}</div>
              <div className="om-type-cell" style={{ marginTop: 4 }}>
                <span
                  className="om-type-dot"
                  style={{ background: TYPE_COLORS[order.orderType] }}
                />
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                  {order.orderType}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="om-modal-section om-modal-grid">
          <div className="om-modal-field">
            <span className="om-modal-field-label">Date</span>
            <span className="om-modal-field-value">{order.date}</span>
          </div>
          <div className="om-modal-field">
            <span className="om-modal-field-label">Time</span>
            <span className="om-modal-field-value">{order.time}</span>
          </div>
          <div className="om-modal-field">
            <span className="om-modal-field-label">Quantity</span>
            <span className="om-modal-field-value">{order.qty} item{order.qty !== 1 ? "s" : ""}</span>
          </div>
          <div className="om-modal-field">
            <span className="om-modal-field-label">Amount</span>
            <span className="om-modal-field-value om-modal-amount">₹{order.amount.toFixed(2)}</span>
          </div>
        </div>

        <div className="om-modal-section">
          <span className="om-modal-field-label" style={{ display: "block", marginBottom: 10 }}>
            Order Items
          </span>
          <div className="om-modal-item-row">
            <div className="om-modal-item-bullet" />
            <div>
              <div className="om-item-name">{itemName}</div>
              <div className="om-item-meta">Qty: {itemQty}</div>
            </div>
            <div className="om-modal-item-price">₹{order.amount.toFixed(2)}</div>
          </div>
        </div>

        <div className="om-modal-section om-modal-status-row">
          <span className="om-modal-field-label">Status</span>
          <span className={badgeClass(order.status)}>{order.status}</span>
        </div>

        <div className="om-modal-footer">
          <button className="om-action-btn" onClick={onClose}>
            Close
          </button>
          <button className="om-action-btn primary">
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function OrdersManagement(_props: any) {
  const restaurantId = getPrincipal()?.restaurantId || "";

  // ── Live data state
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // ── Filter state
  const [activeFilter, setActiveFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [orderTypeFilter, setOrderTypeFilter] = useState<string>("All Types");
  const [dateFilter, setDateFilter] = useState<string>("Today");

  // ── Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // ── Modal state
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // ── Fetch logic
  const fetchOrders = useCallback(async () => {
    if (!restaurantId) return;
    try {
      setIsLoading(true);
      const res = await fetch(`${API_URL}/orders/${restaurantId}`);
      if (!res.ok) throw new Error(`HTTP error: ${res.status}`);
      const data = await res.json();
      setAllOrders(data.orders || []);
    } catch (err) {
      console.error("[OrdersManagement] Failed to fetch orders:", err);
    } finally {
      setIsLoading(false);
    }
  }, [restaurantId]);

  // ── Initial load
  useEffect(() => {
    if (restaurantId) fetchOrders();
    else setIsLoading(false);
  }, [fetchOrders, restaurantId]);

  // ── WebSocket
  useEffect(() => {
    if (!restaurantId) return;
    const socket = io(SOCKET_URL, {
      extraHeaders: { 'Bypass-Tunnel-Reminder': 'true' },
    });
    socket.on("connect", () => { socket.emit("join_restaurant", { restaurantId }); fetchOrders(); });
    socket.on("new_order", () => fetchOrders());
    socket.on("order_updated", () => fetchOrders());
    return () => { socket.disconnect(); };
  }, [restaurantId, fetchOrders]);

  if (!restaurantId) {
    return (
      <div className="om-page" style={{ padding: "60px 20px", textAlign: "center" }}>
        <h2 style={{ color: "var(--text-main)", marginBottom: 12 }}>🚨 Missing Restaurant ID</h2>
        <p style={{ color: "var(--text-muted)", fontSize: "15px", lineHeight: "1.6" }}>
          The Orders Dashboard cannot fetch data because the <b>restaurantId</b> is missing.<br />
          Ensure you are passing <code>restaurantId</code> as a prop in your router.
        </p>
      </div>
    );
  }

  // ── Dynamic Top Stats Calculator
  const stats = useMemo(() => {
    let onProcess = 0, completed = 0, cancelled = 0;
    let dineIn = 0, takeaway = 0, online = 0;

    allOrders.forEach(o => {
      if (o.status === "On Process") onProcess++;
      if (o.status === "Completed") completed++;
      if (o.status === "Cancelled") cancelled++;

      if (o.orderType === "Dine-In") dineIn++;
      if (o.orderType === "Takeaway") takeaway++;
      if (o.orderType === "Online") online++;
    });

    return { total: allOrders.length, onProcess, completed, cancelled, dineIn, takeaway, online };
  }, [allOrders]);

  const filteredOrders = useMemo<Order[]>(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    return allOrders.filter((o) => {
      const matchesStatus = activeFilter === "All" || o.status === activeFilter;
      const matchesSearch = searchQuery === "" ||
        o.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.customer.toLowerCase().includes(searchQuery.toLowerCase()) ||
        o.items.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = orderTypeFilter === "All Types" || o.orderType === orderTypeFilter;

      let matchesDate = true;
      if (o.date) {
        const [yy, mm, dd] = o.date.split("-").map(Number);
        const orderDate = new Date(yy, mm - 1, dd);

        if (dateFilter === "Today") {
          matchesDate = orderDate.getTime() === now.getTime();
        } else if (dateFilter === "This Week") {
          const startOfWeek = new Date(now);
          startOfWeek.setDate(now.getDate() - now.getDay());
          matchesDate = orderDate >= startOfWeek;
        } else if (dateFilter === "This Month") {
          const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
          matchesDate = orderDate >= startOfMonth;
        } else if (dateFilter === "6 Months") {
          const startOf6m = new Date(now.getFullYear(), now.getMonth() - 5, 1);
          matchesDate = orderDate >= startOf6m;
        } else if (dateFilter === "Year") {
          const startOfYear = new Date(now.getFullYear(), 0, 1);
          matchesDate = orderDate >= startOfYear;
        }
      }

      return matchesStatus && matchesSearch && matchesType && matchesDate;
    });
  }, [allOrders, activeFilter, searchQuery, orderTypeFilter, dateFilter]);

  // ── Status counts for filter tabs
  const statusCounts = useMemo(() => {
    const map: Record<string, number> = { All: allOrders.length };
    allOrders.forEach((o) => {
      map[o.status] = (map[o.status] ?? 0) + 1;
    });
    return map;
  }, [allOrders]);

  // ── Pagination
  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, safePage, pageSize]);

  const handleFilterChange = (key: string) => {
    setActiveFilter(key);
    setCurrentPage(1);
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  const pageButtons = useMemo(() => {
    const pages: (number | "…")[] = [];
    if (totalPages <= 6) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safePage > 3) pages.push("…");
      for (
        let i = Math.max(2, safePage - 1);
        i <= Math.min(totalPages - 1, safePage + 1);
        i++
      ) pages.push(i);
      if (safePage < totalPages - 2) pages.push("…");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, safePage]);

  const showingFrom = filteredOrders.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const showingTo = Math.min(safePage * pageSize, filteredOrders.length);

  // ─── Multi-Sheet Excel Export Logic ────────────────────────────────
  // const handleExportExcel = () => {
  //   const wb = XLSX.utils.book_new();

  //   const formatDataForExcel = (ordersList: Order[]) => {
  //     return ordersList.map(o => ({
  //       "Order ID": o.id,
  //       "Date": o.date,
  //       "Time": o.time,
  //       "Customer Name": o.customer,
  //       "Order Type": o.orderType,
  //       "Items": o.items,
  //       "Quantity": o.qty,
  //       "Amount ($)": o.amount,
  //       "Status": o.status
  //     }));
  //   };

  //   const onlineData = formatDataForExcel(allOrders.filter(o => o.orderType === "Online"));
  //   const dineInData = formatDataForExcel(allOrders.filter(o => o.orderType === "Dine-In"));
  //   const takeawayData = formatDataForExcel(allOrders.filter(o => o.orderType === "Takeaway"));

  //   const wsOnline = XLSX.utils.json_to_sheet(onlineData);
  //   const wsDineIn = XLSX.utils.json_to_sheet(dineInData);
  //   const wsTakeaway = XLSX.utils.json_to_sheet(takeawayData);

  //   XLSX.utils.book_append_sheet(wb, wsOnline, "Online Orders");
  //   XLSX.utils.book_append_sheet(wb, wsDineIn, "Dine-In Orders");
  //   XLSX.utils.book_append_sheet(wb, wsTakeaway, "Takeaway Orders");

  //   XLSX.writeFile(wb, "Restaurant_Orders_Export.xlsx");
  // };
  // ─── Multi-Sheet Excel Export Logic ────────────────────────────────
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const formatDataForExcel = (ordersList: Order[]) => {
      return ordersList.map(o => ({
        "Order ID": o.id,
        "Date": o.date,
        "Time": o.time,
        "Customer Name": o.customer,
        "Order Type": o.orderType,
        "Items": o.items,
        "Quantity": o.qty,
        "Amount (₹)": o.amount,
        "Status": o.status
      }));
    };

    // Using filteredOrders instead of allOrders to export only the currently filtered data
    const onlineData = formatDataForExcel(filteredOrders.filter(o => o.orderType === "Online"));
    const dineInData = formatDataForExcel(filteredOrders.filter(o => o.orderType === "Dine-In"));
    const takeawayData = formatDataForExcel(filteredOrders.filter(o => o.orderType === "Takeaway"));

    const wsOnline = XLSX.utils.json_to_sheet(onlineData);
    const wsDineIn = XLSX.utils.json_to_sheet(dineInData);
    const wsTakeaway = XLSX.utils.json_to_sheet(takeawayData);

    XLSX.utils.book_append_sheet(wb, wsOnline, "Online Orders");
    XLSX.utils.book_append_sheet(wb, wsDineIn, "Dine-In Orders");
    XLSX.utils.book_append_sheet(wb, wsTakeaway, "Takeaway Orders");

    XLSX.writeFile(wb, "Restaurant_Orders_Export.xlsx");
  };

  // ─── Shared Pagination Block ─

  const PaginationBar = () => (
    <div className="om-pagination">
      <div className="om-pagination-info">
        Showing
        <div className="om-select-wrap">
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
            aria-label="Rows per page"
          >
            {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <span className="om-select-chevron"><ChevronDown size={12} /></span>
        </div>
        {filteredOrders.length > 0
          ? `out of ${filteredOrders.length} (${showingFrom}–${showingTo})`
          : "0 results"}
      </div>

      <div className="om-pagination-controls">
        <button
          className="om-page-btn"
          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          disabled={safePage === 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={14} />
        </button>

        {pageButtons.map((p, idx) =>
          p === "…" ? (
            <span key={`dots-${idx}`} className="om-page-dots">…</span>
          ) : (
            <button
              key={p}
              className={`om-page-btn ${safePage === p ? "active" : ""}`}
              onClick={() => setCurrentPage(p as number)}
              aria-label={`Page ${p}`}
              aria-current={safePage === p ? "page" : undefined}
            >
              {p}
            </button>
          )
        )}

        <button
          className="om-page-btn"
          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          disabled={safePage === totalPages}
          aria-label="Next page"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="om-page">

      <div className="om-page-header">

      </div>

      <div className="om-top-dashboard">
        <MiniStatsGrid
          total={stats.total}
          onProcess={stats.onProcess}
          completed={stats.completed}
          cancelled={stats.cancelled}
        />
        <OverviewLineChart orders={allOrders} />
        <OrderTypesDonut orders={allOrders} />
      </div>

      <div className="om-filter-strip">
        {STATUS_FILTERS.map(({ label, key, color }) => (
          <button
            key={key}
            className={`om-filter-tab ${activeFilter === key ? "active" : ""}`}
            onClick={() => handleFilterChange(key)}
          >
            <span className="om-filter-dot" style={{ background: color }} />
            {label}
            <span className="om-filter-count">{statusCounts[key] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="om-toolbar">
        <div className="om-search-wrap">
          <span className="om-search-icon"><Search size={14} /></span>
          <input
            type="text"
            className="om-search-input"
            placeholder="Search order ID, customer, etc."
            value={searchQuery}
            onChange={handleSearch}
          />
        </div>

        <div className="om-select-wrap">
          <select
            value={orderTypeFilter}
            onChange={(e) => { setOrderTypeFilter(e.target.value); setCurrentPage(1); }}
            aria-label="Filter by order type"
          >
            <option value="All Types">All Types</option>
            {ORDER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <span className="om-select-chevron"><ChevronDown size={13} /></span>
        </div>

        <div className="om-select-wrap">
          <select
            value={dateFilter}
            onChange={(e) => { setDateFilter(e.target.value); setCurrentPage(1); }}
            aria-label="Filter by date range"
          >
            {["Today", "This Week", "This Month", "6 Months", "Year"].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <span className="om-select-chevron"><ChevronDown size={13} /></span>
        </div>

        <div className="om-toolbar-spacer" />

        <button
          className="om-action-btn primary"
          title="Export orders to Excel"
          onClick={handleExportExcel}
        >
          <Download size={14} />
          Export
        </button>
      </div>

      {/* ─── Single Table Card with both desktop table and mobile cards ─── */}
      <div className="om-table-card">
        {/* Desktop Table (hidden on mobile via CSS) */}
        <div className="om-table-wrap">
          <table className="om-table">
            <thead>
              <tr>
                <th className="om-th-check">
                  <input type="checkbox" className="om-checkbox" aria-label="Select all" />
                </th>
                {[
                  "Order ID",
                  "Date",
                  "Customer",
                  "Order Type",
                  "Items",
                  "Qty",
                  "Amount",
                  "Status",
                  "Action",
                ].map((h) => (
                  <th key={h}>
                    {h !== "Action" ? (
                      <span className="om-th-sort">
                        {h}
                        <ChevronDown size={11} />
                      </span>
                    ) : h}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={10}
                    style={{
                      textAlign: "center",
                      padding: "48px 20px",
                      color: "var(--text-muted)",
                      fontSize: "14px",
                      fontWeight: 600,
                    }}
                  >
                    Loading live orders...
                  </td>
                </tr>
              ) : paginatedOrders.length > 0 ? (
                paginatedOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="om-td-check">
                      <input
                        type="checkbox"
                        className="om-checkbox"
                        aria-label={`Select ${order.id}`}
                      />
                    </td>
                    <td className="om-td-id">{order.id}</td>
                    <td>
                      <div className="om-td-date">
                        <span className="om-date-primary">{order.date}</span>
                        <span className="om-date-secondary">{order.time}</span>
                      </div>
                    </td>
                    <td>
                      <div className="om-customer-cell">
                        <div
                          className="om-avatar"
                          style={{ background: avatarColor(order.customer) }}
                          aria-hidden="true"
                        >
                          {initials(order.customer)}
                        </div>
                        <span className="om-customer-name">{order.customer}</span>
                      </div>
                    </td>
                    <td>
                      <div className="om-type-cell">
                        <span
                          className="om-type-dot"
                          style={{ background: TYPE_COLORS[order.orderType] }}
                        />
                        {order.orderType}
                      </div>
                    </td>
                    <td>
                      <div className="om-items-cell">
                        <span className="om-item-name">
                          {order.items.split(" ×")[0]}
                        </span>
                        <span className="om-item-meta">
                          ×{order.items.split(" ×")[1] ?? "1"}&nbsp;
                          item{Number(order.items.split(" ×")[1] ?? "1") !== 1 ? "s" : ""}
                        </span>
                      </div>
                    </td>
                    <td style={{ fontWeight: 600 }}>{order.qty}</td>
                    <td className="om-td-amount">₹{order.amount.toFixed(2)}</td>
                    <td>
                      <span className={badgeClass(order.status)}>{order.status}</span>
                    </td>
                    <td>
                      <button
                        className="om-more-btn"
                        onClick={() => setSelectedOrder(order)}
                        aria-label={`View details for ${order.id}`}
                      >
                        More
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={10}
                    style={{
                      textAlign: "center",
                      padding: "48px 20px",
                      color: "var(--text-muted)",
                      fontSize: "14px",
                      fontWeight: 600,
                    }}
                  >
                    No orders match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Order Cards (hidden on desktop via CSS) */}
        <div className="om-mobile-cards">
          {isLoading ? (
            <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-muted)", fontSize: "14px", fontWeight: 600 }}>
              Loading live orders...
            </div>
          ) : paginatedOrders.length > 0 ? (
            paginatedOrders.map((order) => {
              const itemName = order.items.split(" ×")[0];
              const itemQty = order.items.split(" ×")[1] ?? "1";
              return (
                <div key={`card-${order.id}`} className="om-card">
                  <div className="om-card-header">
                    <div className="om-card-customer">
                      <div
                        className="om-card-avatar"
                        style={{ background: avatarColor(order.customer) }}
                        aria-hidden="true"
                      >
                        {initials(order.customer)}
                      </div>
                      <div>
                        <div className="om-card-name">{order.customer}</div>
                        <div className="om-card-meta">{order.id} &bull; {order.time}</div>
                      </div>
                    </div>
                    <span className={badgeClass(order.status)}>{order.status}</span>
                  </div>

                  <div className="om-card-divider" />

                  <div className="om-card-body">
                    <div className="om-card-items">
                      <div className="om-card-item-name">{itemName}</div>
                      <div className="om-card-item-info">
                        <span className="om-card-qty">{itemQty} item{Number(itemQty) !== 1 ? "s" : ""}</span>
                        <span className="om-card-sep">&bull;</span>
                        <div className="om-card-type">
                          <span
                            className="om-card-type-dot"
                            style={{ background: TYPE_COLORS[order.orderType] }}
                          />
                          {order.orderType}
                        </div>
                      </div>
                    </div>
                    <div className="om-card-amount">₹{order.amount.toFixed(2)}</div>
                  </div>

                  <button
                    className="om-card-view-btn"
                    onClick={() => setSelectedOrder(order)}
                    aria-label={`View details for ${order.id}`}
                  >
                    View Details
                  </button>
                </div>
              );
            })
          ) : (
            <div style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-muted)", fontSize: "14px", fontWeight: 600 }}>
              No orders match your current filters.
            </div>
          )}
        </div>

        <PaginationBar />
      </div>

      {selectedOrder && (
        <OrderModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
        />
      )}

    </div>
  );
}