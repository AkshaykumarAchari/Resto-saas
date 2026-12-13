import { apiFetch as fetch } from '../../../../utils/apiFetch';
import React, { useState, useEffect } from "react";
import {
  ShoppingBag, Calendar, Package, TrendingUp, TrendingDown, Users, DollarSign,
  Search, ChevronDown, MoreHorizontal, ChevronRight, LucideIcon, Coffee
} from "lucide-react";
import { io } from "../../../../utils/secureSocket";
import "./HomePage.css";
import { API_URL, SOCKET_URL } from '../../../../config';

// ─── Interfaces ────────────────────────────────────────────────────────────

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  delta: string;
  positive: boolean;
}

interface ReviewCardProps {
  title: string;
  img: string;
  text: string;
  author: string;
  date: string;
  rating: number;
}

interface TrendingItemProps {
  title: string;
  cat: string;
  rating: number;
  reviews: number;
  price: string;
  img: string;
}

interface ActivityItemProps {
  icon: React.ReactNode;
  name: string;
  role: string;
  action: string;
  time: string;
}

interface ChartDataPoint {
  month: string;
  year: number;
  income: number;
  expense: number;
}

interface DonutDataPoint {
  label: string;
  pct: number;
  color: string;
}

interface OrderBarDataPoint {
  label: string;
  count: number;
}

interface OrderTypeDataPoint {
  label: string;
  count: number;
  pct: number;
}

interface Order {
  id: string;
  menu: string;
  cat: string;
  qty: number;
  amount: string;
  customer: string;
  status: string;
  img: string;
}

// ─── Stat Card ─────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, delta, positive }: StatCardProps) {
  return (
    <div className="stat-card">
      <div className="stat-icon-wrap">
        <Icon size={22} />
      </div>
      <div className="stat-body">
        <span className="stat-label">{label}</span>
        <div className="stat-dev">
          <span className="stat-value">{value}</span>
          <span className={`stat-delta ${positive ? "positive" : "negative"}`}>
            {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {delta}
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── REVENUE CHART ──────────────────────────────────────────────
function RevenueChart({
  chartData,
  totalRevenue,
  revenuePeriod,
  setRevenuePeriod
}: {
  chartData: ChartDataPoint[],
  totalRevenue: string,
  revenuePeriod: string,
  setRevenuePeriod: (val: string) => void
}) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const data = chartData && chartData.length > 0 ? chartData : [
    { month: "Mar", income: 0, expense: 0, year: 2025 }, { month: "Apr", income: 0, expense: 0, year: 2025 },
    { month: "May", income: 0, expense: 0, year: 2025 }, { month: "Jun", income: 0, expense: 0, year: 2025 },
    { month: "Jul", income: 0, expense: 0, year: 2025 }, { month: "Aug", income: 0, expense: 0, year: 2025 },
    { month: "Sep", income: 0, expense: 0, year: 2025 }, { month: "Oct", income: 0, expense: 0, year: 2025 }
  ];

  const width = 450;
  const height = 120;

  const maxRaw = Math.max(...data.map(d => Math.max(d.income, d.expense)), 100);
  const maxVal = Math.ceil(maxRaw / 10) * 10;
  const xStep = width / (data.length - 1 || 1);

  const getY = (val: number) => height - ((val / maxVal) * (height - 20)) - 10;

  const formatYLabel = (val: number) => {
    if (val >= 1000) return (val / 1000).toFixed(1).replace('.0', '') + 'K';
    return Math.round(val).toString();
  };

  const getPath = (key: 'income' | 'expense') => {
    let path = `M0,${getY(data[0][key])}`;
    for (let i = 1; i < data.length; i++) {
      const prevX = (i - 1) * xStep;
      const prevY = getY(data[i - 1][key]);
      const currX = i * xStep;
      const currY = getY(data[i][key]);
      const cpX1 = prevX + (currX - prevX) / 2;
      const cpX2 = currX - (currX - prevX) / 2;
      path += ` C${cpX1},${prevY} ${cpX2},${currY} ${currX},${currY}`;
    }
    return path;
  };

  const incomeLine = getPath('income');
  const expenseLine = getPath('expense');

  const activeIdx = hoverIndex !== null ? hoverIndex : data.length - 1;
  const activeData = data[activeIdx];
  const activeX = activeIdx * xStep;
  const activeY = getY(activeData.income);

  const isHovering = hoverIndex !== null;

  return (
    <div className="chart-card">
      <style>{`
        @keyframes revealChartWipe {
          0% { clip-path: inset(0 100% 0 0); opacity: 0; }
          100% { clip-path: inset(0 0 0 0); opacity: 1; }
        }
      `}</style>

      <div className="chart-card-header">
        <div>
          <span className="chart-label">Total Revenue</span>
          <div className="chart-value">{totalRevenue}</div>
        </div>

        <div style={{ position: 'relative' }}>
          <div
            className="dropdown-btn"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            {revenuePeriod} <ChevronDown size={14} />
          </div>

          {isDropdownOpen && (
            <div style={{
              position: 'absolute', top: '100%', right: 0, marginTop: '4px',
              background: '#fff', border: '1px solid var(--border)', borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 100, minWidth: '120px', overflow: 'hidden'
            }}>
              {['This Week', 'A Month', '3 Months', '6 Months', 'Year'].map(period => (
                <div
                  key={period}
                  onClick={() => { setRevenuePeriod(period); setIsDropdownOpen(false); }}
                  style={{
                    padding: '10px 16px', fontSize: '13px', cursor: 'pointer',
                    background: revenuePeriod === period ? 'rgba(249, 115, 22, 0.1)' : '#fff',
                    color: revenuePeriod === period ? 'var(--accent-gold, #ffb703)' : '#333',
                    fontWeight: revenuePeriod === period ? 'bold' : 'normal',
                    transition: 'background 0.2s'
                  }}
                  onMouseEnter={(e) => { if (revenuePeriod !== period) e.currentTarget.style.background = '#f5f5f5'; }}
                  onMouseLeave={(e) => { if (revenuePeriod !== period) e.currentTarget.style.background = '#fff'; }}
                >
                  {period}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', marginTop: '20px', gap: '15px' }}>

        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', paddingBottom: '20px', textAlign: 'right', color: 'var(--text-muted)', fontSize: '11px', fontWeight: 600, minWidth: '25px' }}>
          <span>{formatYLabel(maxVal)}</span>
          <span>{formatYLabel(maxVal * 0.75)}</span>
          <span>{formatYLabel(maxVal * 0.5)}</span>
          <span>{formatYLabel(maxVal * 0.25)}</span>
          <span>0</span>
        </div>

        <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column' }} onMouseLeave={() => setHoverIndex(null)}>

          <div
            className="chart-highlight"
            style={{
              position: 'absolute',
              left: `calc(${(activeIdx / (data.length - 1 || 1)) * 100}%)`,
              top: `${activeY - 50}px`,
              transform: 'translateX(-50%)',
              zIndex: 10,
              pointerEvents: 'none',
              opacity: isHovering ? 1 : 0,
              transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
            }}
          >
            <span>{activeData.month} {activeData.year}</span>
            <strong>₹{activeData.income.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ↑</strong>
          </div>

          <svg key={revenuePeriod + data.length} viewBox={`0 0 ${width} ${height}`} className="sparkline" preserveAspectRatio="none" style={{ width: '100%', height: '120px', overflow: 'visible', animation: 'revealChartWipe 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}>
            <defs>
              <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent-gold, #ffb703)" stopOpacity="0.25" />
                <stop offset="100%" stopColor="var(--accent-gold, #ffb703)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map(pct => {
              const y = height - (pct * (height - 20)) - 10;
              return <line key={pct} x1="0" y1={y} x2={width} y2={y} stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" opacity="0.3" />
            })}

            <line
              x1={activeX} y1={activeY}
              x2={activeX} y2={height}
              stroke="var(--border)" strokeWidth="1.5" strokeDasharray="4 4"
              opacity={isHovering ? 0.8 : 0}
              style={{ transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)' }}
            />

            <path d={incomeLine + ` L${width},${height} L0,${height} Z`} fill="url(#incomeGrad)" />
            <path d={incomeLine} fill="none" stroke="var(--accent-gold, #ffb703)" strokeWidth="2.5" strokeLinecap="round" />
            <path d={expenseLine} fill="none" stroke="var(--text-muted, #888)" strokeWidth="2" strokeLinecap="round" strokeDasharray="5 3" />

            <circle
              cx={activeX} cy={activeY}
              r="5" fill="#fff" stroke="var(--accent-gold, #ffb703)" strokeWidth="2.5"
              opacity={isHovering ? 1 : 0}
              style={{ transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)' }}
            />

            {data.map((_, i) => (
              <rect
                key={i}
                x={i === 0 ? 0 : (i * xStep) - (xStep / 2)}
                y={0}
                width={i === 0 || i === data.length - 1 ? xStep / 2 : xStep}
                height={height}
                fill="transparent"
                onMouseEnter={() => setHoverIndex(i)}
                style={{ cursor: 'crosshair', outline: 'none' }}
              />
            ))}
          </svg>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', color: 'var(--text-muted)', fontSize: '11px', fontWeight: 600 }}>
            {data.map((m, i) => (
              <span key={i} style={{ color: activeIdx === i && isHovering ? 'var(--accent-gold, #ffb703)' : 'inherit', transition: 'color 0.2s' }}>
                {m.month}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="chart-legend" style={{ marginTop: '15px' }}>
        <span className="legend-dot" style={{ background: "var(--accent-gold, #ffb703)" }} /> Income
        <span className="legend-dot" style={{ background: "var(--text-muted, #888)" }} /> Expense
      </div>
    </div>
  );
}

// ─── DONUT CHART ───────────────────────────────────────────────────────────
function DonutChart({
  donutData,
  donutPeriod,
  setDonutPeriod
}: {
  donutData: DonutDataPoint[],
  donutPeriod: string,
  setDonutPeriod: (val: string) => void
}) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const segments = donutData && donutData.length > 0 ? donutData : [
    { label: "No Data", pct: 100, color: "#e5e7eb" }
  ];

  const r = 42, cx = 60, cy = 60, stroke = 18;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="chart-card">
      <div className="chart-card-header">
        <span className="chart-label">Top Categories</span>

        <div style={{ position: 'relative' }}>
          <div
            className="dropdown-btn"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            {donutPeriod} <ChevronDown size={14} />
          </div>

          {isDropdownOpen && (
            <div style={{
              position: 'absolute', top: '100%', right: 0, marginTop: '4px',
              background: '#fff', border: '1px solid var(--border)', borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 100, minWidth: '120px', overflow: 'hidden'
            }}>
              {['This Week', 'This Month', '6 Months', 'Year'].map(period => (
                <div
                  key={period}
                  onClick={() => { setDonutPeriod(period); setIsDropdownOpen(false); }}
                  style={{
                    padding: '10px 16px', fontSize: '13px', cursor: 'pointer',
                    background: donutPeriod === period ? 'rgba(249, 115, 22, 0.1)' : '#fff',
                    color: donutPeriod === period ? 'var(--accent-gold, #ffb703)' : '#333',
                    fontWeight: donutPeriod === period ? 'bold' : 'normal',
                    transition: 'background 0.2s'
                  }}
                  onMouseEnter={(e) => { if (donutPeriod !== period) e.currentTarget.style.background = '#f5f5f5'; }}
                  onMouseLeave={(e) => { if (donutPeriod !== period) e.currentTarget.style.background = '#fff'; }}
                >
                  {period}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="donut-wrap" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '10px' }}>
        <svg key={donutPeriod + segments.length} viewBox="0 0 120 120" width="160" height="160" style={{ animation: 'revealChartWipe 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards' }}>
          {segments.map(({ pct, color }, i) => {
            const dashLength = Math.max(0, ((pct / 100) * circ) - 2);
            const gapLength = circ - dashLength;

            const el = (
              <circle
                key={i}
                cx={cx} cy={cy} r={r}
                fill="none"
                stroke={color}
                strokeWidth={stroke}
                strokeDasharray={`${dashLength} ${gapLength}`}
                strokeDashoffset={-offset}
                style={{ transform: "rotate(-90deg)", transformOrigin: "60px 60px", transition: 'all 0.5s' }}
              />
            );
            offset += (pct / 100) * circ;
            return el;
          })}
        </svg>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 20px', marginTop: '25px', width: '100%', padding: '0 10px' }}>
          {segments.map(({ label, pct, color }) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ background: color, width: '10px', height: '10px', borderRadius: '3px', flexShrink: 0 }} />
              <span style={{ fontSize: '13px', color: 'var(--text-main)', fontWeight: 600, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{pct}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── ORDERS BAR CHART  ───────────────
function OrdersBarChart({
  chartData,
  ordersPeriod,
  setOrdersPeriod
}: {
  chartData: OrderBarDataPoint[];
  ordersPeriod: string;
  setOrdersPeriod: (val: string) => void;
}) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const data = chartData && chartData.length > 0 ? chartData : [
    { label: "Mon", count: 0 }, { label: "Tue", count: 0 },
    { label: "Wed", count: 0 }, { label: "Thu", count: 0 },
    { label: "Fri", count: 0 }, { label: "Sat", count: 0 },
    { label: "Sun", count: 0 }
  ];

  const maxVal = 500;

  return (
    <div className="chart-card chart-card--wide" style={{ display: 'flex', flexDirection: 'column' }}>

      <style>{`
        @keyframes growBar {
          from { transform: scaleY(0); opacity: 0; }
          to { transform: scaleY(1); opacity: 1; }
        }
      `}</style>

      <div className="chart-card-header" style={{ marginBottom: '20px' }}>
        <span className="chart-label">Orders Overview</span>
        <div style={{ position: 'relative' }}>
          <div
            className="dropdown-btn"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            {ordersPeriod} <ChevronDown size={14} />
          </div>
          {isDropdownOpen && (
            <div style={{
              position: 'absolute', top: '100%', right: 0, marginTop: '4px',
              background: '#fff', border: '1px solid var(--border)', borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 100, minWidth: '120px', overflow: 'hidden'
            }}>
              {['This Week', 'Last Week', 'This Month'].map(period => (
                <div
                  key={period}
                  onClick={() => { setOrdersPeriod(period); setIsDropdownOpen(false); }}
                  style={{
                    padding: '10px 16px', fontSize: '13px', cursor: 'pointer',
                    background: ordersPeriod === period ? 'rgba(249, 115, 22, 0.1)' : '#fff',
                    color: ordersPeriod === period ? 'var(--accent-gold, #F97316)' : '#333',
                    fontWeight: ordersPeriod === period ? 'bold' : 'normal',
                    transition: 'background 0.2s'
                  }}
                  onMouseEnter={(e) => { if (ordersPeriod !== period) e.currentTarget.style.background = '#f5f5f5'; }}
                  onMouseLeave={(e) => { if (ordersPeriod !== period) e.currentTarget.style.background = '#fff'; }}
                >
                  {period}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flex: 1, position: 'relative' }}>

        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', paddingBottom: '24px', textAlign: 'right', color: 'var(--text-muted)', fontSize: '11px', fontWeight: 600, minWidth: '25px', zIndex: 2 }}>
          <span>500</span>
          <span>400</span>
          <span>300</span>
          <span>200</span>
          <span>100</span>
          <span>0</span>
        </div>

        <div style={{ flex: 1, position: 'relative', marginLeft: '15px' }} onMouseLeave={() => setHoverIndex(null)}>

          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', zIndex: 0 }}>
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} style={{ borderTop: '1px solid var(--border)', opacity: 0.3, width: '100%', height: 0 }}></div>
            ))}
          </div>

          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', justifyContent: 'space-around', alignItems: 'flex-end', paddingBottom: '24px', zIndex: 1 }}>
            {data.map((d, i) => {
              const heightPct = maxVal > 0 ? (d.count / maxVal) * 100 : 0;
              const isHovered = hoverIndex === i;

              return (
                <div
                  key={i}
                  onMouseEnter={() => setHoverIndex(i)}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', width: '12%', position: 'relative', cursor: 'pointer' }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      top: `calc(${100 - heightPct}% - 40px)`,
                      background: '#1f2937',
                      color: '#fff',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      textAlign: 'center',
                      whiteSpace: 'nowrap',
                      opacity: isHovered ? 1 : 0,
                      transform: isHovered ? 'translateY(0)' : 'translateY(5px)',
                      transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                      pointerEvents: 'none',
                      boxShadow: '0 8px 16px rgba(0,0,0,0.12)',
                      zIndex: 10
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', justifyContent: 'center' }}>
                      <span style={{ fontSize: '16px', fontWeight: 700, lineHeight: 1 }}>{d.count}</span>
                      <span style={{ fontSize: '11px', fontWeight: 400, color: '#d1d5db' }}>orders</span>
                    </div>
                  </div>

                  <div
                    style={{
                      width: '100%',
                      height: `${heightPct}%`,
                      minHeight: heightPct > 0 ? '4px' : '0',
                      background: isHovered ? '#F97316' : 'rgba(249, 115, 22, 0.15)',
                      borderRadius: '6px',
                      transformOrigin: 'bottom',
                      animation: 'growBar 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                      transition: 'background 0.2s'
                    }}
                    key={ordersPeriod + d.count}
                  />

                  <span style={{ position: 'absolute', bottom: '-24px', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ORDER TYPES ───────────────
function OrderTypes({
  data,
  orderTypesPeriod,
  setOrderTypesPeriod
}: {
  data: OrderTypeDataPoint[];
  orderTypesPeriod: string;
  setOrderTypesPeriod: (val: string) => void;
}) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const displayData = data && data.length > 0 ? data : [
    { label: "Dine-In", count: 0, pct: 0 },
    { label: "Takeaway", count: 0, pct: 0 },
    { label: "Online", count: 0, pct: 0 }
  ];

  const getIcon = (label: string) => {
    if (label === "Dine-In") return Coffee;
    if (label === "Takeaway") return ShoppingBag;
    return Package;
  };

  return (
    <div className="chart-card">
      <style>{`
        @keyframes fillProgressBar {
          from { width: 0%; }
        }
      `}</style>

      <div className="chart-card-header" style={{ marginBottom: '20px' }}>
        <span className="chart-label">Order Types</span>
        <div style={{ position: 'relative' }}>
          <div
            className="dropdown-btn"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            {orderTypesPeriod} <ChevronDown size={14} />
          </div>
          {isDropdownOpen && (
            <div style={{
              position: 'absolute', top: '100%', right: 0, marginTop: '4px',
              background: '#fff', border: '1px solid var(--border)', borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 100, minWidth: '120px', overflow: 'hidden'
            }}>
              {['This Week', 'This Month', '6 Months', 'Year'].map(period => (
                <div
                  key={period}
                  onClick={() => { setOrderTypesPeriod(period); setIsDropdownOpen(false); }}
                  style={{
                    padding: '10px 16px', fontSize: '13px', cursor: 'pointer',
                    background: orderTypesPeriod === period ? 'rgba(249, 115, 22, 0.1)' : '#fff',
                    color: orderTypesPeriod === period ? 'var(--accent-gold, #F97316)' : '#333',
                    fontWeight: orderTypesPeriod === period ? 'bold' : 'normal',
                    transition: 'background 0.2s'
                  }}
                  onMouseEnter={(e) => { if (orderTypesPeriod !== period) e.currentTarget.style.background = '#f5f5f5'; }}
                  onMouseLeave={(e) => { if (orderTypesPeriod !== period) e.currentTarget.style.background = '#fff'; }}
                >
                  {period}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {displayData.map((item, index) => {
          const IconComponent = getIcon(item.label);

          return (
            <div key={index} style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>

              <div style={{
                width: '50px', height: '50px',
                background: 'rgba(249, 115, 22, 0.1)',
                borderRadius: '12px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#F97316', flexShrink: 0
              }}>
                <IconComponent size={22} strokeWidth={2} />
              </div>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', alignItems: 'baseline' }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)' }}>{item.label}</span>
                    <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-muted)' }}>{item.pct}%</span>
                  </div>
                  <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main)' }}>{item.count}</span>
                </div>

                <div style={{ width: '100%', height: '9px', background: '#f3f4f6', borderRadius: '4px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${item.pct}%`,
                      height: '100%',
                      background: '#1f2937',
                      borderRadius: '4px',
                      animation: 'fillProgressBar 1s cubic-bezier(0.16, 1, 0.3, 1) forwards'
                    }}
                    key={orderTypesPeriod + item.pct}
                  ></div>
                </div>

              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── RECENT ORDERS TABLE (RESPONSIVE, ANIMATED) ─────────
const getStatusColor = (status: string) => {
  const s = String(status).toLowerCase();
  if (s === 'completed' || s === 'paid' || s === 'delivered') return { bg: "#f0fdf4", color: "#16a34a" };
  if (s === 'cancelled' || s === 'failed') return { bg: "#1f2937", color: "#fff" };
  return { bg: "#fff7ed", color: "#f97316" };
};

// ✅ NEW: Detect phone-number-only customer fields → show "Waiter In-Guest"
const formatCustomer = (customer: string) => {
  if (!customer || /^\d+$/.test(customer.trim())) return "Waiter In-Guest";
  return customer;
};

// 🚀 FIXED: Passed down the onNavigate prop
function RecentOrders({ orders, onNavigate }: { orders: Order[], onNavigate?: (view: string) => void }) {
  return (
    <div className="orders-card">
      <style>{`
        @keyframes slideUpFade {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <div className="orders-header">
        <span className="chart-label">Recent Orders</span>
        <div className="orders-header-right">
          <button
            className="link-btn"
            onClick={() => onNavigate ? onNavigate('Order Management') : console.warn('Missing onNavigate prop')}
          >
            See All Orders <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div style={{ overflowX: 'auto', width: '100%' }}>
        <table className="orders-table" style={{ minWidth: '700px' }}>
          <thead>
            <tr>
              {["Order ID", "Photo", "Menu", "Qty", "Amount", "Customer", "Status"].map(h => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders && orders.length > 0 ? (
              orders.map((o, index) => (
                <tr
                  key={o.id}
                  style={{
                    animation: 'slideUpFade 0.4s ease-out forwards',
                    animationDelay: `${index * 0.1}s`,
                    opacity: 0
                  }}
                >
                  <td className="td-id">{o.id}</td>
                  <td><img src={o.img} alt={o.menu} className="order-thumb" style={{ objectFit: 'cover' }} /></td>
                  <td>
                    <div className="order-menu-name">{o.menu}</div>
                    <div className="order-menu-cat">{o.cat}</div>
                  </td>
                  <td>{o.qty}</td>
                  <td className="td-amount">{o.amount}</td>
                  <td>{formatCustomer(o.customer)}</td>
                  <td>
                    <span
                      className="status-badge"
                      style={getStatusColor(o.status)}
                    >
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
                  No recent orders found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── LIVE CUSTOMER REVIEWS (EMPTY STATE ADDED) ──────────────────────
function ReviewCard({ title, img, text, author, date, rating }: ReviewCardProps) {
  return (
    <div className="review-card" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div className="review-img-wrap">
        <img src={img} alt={title} className="review-img" style={{ height: '140px', objectFit: 'cover', width: '100%' }} />
      </div>
      <div className="review-body" style={{ flex: 1 }}>
        <h4 className="review-title">{title}</h4>
        <p className="review-text" style={{ flex: 1 }}>{text}</p>
      </div>
    </div>
  );
}

// 🚀 FIXED: Passed down the onNavigate prop
function CustomerReviews({ reviews, onNavigate }: { reviews: ReviewCardProps[], onNavigate?: (view: string) => void }) {
  return (
    <div className="reviews-section">
      <div className="orders-header">
        <span className="chart-label">Customer Reviews</span>
        {reviews && reviews.length > 0 && (
          <button className="link-btn" onClick={() => onNavigate ? onNavigate('reviews') : console.warn('Missing onNavigate prop')}>
            See More Reviews <ChevronRight size={14} />
          </button>
        )}
      </div>

      {(!reviews || reviews.length === 0) ? (
        <div style={{ padding: '40px 20px', textAlign: 'center', background: '#fff', borderRadius: '12px', border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '8px' }}>No Reviews Yet</div>
          <div style={{ fontSize: '13px' }}>Your latest customer feedback will automatically appear here once you start receiving reviews!</div>
        </div>
      ) : (
        <div className="reviews-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
          {reviews.map((r, i) => <ReviewCard key={i} {...r} />)}
        </div>
      )}
    </div>
  );
}

// ─── TRENDING SIDEBAR ──────────────────────────────────────────────────────
function TrendingItem({ title, cat, rating, reviews, price, img }: TrendingItemProps) {
  return (
    <div className="trending-item">
      <img src={img} alt={title} className="trending-img" />
      <div className="trending-info">
        <span className="trending-title">{title}</span>
        <div className="trending-meta">
          <span className="trending-rating">☆ {rating}</span>
          <span className="trending-reviews">{reviews}</span>
          <span className="trending-price">{price}</span>
        </div>
      </div>
    </div>
  );
}

function RightPanel({
  trendingMenus,
  trendingPeriod,
  setTrendingPeriod
}: {
  trendingMenus: TrendingItemProps[],
  trendingPeriod: string,
  setTrendingPeriod: (val: string) => void
}) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  return (
    <aside className="right-panel right-panel-responsive">
      <div className="panel-section">

        <div className="orders-header" style={{ position: 'relative', overflow: 'visible' }}>
          <span className="chart-label">Trending Menus</span>
          <div style={{ position: 'relative' }}>
            <div
              className="dropdown-btn"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              {trendingPeriod} <ChevronDown size={14} />
            </div>

            {isDropdownOpen && (
              <div style={{
                position: 'absolute', top: '100%', right: 0, marginTop: '4px',
                background: '#fff', border: '1px solid var(--border)', borderRadius: '8px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 100, minWidth: '120px', overflow: 'hidden'
              }}>
                {['This Week', 'Last Week', 'This Month'].map(period => (
                  <div
                    key={period}
                    onClick={() => { setTrendingPeriod(period); setIsDropdownOpen(false); }}
                    style={{
                      padding: '10px 16px', fontSize: '13px', cursor: 'pointer',
                      background: trendingPeriod === period ? 'rgba(249, 115, 22, 0.1)' : '#fff',
                      color: trendingPeriod === period ? '#F97316' : '#333',
                      fontWeight: trendingPeriod === period ? 'bold' : 'normal',
                      transition: 'background 0.2s'
                    }}
                    onMouseEnter={(e) => { if (trendingPeriod !== period) e.currentTarget.style.background = '#f5f5f5'; }}
                    onMouseLeave={(e) => { if (trendingPeriod !== period) e.currentTarget.style.background = '#fff'; }}
                  >
                    {period}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="trending-list">
          {trendingMenus && trendingMenus.length > 0 ? (
            trendingMenus.map(t => <TrendingItem key={t.title} {...t} />)
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '13px', textAlign: 'center', marginTop: '20px' }}>No orders found for {trendingPeriod}.</p>
          )}
        </div>
      </div>
    </aside>
  );
}

// ─── App Root ──────────────────────────────────────────────────────────────
// 🚀 FIXED: Now accepts the onNavigate prop from AdminApp
export default function HomePage({ restaurantId, onNavigate }: { restaurantId: string, onNavigate?: (view: string) => void }) {

  const [trendingPeriod, setTrendingPeriod] = useState('This Week');
  const [revenuePeriod, setRevenuePeriod] = useState('6 Months');
  const [donutPeriod, setDonutPeriod] = useState('This Month');
  const [ordersPeriod, setOrdersPeriod] = useState('This Week');
  const [orderTypesPeriod, setOrderTypesPeriod] = useState('This Month');

  const [dashboardStats, setDashboardStats] = useState({
    totalOrders: "0",
    totalCustomers: "0",
    totalRevenue: "₹0.00",
    trendingMenus: [] as TrendingItemProps[],
    revenueChartData: [] as ChartDataPoint[],
    topCategories: [] as DonutDataPoint[],
    ordersChartData: [] as OrderBarDataPoint[],
    orderTypesData: [] as OrderTypeDataPoint[],
    recentOrders: [] as Order[],
    customerReviews: [] as ReviewCardProps[],
    deltas: {
      orders: { value: "0.00%", positive: true },
      customers: { value: "0.00%", positive: true },
      revenue: { value: "0.00%", positive: true }
    }
  });

  const fetchDashboardStats = async () => {
    try {
      if (!restaurantId) return;

      const response = await fetch(`${API_URL}/dashboard-stats/${restaurantId}?trendingPeriod=${encodeURIComponent(trendingPeriod)}&revenuePeriod=${encodeURIComponent(revenuePeriod)}&donutPeriod=${encodeURIComponent(donutPeriod)}&ordersPeriod=${encodeURIComponent(ordersPeriod)}&orderTypesPeriod=${encodeURIComponent(orderTypesPeriod)}`);

      if (!response.ok) {
        throw new Error("Failed to fetch stats from backend");
      }

      const data = await response.json();

      if (data.ok) {
        setDashboardStats({
          totalOrders: data.totalOrders.toLocaleString(),
          totalCustomers: data.totalCustomers.toLocaleString(),
          totalRevenue: "₹" + data.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          trendingMenus: data.trendingMenus || [],
          revenueChartData: data.revenueChartData || [],
          topCategories: data.topCategories || [],
          ordersChartData: data.ordersChartData || [],
          orderTypesData: data.orderTypesData || [],
          recentOrders: data.recentOrders || [],
          customerReviews: data.customerReviews || [],
          deltas: data.deltas || {
            orders: { value: "0.00%", positive: true },
            customers: { value: "0.00%", positive: true },
            revenue: { value: "0.00%", positive: true }
          }
        });
      }

    } catch (error) {
      console.error("Error fetching Dashboard Stats from API:", error);
    }
  };

  useEffect(() => {
    fetchDashboardStats();
  }, [restaurantId, trendingPeriod, revenuePeriod, donutPeriod, ordersPeriod, orderTypesPeriod]);

  useEffect(() => {
    if (!restaurantId) return;

    const socket = io(SOCKET_URL, {
      extraHeaders: { 'Bypass-Tunnel-Reminder': 'true' },
    });

    socket.on('connect', () => {
      socket.emit('join_restaurant', { restaurantId });
      fetchDashboardStats();
    });

    socket.on('analytics_update', () => {
      fetchDashboardStats();
    });

    return () => {
      socket.disconnect();
    };
  }, [restaurantId, trendingPeriod, revenuePeriod, donutPeriod, ordersPeriod, orderTypesPeriod]);

  return (
    <div className="app-shell">

      <style>{`
        .right-panel-responsive {
          width: 320px; 
          min-width: 300px;
          flex-shrink: 0;
          display: block !important; 
        }
      `}</style>

      <div className="main-wrapper">
        <main className="main-content">

          <section className="stats-row">
            <StatCard
              icon={ShoppingBag}
              label="Total Orders"
              value={dashboardStats.totalOrders}
              delta={dashboardStats.deltas.orders.value}
              positive={dashboardStats.deltas.orders.positive}
            />
            <StatCard
              icon={Users}
              label="Total Customer"
              value={dashboardStats.totalCustomers}
              delta={dashboardStats.deltas.customers.value}
              positive={dashboardStats.deltas.customers.positive}
            />
            <StatCard
              icon={DollarSign}
              label="Total Revenue"
              value={dashboardStats.totalRevenue}
              delta={dashboardStats.deltas.revenue.value}
              positive={dashboardStats.deltas.revenue.positive}
            />
          </section>

          <section className="charts-row">
            <RevenueChart
              chartData={dashboardStats.revenueChartData}
              totalRevenue={dashboardStats.totalRevenue}
              revenuePeriod={revenuePeriod}
              setRevenuePeriod={setRevenuePeriod}
            />
            <DonutChart
              donutData={dashboardStats.topCategories}
              donutPeriod={donutPeriod}
              setDonutPeriod={setDonutPeriod}
            />
          </section>

          <section className="charts-row">
            <OrdersBarChart
              chartData={dashboardStats.ordersChartData}
              ordersPeriod={ordersPeriod}
              setOrdersPeriod={setOrdersPeriod}
            />
            <OrderTypes
              data={dashboardStats.orderTypesData}
              orderTypesPeriod={orderTypesPeriod}
              setOrderTypesPeriod={setOrderTypesPeriod}
            />
          </section>

          {/* 🚀 FIXED: Passes the onNavigate prop here! */}
          <RecentOrders orders={dashboardStats.recentOrders} onNavigate={onNavigate} />

          {/* 🚀 FIXED: Passes the onNavigate prop here! */}
          <CustomerReviews reviews={dashboardStats.customerReviews} onNavigate={onNavigate} />


        </main>
      </div>
      <RightPanel
        trendingMenus={dashboardStats.trendingMenus}
        trendingPeriod={trendingPeriod}
        setTrendingPeriod={setTrendingPeriod}
      />
    </div>
  );
}