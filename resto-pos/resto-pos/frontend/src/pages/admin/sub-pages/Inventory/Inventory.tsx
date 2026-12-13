import { apiFetch as fetch } from '../../../../utils/apiFetch';
import React, { useState, useEffect } from 'react';
import { Package, Clock, X, Plus, RefreshCw, Trash2, Edit2, Eye, Search, Download, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import './Inventory.css';
import ExcelJS from 'exceljs';
import { io } from '../../../../utils/secureSocket';

import { API_URL, SOCKET_URL } from '../../../../config';

// 🚀 TYPESCRIPT INTERFACES
interface Bin {
    label: string;
    dateStr: string;
    count: number;
    unit?: string;
}

interface Point {
    x: number;
    y: number;
    val: number;
    dateStr: string;
    unit: string;
    name: string;
    color: string;
}

interface Series {
    name: string;
    color: string;
    bins: Bin[];
    points: Point[];
    pathD: string;
}

interface ChartHoverState extends Point {
    mouseX: number;
    mouseY: number;
}

interface AnalyticsData {
    topIngredients: string[];
    timelineData: { name: string; qty: number; date: string; unit: string }[];
}

export default function InventoryApp({ restaurantId }: { restaurantId: string }) {
    const [activeTab, setActiveTab] = useState<'dashboard' | 'wastage'>('dashboard');
    const [items, setItems] = useState<any[]>([]);
    const [logs, setLogs] = useState<any[]>([]);

    // Slide-out Panel State
    const [isPanelOpen, setIsPanelOpen] = useState(false);
    const [panelMode, setPanelMode] = useState<'add' | 'restock' | 'edit'>('add');
    const [stockType, setStockType] = useState<'Fresh' | 'Dry'>('Fresh');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingItem, setEditingItem] = useState<any>(null);

    // History Modal State
    const [viewHistoryItem, setViewHistoryItem] = useState<any>(null);

    const [addForm, setAddForm] = useState({ name: '', category: 'Produce', quantity: '', unit: 'kg', unitCost: '', piecesCount: '', duration: '', addOnQuantity: '', addOnDuration: '' });
    const [restockForm, setRestockForm] = useState({ itemId: '', quantityReceived: '', unitCost: '' });

    const [showSuggestions, setShowSuggestions] = useState(false);
    const [suggestions, setSuggestions] = useState<any[]>([]);
    const [masterIngredientList, setMasterIngredientList] = useState<string[]>([]);

    // Graph State & High-Performance Analytics State
    const [graphPeriod, setGraphPeriod] = useState<'Today' | 'Week' | 'Month'>('Today');
    const [isGraphDropdownOpen, setIsGraphDropdownOpen] = useState(false);
    const [chartHover, setChartHover] = useState<ChartHoverState | null>(null);
    const [analyticsData, setAnalyticsData] = useState<AnalyticsData>({ topIngredients: [], timelineData: [] });

    // Table Filter, Search, Export & Pagination States
    const [searchTerm, setSearchTerm] = useState('');
    const [tableStockFilter, setTableStockFilter] = useState<'All' | 'Fresh' | 'Dry'>('All');
    const [exportPeriod, setExportPeriod] = useState<'Today' | 'Week' | 'Month'>('Today');
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const fetchData = async () => {
        if (!restaurantId) return;
        try {
            const [invRes, menuRes, logRes] = await Promise.all([
                fetch(`${API_URL}/inventory/${restaurantId}`),
                fetch(`${API_URL}/menu/${restaurantId}`),
                fetch(`${API_URL}/inventory-logs/${restaurantId}`)
            ]);
            const invData = await invRes.json();
            const menuData = await menuRes.json();
            const logData = await logRes.json();

            if (invData.ok) setItems(invData.items);
            if (logData.ok) setLogs(logData.logs);

            if (menuData.ok) {
                const allNames = new Set<string>();
                if (invData.ok) invData.items.forEach((i: any) => allNames.add(i.name.toLowerCase()));

                menuData.items.forEach((menuItem: any) => {
                    if (Array.isArray(menuItem.ingredients)) {
                        menuItem.ingredients.forEach((ing: any) => {
                            if (ing.name) allNames.add(ing.name.toLowerCase());
                        });
                    }
                });
                setMasterIngredientList(Array.from(allNames));
            }
        } catch (e) { console.error(e); }
    };

    const fetchAnalytics = async () => {
        if (!restaurantId) return;
        try {
            const res = await fetch(`${API_URL}/inventory/analytics/top-used/${restaurantId}?period=${graphPeriod}`);
            const data = await res.json();
            if (data.ok) setAnalyticsData(data.data);
        } catch (e) { console.error("Analytics Fetch Error:", e); }
    };

    useEffect(() => { fetchData(); }, [restaurantId]);
    useEffect(() => { fetchAnalytics(); }, [restaurantId, graphPeriod]);

    // Real-Time Socket.IO Listener
    useEffect(() => {
        if (!restaurantId) return;
        const socket = io(SOCKET_URL);

        socket.on("connect", () => socket.emit("join_restaurant", { restaurantId }));

        const handleDynamicUpdate = () => {
            fetchData();
            fetchAnalytics();
        };

        socket.on("order_updated", handleDynamicUpdate);
        socket.on("analytics_update", handleDynamicUpdate);
        socket.on("inventory_updated", handleDynamicUpdate);

        return () => {
            socket.disconnect();
        };
    }, [restaurantId, graphPeriod]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, tableStockFilter, itemsPerPage]);

    const handleNameInput = (val: string) => {
        setAddForm({ ...addForm, name: val });
        if (val.length > 1) {
            const searchVal = val.toLowerCase();
            const nameMatches = masterIngredientList.filter(name => name.includes(searchVal));

            const formattedSuggestions = nameMatches.map(name => {
                const existingItem = items.find(i => i.name.toLowerCase() === name);
                if (existingItem) return { name: existingItem.name, type: 'existing', item: existingItem };
                return { name: name.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '), type: 'new' };
            });

            setSuggestions(formattedSuggestions);
            setShowSuggestions(true);
        } else {
            setShowSuggestions(false);
        }
    };

    const handleSelectSuggestion = (suggestion: any) => {
        if (suggestion.type === 'existing') {
            setPanelMode('restock');
            setRestockForm({ itemId: suggestion.item.id, quantityReceived: '', unitCost: String(suggestion.item.unitCost) });
        } else {
            setPanelMode('add');
            setAddForm({ ...addForm, name: suggestion.name });
        }
        setShowSuggestions(false);
    };

    const handleSaveInventory = async (e: React.FormEvent) => {
        e.preventDefault();
        if (panelMode === 'edit' && editingId) {
            await fetch(`${API_URL}/inventory/${editingId}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...addForm, isPerishable: stockType === 'Fresh' })
            });
        } else if (panelMode === 'add') {
            const qty = addForm.unit === 'pcs' ? Number(addForm.piecesCount) : Number(addForm.quantity);
            await fetch(`${API_URL}/inventory/${restaurantId}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...addForm, quantity: qty, isPerishable: stockType === 'Fresh' })
            });
        } else {
            await fetch(`${API_URL}/inventory/inward/${restaurantId}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(restockForm)
            });
        }

        setAddForm({ name: '', category: 'Produce', quantity: '', unit: 'kg', unitCost: '', piecesCount: '', duration: '', addOnQuantity: '', addOnDuration: '' });
        setRestockForm({ itemId: '', quantityReceived: '', unitCost: '' });
        setEditingItem(null);
        setEditingId(null);
        setIsPanelOpen(false);
        fetchData();
    };

    const handleEditClick = (item: any) => {
        setPanelMode('edit');
        setEditingId(item.id);
        setEditingItem(item);
        setStockType(item.isPerishable ? 'Fresh' : 'Dry');
        setAddForm({ name: item.name, category: item.category || 'Produce', unit: item.unit || 'kg', unitCost: String(item.unitCost), quantity: '', piecesCount: '', duration: '', addOnQuantity: '', addOnDuration: '' });
        setIsPanelOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm("Delete this inventory item?")) return;
        await fetch(`${API_URL}/inventory/${id}`, { method: 'DELETE' });
        fetchData();
    };

    const freshCount = items.filter(i => i.isPerishable).length;
    const dryCount = items.filter(i => !i.isPerishable).length;

    const getStatus = (current: number, par: number) => {
        if (current === 0) return { label: 'Empty', class: 'empty' };
        if (current <= par) return { label: 'Low', class: 'low' };
        if (current <= par * 2) return { label: 'Medium', class: 'medium' };
        return { label: 'Good', class: 'good' };
    };

    // 🚀 FIXED & UPGRADED: 2-Sheet Excel Export with safe Floating-Point Math
    const handleExportCSV = async () => {
        const now = new Date();

        let logsToExport = logs.filter(log =>
            items.some(item => item.id === log.itemId || item.name === log.itemName)
        );

        if (exportPeriod === 'Today') {
            const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
            logsToExport = logsToExport.filter(l => new Date(l.date).getTime() >= todayStart);
        } else if (exportPeriod === 'Week') {
            const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).getTime();
            logsToExport = logsToExport.filter(l => new Date(l.date).getTime() >= weekStart);
        } else if (exportPeriod === 'Month') {
            const monthStart = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()).getTime();
            logsToExport = logsToExport.filter(l => new Date(l.date).getTime() >= monthStart);
        }

        if (logsToExport.length === 0) {
            alert(`No inventory data found for ${exportPeriod}.`);
            return;
        }

        const inwardData: Record<string, any> = {};
        const usageData: Record<string, any> = {};

        logsToExport.forEach(log => {
            const d = new Date(log.date);
            const dateStr = d.toLocaleDateString('en-IN');
            const timeStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

            const safeQty = Number(log.quantity) || 0;
            const safeCost = Number(log.unitCost) || 0;

            if (log.type === 'INWARD') {
                const key = `${log.itemName}_${dateStr}_INWARD`;
                if (!inwardData[key]) {
                    inwardData[key] = {
                        date: dateStr,
                        firstTime: timeStr,
                        itemName: log.itemName,
                        initialQty: safeQty,
                        unit: log.unit,
                        unitCost: safeCost,
                        addons: [],
                        runningQty: safeQty,
                        runningPrice: safeQty * safeCost
                    };
                } else {
                    inwardData[key].addons.push(`${Number(safeQty).toFixed(2)} ${log.unit} (${timeStr})`);
                    inwardData[key].runningQty += safeQty;
                    inwardData[key].runningPrice += (safeQty * safeCost);
                }
            } else {
                // Usage / Outward
                const key = `${log.itemName}_${dateStr}_USAGE`;
                if (!usageData[key]) {
                    usageData[key] = {
                        date: dateStr,
                        firstTime: timeStr,
                        itemName: log.itemName,
                        unit: log.unit,
                        unitCost: safeCost,
                        usageCount: 1,
                        totalUsedQty: safeQty,
                        totalValueUsed: safeQty * safeCost,
                        timeline: [`${Number(safeQty).toFixed(2)} ${log.unit} (${timeStr})`]
                    };
                } else {
                    usageData[key].usageCount += 1;
                    usageData[key].totalUsedQty += safeQty;
                    usageData[key].totalValueUsed += (safeQty * safeCost);
                    usageData[key].timeline.push(`${Number(safeQty).toFixed(2)} ${log.unit} (${timeStr})`);
                }
            }
        });

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Resto-POS System';
        workbook.created = now;

        // -------------------------------------------------------------
        // SHEET 1: INWARD HISTORY
        // -------------------------------------------------------------
        const wsInward = workbook.addWorksheet(`Inward History - ${exportPeriod}`);
        wsInward.columns = [
            { header: 'Date', key: 'date', width: 14 },
            { header: 'Initial Time', key: 'firstTime', width: 14 },
            { header: 'Item Name', key: 'itemName', width: 28 },
            { header: 'Initial Qty Added', key: 'initialQty', width: 18 },
            { header: 'Price Per Unit', key: 'perUnitPrice', width: 22 },
            { header: 'Add-on Quantities (Time)', key: 'addons', width: 50 },
            { header: 'Total Added Qty', key: 'totalQty', width: 18 },
            { header: 'Total Cost Value (₹)', key: 'totalPrice', width: 20 }
        ];

        Object.values(inwardData).forEach(data => {
            wsInward.addRow({
                date: data.date,
                firstTime: data.firstTime,
                itemName: data.itemName,
                initialQty: `${Number(data.initialQty).toFixed(2)} ${data.unit}`,
                perUnitPrice: `₹${Number(data.unitCost).toFixed(2)} / ${data.unit}`,
                addons: data.addons.length > 0 ? data.addons.join('  |  ') : '-',
                totalQty: `${Number(data.runningQty).toFixed(2)} ${data.unit}`,
                totalPrice: `₹${Number(data.runningPrice).toFixed(2)}`
            });
        });

        // -------------------------------------------------------------
        // SHEET 2: USAGE DASHBOARD (The fix for Decimal & Data Bloat)
        // -------------------------------------------------------------
        const wsUsage = workbook.addWorksheet(`Usage Dashboard - ${exportPeriod}`);
        wsUsage.columns = [
            { header: 'Date', key: 'date', width: 14 },
            { header: 'First Usage Time', key: 'firstTime', width: 18 },
            { header: 'Item Name', key: 'itemName', width: 28 },
            { header: 'Usage Count (Orders)', key: 'usageCount', width: 22 },
            { header: 'Total Used Qty', key: 'totalUsedQty', width: 18 },
            { header: 'Price Per Unit', key: 'perUnitPrice', width: 20 },
            { header: 'Usage Timeline', key: 'timeline', width: 60 },
            { header: 'Total Value Used (₹)', key: 'totalValue', width: 22 }
        ];

        Object.values(usageData).forEach(data => {
            wsUsage.addRow({
                date: data.date,
                firstTime: data.firstTime,
                itemName: data.itemName,
                usageCount: `${data.usageCount} times`,
                totalUsedQty: `${Number(data.totalUsedQty).toFixed(2)} ${data.unit}`,
                perUnitPrice: `₹${Number(data.unitCost).toFixed(2)} / ${data.unit}`,
                timeline: data.timeline.length > 0 ? data.timeline.join('  |  ') : '-',
                totalValue: `₹${Number(data.totalValueUsed).toFixed(2)}`
            });
        });

        // -------------------------------------------------------------
        // Shared Premium Styling
        // -------------------------------------------------------------
        [wsInward, wsUsage].forEach(ws => {
            const headerRow = ws.getRow(1);
            headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
            headerRow.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFF97316' }
            };
            headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
            headerRow.height = 25;

            ws.eachRow((row, rowNumber) => {
                if (rowNumber > 1) {
                    row.font = { size: 10, color: { argb: 'FF333333' } };
                    row.height = 22;

                    row.eachCell((cell, colNumber) => {
                        const keyStr = String(ws.columns[colNumber - 1]?.key || "").toLowerCase();

                        if (keyStr.includes('qty') || keyStr.includes('price') || keyStr.includes('value') || keyStr.includes('count')) {
                            cell.alignment = { horizontal: 'right', vertical: 'middle' };
                        } else if (keyStr.includes('name') || keyStr.includes('addon') || keyStr.includes('timeline')) {
                            cell.alignment = { horizontal: 'left', vertical: 'middle' };
                        } else {
                            cell.alignment = { horizontal: 'center', vertical: 'middle' };
                        }

                        cell.border = {
                            top: { style: 'thin', color: { argb: 'FFEEEEEE' } },
                            left: { style: 'thin', color: { argb: 'FFEEEEEE' } },
                            bottom: { style: 'thin', color: { argb: 'FFEEEEEE' } },
                            right: { style: 'thin', color: { argb: 'FFEEEEEE' } }
                        };
                    });
                }
            });
        });

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Inventory_Report_${exportPeriod}_${now.toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
    };

    const filteredItems = items.filter(item => {
        const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (item.category && item.category.toLowerCase().includes(searchTerm.toLowerCase()));

        const matchesStock = tableStockFilter === 'All' ? true :
            tableStockFilter === 'Fresh' ? item.isPerishable :
                !item.isPerishable;

        return matchesSearch && matchesStock;
    });

    const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
    const paginatedItems = filteredItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    const multiSeriesChart = React.useMemo(() => {
        const { topIngredients = [], timelineData = [] } = analyticsData;

        const now = new Date();
        now.setHours(0, 0, 0, 0);
        const baseBins: Bin[] = [];

        if (graphPeriod === 'Today') {
            const hours = ['12 AM', '4 AM', '8 AM', '12 PM', '4 PM', '8 PM'];
            hours.forEach(h => baseBins.push({ label: h, dateStr: `Today, ${h}`, count: 0 }));
        } else if (graphPeriod === 'Week') {
            const startOfWeek = new Date(now);
            startOfWeek.setDate(now.getDate() - now.getDay());
            for (let i = 0; i < 7; i++) {
                const d = new Date(startOfWeek);
                d.setDate(startOfWeek.getDate() + i);
                baseBins.push({
                    label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
                    dateStr: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
                    count: 0
                });
            }
        } else if (graphPeriod === 'Month') {
            for (let i = 1; i <= 4; i++) {
                baseBins.push({ label: `Wk ${i}`, dateStr: `Week ${i}`, count: 0 });
            }
        }

        const STROKE_COLORS = ["#ffb703", "#f97316", "#10b981", "#3b82f6", "#ec4899"];

        const seriesList: Series[] = topIngredients.map((name: string, idx: number) => ({
            name,
            color: STROKE_COLORS[idx % STROKE_COLORS.length],
            bins: baseBins.map(b => ({ ...b, count: 0 })),
            points: [] as Point[],
            pathD: ''
        }));

        timelineData.forEach((log) => {
            const d = new Date(log.date);
            const series = seriesList.find((s: Series) => s.name === log.name);
            if (!series) return;

            if (graphPeriod === 'Today' && d.toDateString() === new Date().toDateString()) {
                const binIdx = Math.min(Math.floor(d.getHours() / 4), 5);
                series.bins[binIdx].count += Number(log.qty) || 0;
                series.bins[binIdx].unit = log.unit;
            } else if (graphPeriod === 'Week') {
                const targetStr = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
                const bin = series.bins.find((b: Bin) => b.dateStr === targetStr);
                if (bin) { bin.count += Number(log.qty) || 0; bin.unit = log.unit; }
            } else if (graphPeriod === 'Month' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
                const weekIdx = Math.min(Math.ceil(d.getDate() / 7), 4) - 1;
                series.bins[weekIdx].count += Number(log.qty) || 0;
                series.bins[weekIdx].unit = log.unit;
            }
        });

        let maxRaw = 0;
        seriesList.forEach((s: Series) => s.bins.forEach((b: Bin) => { if (b.count > maxRaw) maxRaw = b.count; }));
        const maxVal = maxRaw <= 5 ? 5 : Math.ceil(maxRaw / 10) * 10 || 10;

        const yLabels: number[] = [];
        for (let i = 4; i >= 0; i--) yLabels.push(Math.round((maxVal / 4) * i));

        const w = 600, h = 150;
        const padding = { top: 20, bottom: 30, left: 40, right: 20 };
        const graphW = w - padding.left - padding.right;
        const graphH = h - padding.top - padding.bottom;
        const xStep = graphW / (baseBins.length - 1 || 1);

        const allGlobalPoints: Point[] = [];

        seriesList.forEach((series: Series) => {
            series.points = series.bins.map((d: Bin, i: number) => ({
                x: padding.left + i * xStep,
                y: padding.top + graphH - ((d.count / maxVal) * graphH),
                val: d.count,
                dateStr: d.dateStr,
                unit: d.unit || 'units',
                name: series.name,
                color: series.color
            }));

            allGlobalPoints.push(...series.points);

            let pathD = series.points.length > 0 ? `M${series.points[0].x},${series.points[0].y}` : '';
            for (let i = 1; i < series.points.length; i++) {
                const prev = series.points[i - 1];
                const curr = series.points[i];
                const cp1x = prev.x + (curr.x - prev.x) / 2;
                const cp2x = curr.x - (curr.x - prev.x) / 2;
                pathD += ` C${cp1x},${prev.y} ${cp2x},${curr.y} ${curr.x},${curr.y}`;
            }
            series.pathD = pathD;
        });

        return { seriesList, baseBins, yLabels, maxVal, w, h, padding, graphH, graphW, allGlobalPoints };
    }, [analyticsData, graphPeriod]);

    return (
        <div className="inv-container">
            <div className="inv-top-dash">
                <div className="inv-graph-card" style={{ display: 'flex', flexDirection: 'column' }}>

                    <div className="inv-graph-header" style={{ marginBottom: '15px' }}>
                        <h3 className="inv-graph-title">Top 5 Ingredients Depletion</h3>
                        <div style={{ position: 'relative' }}>
                            <div
                                className="inv-graph-btn active"
                                onClick={() => setIsGraphDropdownOpen(!isGraphDropdownOpen)}
                                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--bg-main)', color: 'var(--text-main)', border: '1px solid var(--border)', padding: '6px 14px' }}
                            >
                                {graphPeriod === 'Today' ? 'Today' : graphPeriod === 'Week' ? 'This Week' : 'This Month'} <ChevronDown size={14} />
                            </div>

                            {isGraphDropdownOpen && (
                                <div style={{
                                    position: 'absolute', top: '100%', right: 0, marginTop: '4px',
                                    background: 'var(--bg-card, #ffffff)', border: '1px solid var(--border)', borderRadius: '8px',
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 100, minWidth: '130px', overflow: 'hidden'
                                }}>
                                    {(['Today', 'Week', 'Month'] as const).map(p => (
                                        <div
                                            key={p}
                                            onClick={() => { setGraphPeriod(p); setIsGraphDropdownOpen(false); }}
                                            onMouseEnter={(e) => { if (graphPeriod !== p) e.currentTarget.style.background = 'rgba(0,0,0,0.03)'; }}
                                            onMouseLeave={(e) => { if (graphPeriod !== p) e.currentTarget.style.background = 'transparent'; }}
                                            style={{
                                                padding: '10px 16px', fontSize: '13px', cursor: 'pointer',
                                                background: graphPeriod === p ? 'rgba(255, 183, 3, 0.1)' : 'transparent',
                                                color: graphPeriod === p ? 'var(--accent-gold, #ffb703)' : 'var(--text-main, #333)',
                                                fontWeight: graphPeriod === p ? 'bold' : 'normal',
                                            }}
                                        >
                                            {p === 'Today' ? 'Today' : p === 'Week' ? 'This Week' : 'This Month'}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div style={{ flex: 1, position: 'relative', width: '100%', minHeight: '130px' }} onMouseLeave={() => setChartHover(null)}>
                        <style>{`
              @keyframes drawChartLine { from { stroke-dashoffset: 2000; } to { stroke-dashoffset: 0; } }
              @keyframes fadeChartArea { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
            `}</style>

                        <svg viewBox={`0 0 ${multiSeriesChart.w} ${multiSeriesChart.h}`} style={{ width: '100%', height: '100%', overflow: 'visible' }}>
                            <defs>
                                <linearGradient id="invChartGradFill" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="var(--accent-gold)" stopOpacity="0.25" />
                                    <stop offset="100%" stopColor="var(--accent-gold)" stopOpacity="0" />
                                </linearGradient>
                                <filter id="invTooltipShadow"><feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#000" floodOpacity="0.2" /></filter>
                            </defs>

                            {/* Grid Lines */}
                            {multiSeriesChart.yLabels.map((val, i) => {
                                const y = multiSeriesChart.padding.top + multiSeriesChart.graphH - ((val / multiSeriesChart.maxVal) * multiSeriesChart.graphH);
                                return (
                                    <g key={`y-${i}`}>
                                        <line x1={multiSeriesChart.padding.left} y1={y} x2={multiSeriesChart.w - multiSeriesChart.padding.right} y2={y} stroke="#1a1a1a" strokeOpacity="0.1" strokeWidth="1" strokeDasharray="3 3" />
                                        <text x={multiSeriesChart.padding.left - 10} y={y + 4} textAnchor="end" fill="#888" fontSize="11" fontWeight="600">{val}</text>
                                    </g>
                                );
                            })}

                            {/* X Axis Labels */}
                            {multiSeriesChart.baseBins.map((p, i) => (
                                <text key={`x-${i}`} x={multiSeriesChart.padding.left + i * (multiSeriesChart.graphW / (multiSeriesChart.baseBins.length - 1 || 1))} y={multiSeriesChart.h - 5} textAnchor="middle" fill="#888" fontSize="11" fontWeight="600">{p.label}</text>
                            ))}

                            {/* Render Multi-Colored Paths */}
                            {multiSeriesChart.seriesList.map((series: Series, idx: number) => (
                                <path
                                    key={`path-${idx}`}
                                    d={series.pathD}
                                    fill="none"
                                    stroke={series.color}
                                    strokeWidth={chartHover && chartHover.name === series.name ? "4" : "2.5"}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeDasharray="2000"
                                    strokeDashoffset="2000"
                                    style={{
                                        animation: 'drawChartLine 1.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                                        opacity: chartHover && chartHover.name !== series.name ? 0.3 : 1,
                                        transition: 'all 0.2s ease'
                                    }}
                                />
                            ))}

                            {/* Invisible Multi-Series Hover Interaction Layer */}
                            <rect
                                x="0" y="0" width={multiSeriesChart.w} height={multiSeriesChart.h} fill="transparent"
                                onMouseMove={(e) => {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const mouseX = (e.clientX - rect.left) * (multiSeriesChart.w / rect.width);
                                    const mouseY = (e.clientY - rect.top) * (multiSeriesChart.h / rect.height);

                                    let closestPt: Point | null = null;
                                    let minDiff = Infinity;

                                    multiSeriesChart.allGlobalPoints.forEach((p: Point) => {
                                        const dist = Math.sqrt(Math.pow(p.x - mouseX, 2) + Math.pow(p.y - mouseY, 2));
                                        if (dist < minDiff && dist < 40) {
                                            minDiff = dist;
                                            closestPt = p;
                                        }
                                    });

                                    if (closestPt !== null) {
                                        const snapped = closestPt as Point;
                                        setChartHover({
                                            x: snapped.x,
                                            y: snapped.y,
                                            val: snapped.val,
                                            dateStr: snapped.dateStr,
                                            unit: snapped.unit,
                                            name: snapped.name,
                                            color: snapped.color,
                                            mouseX: mouseX,
                                            mouseY: mouseY
                                        });
                                    } else {
                                        setChartHover(null);
                                    }
                                }}
                                style={{ cursor: 'crosshair' }}
                            />

                            {/* Snapping Dynamic Floating Tooltip */}
                            {chartHover && (
                                (() => {
                                    const hover: ChartHoverState = chartHover;
                                    return (
                                        <g style={{ pointerEvents: 'none' }}>
                                            <line x1={hover.x} y1={hover.y} x2={hover.x} y2={multiSeriesChart.padding.top + multiSeriesChart.graphH} stroke="#ccc" strokeWidth="1" strokeDasharray="2 2" />
                                            <circle cx={hover.x} cy={hover.y} r="5" fill="#fff" stroke={hover.color} strokeWidth="3" />

                                            <g transform={`translate(${Math.max(10, Math.min(hover.mouseX - 70, multiSeriesChart.w - 150))}, ${Math.max(10, Math.min(hover.mouseY - 70, multiSeriesChart.h - 70))})`}>
                                                <rect x="0" y="0" width="140" height="56" rx="6" fill="#fff" filter="url(#invTooltipShadow)" stroke={hover.color} strokeWidth="2" />
                                                <text x="70" y="16" textAnchor="middle" fill={hover.color} fontSize="10" fontWeight="800" style={{ textTransform: 'uppercase' }}>{hover.name}</text>
                                                <text x="70" y="32" textAnchor="middle" fill="#888" fontSize="10" fontWeight="600">{hover.dateStr}</text>
                                                <text x="70" y="48" textAnchor="middle" fill="#333" fontSize="13" fontWeight="800">
                                                    {hover.val.toFixed(1)} <tspan fill="#888" fontSize="10" fontWeight="600">{hover.unit}</tspan>
                                                </text>
                                            </g>
                                        </g>
                                    );
                                })()
                            )}
                        </svg>
                    </div>
                </div>

                <div className="inv-stats-wrapper">
                    <div style={{ display: 'flex', gap: '15px' }}>
                        <div className="inv-stat-box" style={{ flex: 1 }}>
                            <div><h4>Fresh Stock</h4><h2>{freshCount}</h2></div>
                            <div style={{ padding: '10px', background: 'rgba(52,199,89,0.1)', borderRadius: '50%', color: 'var(--veg-green)' }}><Clock size={20} /></div>
                        </div>
                        <div className="inv-stat-box" style={{ flex: 1 }}>
                            <div><h4>Dry Stock</h4><h2>{dryCount}</h2></div>
                            <div style={{ padding: '10px', background: 'rgba(255,183,3,0.1)', borderRadius: '50%', color: 'var(--accent-gold)' }}><Package size={20} /></div>
                        </div>
                    </div>
                    <button className="inv-add-btn" onClick={() => { setPanelMode('add'); setEditingId(null); setEditingItem(null); setIsPanelOpen(true); }}><Plus size={18} /> Add / Inward Inventory</button>
                </div>
            </div>

            <div className="inv-table-card" style={{ marginTop: '20px' }}>
                <div className="inv-table-actions">
                    <div className="inv-search-box">
                        <Search size={16} />
                        <input
                            type="text"
                            placeholder="Search items, category..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <div className="inv-filter-group">
                        <select value={tableStockFilter} onChange={(e) => setTableStockFilter(e.target.value as any)}>
                            <option value="All">All Types</option>
                            <option value="Fresh">Fresh Stock</option>
                            <option value="Dry">Dry Stock</option>
                        </select>
                        <select value={exportPeriod} onChange={(e) => setExportPeriod(e.target.value as any)}>
                            <option value="Today">Today</option>
                            <option value="Week">This Week</option>
                            <option value="Month">This Month</option>
                        </select>
                    </div>

                    <button className="inv-export-btn" onClick={handleExportCSV}>
                        <Download size={16} /> Export
                    </button>
                </div>

                <table className="inv-table">
                    <thead><tr><th>Item</th><th>Category</th><th>Duration (Days)</th><th>Qty Used</th><th>Current Stock</th><th>Status</th><th>Action</th></tr></thead>
                    <tbody>
                        {paginatedItems.map((item: any) => {
                            const used = (item.totalReceived || item.currentStock) - item.currentStock;
                            const stat = getStatus(item.currentStock, item.parLevel);
                            const elapsedDays = Math.max(0, Math.floor((new Date().getTime() - new Date(item.createdAt).getTime()) / (1000 * 3600 * 24)));
                            const totalDur = item.duration || 0;
                            const isExpired = elapsedDays > totalDur && totalDur > 0;

                            return (
                                <tr key={item.id}>
                                    <td><strong>{item.name}</strong></td>
                                    <td>{item.category}</td>
                                    <td><span style={{ color: isExpired ? 'var(--non-veg-red)' : 'var(--text-main)', fontWeight: isExpired ? 'bold' : 'normal' }}>{elapsedDays}</span> / {totalDur}</td>
                                    <td style={{ color: 'var(--accent-orange)' }}>{used > 0 ? used.toFixed(2) : 0} {item.unit}</td>
                                    <td><strong>{item.currentStock.toFixed(2)} {item.unit}</strong></td>
                                    <td><span className={`inv-status ${stat.class}`}>{stat.label}</span></td>
                                    <td style={{ display: 'flex', gap: '8px' }}>
                                        <button className="inv-graph-btn" style={{ padding: '4px 8px' }} onClick={() => setViewHistoryItem(item)} title="View History"><Eye size={14} /></button>
                                        <button className="inv-graph-btn" style={{ padding: '4px 8px' }} onClick={() => handleEditClick(item)} title="Edit / Add Stock"><Edit2 size={14} /></button>
                                        <button className="inv-graph-btn" style={{ padding: '4px 8px', color: 'var(--non-veg-red)' }} onClick={() => handleDelete(item.id)} title="Delete"><Trash2 size={14} /></button>
                                    </td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>

                {filteredItems.length === 0 && (
                    <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px 20px' }}>No inventory items match your search or filters.</p>
                )}

                {filteredItems.length > 0 && (
                    <div className="inv-pagination-footer">
                        <div className="inv-showing-text">
                            Showing
                            <select value={itemsPerPage} onChange={(e) => setItemsPerPage(Number(e.target.value))}>
                                <option value={5}>5</option>
                                <option value={10}>10</option>
                                <option value={20}>20</option>
                                <option value={50}>50</option>
                            </select>
                            of {filteredItems.length} results
                        </div>

                        <div className="inv-pagination-controls">
                            <button onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1}>
                                <ChevronLeft size={16} />
                            </button>
                            <span className="inv-page-num">{currentPage}</span>
                            <button onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages || totalPages === 0}>
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <div className={`inv-side-overlay ${isPanelOpen ? 'open' : ''}`} onClick={() => setIsPanelOpen(false)}></div>
            <aside className={`inv-side-panel ${isPanelOpen ? 'open' : ''}`}>
                <div className="inv-side-header">
                    <div><h2 className="inv-side-title">{panelMode === 'add' ? 'Add New Item' : panelMode === 'edit' ? 'Edit Item Details' : 'Restock / Inward'}</h2></div>
                    <div style={{ display: 'flex', gap: '15px' }}>
                        {panelMode !== 'edit' && <button className="cal-sidebar-close" title="Switch Mode" onClick={() => setPanelMode(panelMode === 'add' ? 'restock' : 'add')}><RefreshCw size={18} /></button>}
                        <button className="cal-sidebar-close" onClick={() => setIsPanelOpen(false)}><X size={20} /></button>
                    </div>
                </div>

                <div className="inv-side-body">
                    <form id="side-form" onSubmit={handleSaveInventory}>
                        {panelMode === 'add' || panelMode === 'edit' ? (
                            <>
                                <div className="inv-type-toggle">
                                    <button type="button" className={`inv-type-btn ${stockType === 'Fresh' ? 'active' : ''}`} onClick={() => setStockType('Fresh')}>Fresh (Perishable)</button>
                                    <button type="button" className={`inv-type-btn ${stockType === 'Dry' ? 'active' : ''}`} onClick={() => setStockType('Dry')}>Dry (Non-Perishable)</button>
                                </div>

                                <div className="inv-form-group" style={{ position: 'relative' }}>
                                    <label>Item Name</label>
                                    <input required className="inv-input" value={addForm.name} onChange={e => handleNameInput(e.target.value)} onFocus={() => { if (panelMode === 'add' && addForm.name.length > 1) setShowSuggestions(true); }} onBlur={() => setTimeout(() => setShowSuggestions(false), 250)} placeholder="Start typing..." autoComplete="off" disabled={panelMode === 'edit'} />
                                    {showSuggestions && suggestions.length > 0 && (
                                        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '8px', marginTop: '5px', zIndex: 10, maxHeight: '150px', overflowY: 'auto' }}>
                                            {suggestions.map((s, idx) => (
                                                <div key={idx} onMouseDown={(e) => { e.preventDefault(); handleSelectSuggestion(s); }} style={{ padding: '10px 12px', cursor: 'pointer', borderBottom: '1px solid var(--border)', fontSize: '13px', display: 'flex', justifyContent: 'space-between' }}>
                                                    <span><strong>{s.name}</strong></span><span style={{ color: s.type === 'existing' ? 'var(--text-muted)' : 'var(--accent-gold)' }}>{s.type === 'existing' ? 'In Stock' : 'NEW'}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="inv-form-group"><label>Category</label><select className="inv-input" value={addForm.category} onChange={e => setAddForm({ ...addForm, category: e.target.value })}><option>Produce</option><option>Meat & Poultry</option><option>Dairy</option><option>General / Dry</option></select></div>

                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <div className="inv-form-group" style={{ flex: 1 }}><label>Unit</label><select className="inv-input" value={addForm.unit} onChange={e => setAddForm({ ...addForm, unit: e.target.value })}><option value="kg">Kilograms (kg)</option><option value="g">Grams (g)</option><option value="L">Liters (L)</option><option value="ml">Milliliters (ml)</option><option value="pcs">Pieces (pcs)</option></select></div>
                                    <div className="inv-form-group" style={{ flex: 1 }}><label>Cost (per {addForm.unit === 'pcs' ? 'piece' : addForm.unit})</label><input required type="number" step="0.01" className="inv-input" value={addForm.unitCost} onChange={e => setAddForm({ ...addForm, unitCost: e.target.value })} /></div>
                                </div>

                                {panelMode === 'add' ? (
                                    <div style={{ display: 'flex', gap: '10px' }}>
                                        {addForm.unit === 'pcs' ? (
                                            <div className="inv-form-group" style={{ flex: 1 }}><label>Total Pieces</label><input required type="number" className="inv-input" value={addForm.piecesCount} onChange={e => setAddForm({ ...addForm, piecesCount: e.target.value })} /></div>
                                        ) : (
                                            <div className="inv-form-group" style={{ flex: 1 }}><label>Initial Qty ({addForm.unit})</label><input required type="number" step="0.01" className="inv-input" value={addForm.quantity} onChange={e => setAddForm({ ...addForm, quantity: e.target.value })} /></div>
                                        )}
                                        <div className="inv-form-group" style={{ flex: 1 }}><label>Shelf Life (Days)</label><input required type="number" className="inv-input" placeholder="e.g. 7" value={addForm.duration} onChange={e => setAddForm({ ...addForm, duration: e.target.value })} /></div>
                                    </div>
                                ) : (
                                    <>
                                        <div style={{ display: 'flex', gap: '10px' }}>
                                            <div className="inv-form-group" style={{ flex: 1 }}><label>Add Extra Stock (+)</label><input type="number" step="0.01" className="inv-input" value={addForm.addOnQuantity} onChange={e => setAddForm({ ...addForm, addOnQuantity: e.target.value })} placeholder="0" /></div>
                                            <div className="inv-form-group" style={{ flex: 1 }}><label>Add Extra Days (+)</label><input type="number" className="inv-input" value={addForm.addOnDuration} onChange={e => setAddForm({ ...addForm, addOnDuration: e.target.value })} placeholder="0" /></div>
                                        </div>

                                        {editingItem && (
                                            <div style={{ padding: '12px', background: 'rgba(255,183,3,0.08)', border: '1px dashed var(--accent-gold)', borderRadius: '8px', marginBottom: '15px' }}>
                                                <h4 style={{ fontSize: '11px', color: 'var(--accent-gold)', margin: '0 0 8px 0', textTransform: 'uppercase' }}>💡 Update Preview</h4>
                                                <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-main)', lineHeight: '1.6' }}>
                                                    Current Stock: <strong>{Number(editingItem.currentStock || 0).toFixed(2)}</strong> → <strong>{(Number(editingItem.currentStock || 0) + Number(addForm.addOnQuantity || 0)).toFixed(2)} {addForm.unit}</strong><br />
                                                    Shelf Life: <strong>{Number(editingItem.duration || 0)}</strong> → <strong>{Number(editingItem.duration || 0) + Number(addForm.addOnDuration || 0)} Days</strong><br />
                                                    Unit Cost: <strong>₹{Number(editingItem.unitCost || 0).toFixed(2)}</strong> → <strong style={{ color: Number(addForm.unitCost) !== Number(editingItem.unitCost) ? 'var(--non-veg-red)' : 'inherit' }}>₹{Number(addForm.unitCost || 0).toFixed(2)}</strong>
                                                </p>

                                                {Number(addForm.unitCost) > 0 && Number(addForm.unitCost) !== Number(editingItem.unitCost) && (
                                                    <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid rgba(255,183,3,0.2)' }}>
                                                        <p style={{ margin: 0, fontSize: '11px', color: 'var(--non-veg-red)' }}>
                                                            ⚠️ <strong>Price Change Detected:</strong> The unit cost will update from ₹{editingItem.unitCost} to ₹{Number(addForm.unitCost).toFixed(2)}. This will affect future profit margins.
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </>
                                )}
                            </>
                        ) : (
                            <>
                                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '20px' }}>Select an existing item to add stock. This will automatically update the moving average cost.</p>
                                <div className="inv-form-group"><label>Select Item to Restock</label><select required className="inv-input" value={restockForm.itemId} onChange={e => setRestockForm({ ...restockForm, itemId: e.target.value })} disabled={panelMode === 'restock' && restockForm.itemId !== ''}>{items.map(i => <option key={i.id} value={i.id}>{i.name} (Current: {i.currentStock} {i.unit})</option>)}</select></div>
                                <div className="inv-form-group"><label>Quantity Received</label><input required type="number" step="0.01" className="inv-input" value={restockForm.quantityReceived} onChange={e => setRestockForm({ ...restockForm, quantityReceived: e.target.value })} /></div>
                                <div className="inv-form-group"><label>Total Invoice Cost (₹)</label><input required type="number" step="0.01" className="inv-input" value={restockForm.unitCost} onChange={e => setRestockForm({ ...restockForm, unitCost: e.target.value })} /></div>
                            </>
                        )}
                    </form>
                </div>

                <div className="inv-side-footer">
                    <button type="submit" form="side-form" className="inv-add-btn" style={{ width: '100%', justifyContent: 'center' }}>
                        {panelMode === 'add' ? 'Save New Inventory' : panelMode === 'edit' ? 'Update Details & Stock' : 'Update Stock'}
                    </button>
                </div>
            </aside>

            {/* HISTORY MODAL WITH SAFE LEGACY DATA */}
            {viewHistoryItem && (
                <div className="inv-side-overlay open" onClick={() => setViewHistoryItem(null)} style={{ zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="inv-graph-card" onClick={e => e.stopPropagation()} style={{ background: 'var(--bg-card)', padding: '24px', borderRadius: '12px', border: '1px solid var(--border)', width: '90%', maxWidth: '750px', maxHeight: '85vh', overflowY: 'auto' }}>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>{viewHistoryItem.name} <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 500, marginLeft: '8px' }}>Stock History</span></h2>
                            <button className="cal-sidebar-close" onClick={() => setViewHistoryItem(null)}><X size={20} /></button>
                        </div>

                        <div style={{ display: 'flex', gap: '15px', marginBottom: '20px', flexWrap: 'wrap' }}>
                            <div style={{ flex: 1, minWidth: '120px', background: 'var(--bg-main)', padding: '15px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>LIFETIME ADDED</span>
                                <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--text-main)' }}>{viewHistoryItem.totalReceived?.toFixed(2) || viewHistoryItem.currentStock?.toFixed(2)} {viewHistoryItem.unit}</div>
                            </div>
                            <div style={{ flex: 1, minWidth: '120px', background: 'var(--bg-main)', padding: '15px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>CURRENT STOCK</span>
                                <div style={{ fontSize: '18px', fontWeight: 'bold', color: 'var(--accent-gold)' }}>{viewHistoryItem.currentStock?.toFixed(2)} {viewHistoryItem.unit}</div>
                            </div>
                            <div style={{ flex: 1, minWidth: '120px', background: 'var(--bg-main)', padding: '15px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>UNIT COST</span>
                                <div style={{ fontSize: '18px', fontWeight: 'bold' }}>₹{viewHistoryItem.unitCost?.toFixed(2)}</div>
                            </div>
                        </div>

                        <h3 style={{ fontSize: '14px', marginBottom: '10px', color: 'var(--text-muted)' }}>Transaction Log</h3>
                        <div style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden', overflowX: 'auto' }}>
                            <table className="inv-table" style={{ marginTop: 0, width: '100%', minWidth: '600px' }}>
                                <thead style={{ background: 'var(--bg-main)' }}>
                                    <tr>
                                        <th>Date & Time</th>
                                        <th>Action Type</th>
                                        <th>Quantity History</th>
                                        <th>Price History</th>
                                        <th>Shelf Life History</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(() => {
                                        let addCount = 0;
                                        let currentStock = 0;
                                        let currentPrice = 0;
                                        let currentDuration = 0;

                                        const sortedLogs = logs
                                            .filter(l => l.itemId === viewHistoryItem.id)
                                            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                                            .map(log => {
                                                let typeLabel = 'Wasted / Lost';
                                                let prevStock = currentStock;
                                                let prevPrice = currentPrice;
                                                let prevDur = currentDuration;

                                                const safeQuantity = Number(log.quantity) || 0;
                                                const safeUnitCost = Number(log.unitCost) || prevPrice || 0;
                                                const safeDuration = Number(log.duration) || 0;

                                                if (log.type === 'INWARD') {
                                                    addCount++;
                                                    const s = ["th", "st", "nd", "rd"];
                                                    const v = addCount % 100;
                                                    const ord = s[(v - 20) % 10] || s[v] || s[0];
                                                    typeLabel = `${addCount}${ord} Added`;

                                                    currentStock += safeQuantity;
                                                    currentDuration += safeDuration;
                                                    currentPrice = safeUnitCost;
                                                } else {
                                                    currentStock -= safeQuantity;
                                                    currentStock = Math.max(0, currentStock);
                                                }

                                                return {
                                                    ...log,
                                                    typeLabel,
                                                    safeQuantity, safeUnitCost, safeDuration,
                                                    prevStock, newStock: currentStock,
                                                    prevPrice, newPrice: currentPrice,
                                                    prevDur, newDur: currentDuration
                                                };
                                            })
                                            .reverse();

                                        return sortedLogs.map((log, idx) => {
                                            const d = new Date(log.date);
                                            const dateStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
                                            const timeStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase();

                                            return (
                                                <tr key={log.id || idx}>
                                                    <td>{dateStr}<br /><span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>{timeStr}</span></td>
                                                    <td><span className={`inv-status ${log.type === 'INWARD' ? 'good' : 'low'}`}>{log.typeLabel}</span></td>
                                                    <td>
                                                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{log.prevStock.toFixed(2)} → {log.newStock.toFixed(2)} {log.unit}</div>
                                                        <div style={{ color: log.type === 'INWARD' ? 'var(--veg-green)' : 'var(--non-veg-red)', fontWeight: 'bold', marginTop: '2px' }}>
                                                            {log.type === 'INWARD' ? '+' : '-'}{log.safeQuantity.toFixed(2)} {log.unit}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>₹{log.prevPrice.toFixed(2)} → ₹{log.newPrice.toFixed(2)}</div>
                                                        <div style={{ fontWeight: 'bold', marginTop: '2px', color: log.prevPrice !== log.newPrice && log.prevPrice > 0 ? 'var(--non-veg-red)' : 'var(--text-main)' }}>
                                                            {log.type === 'INWARD' ? `₹${log.safeUnitCost.toFixed(2)}` : '-'}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{log.prevDur} → {log.newDur} Days</div>
                                                        <div style={{ color: 'var(--accent-gold)', fontWeight: 'bold', marginTop: '2px' }}>
                                                            {log.type === 'INWARD' ? `+${log.safeDuration} Days` : '-'}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        });
                                    })()}
                                    {logs.filter(l => l.itemId === viewHistoryItem.id).length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', color: '#888', padding: '20px' }}>No manual additions or waste logs found.</td></tr>}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}