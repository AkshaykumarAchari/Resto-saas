import { apiFetch as fetch, sessionCommandId, getPrincipal } from '../../../../utils/apiFetch';
import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Search, Plus, Trash2, QrCode, Download, X, GripHorizontal } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import "./TableManagement.css";
import { API_URL, APP_CONFIG } from '../../../../config';

interface Area {
  id: string;
  name: string;
}

interface Table {
  id: string;
  tableName: string;
  capacity: number;
  area: string;
  qrToken?: string;
}

export default function TableManagement(_props: any) {
  // Grab SaaS Tenant ID securely
  const restaurantId = getPrincipal()?.restaurantId || "";

  const [areas, setAreas] = useState<Area[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form States
  const [newAreaName, setNewAreaName] = useState("");
  const [newTableName, setNewTableName] = useState("");
  const [newTableCap, setNewTableCap] = useState("4");
  const [newTableArea, setNewTableArea] = useState("");
  const [searchTerm, setSearchQuery] = useState("");

  // QR Modal State
  const [selectedQr, setSelectedQr] = useState<Table | null>(null);

  // ─── Fetch Data ────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    if (!restaurantId) return;
    setIsLoading(true);
    try {

      const [areaRes, tableRes] = await Promise.all([
        fetch(`${API_URL}/areas/${restaurantId}`),
        fetch(`${API_URL}/tables/all/${restaurantId}`)
      ]);
      const areaData = await areaRes.json();
      const tableData = await tableRes.json();

      if (areaData.ok) setAreas(areaData.areas);
      if (tableData.ok) setTables(tableData.tables);
    } catch (err) {
      console.error("Failed to fetch layout data:", err);
    } finally {
      setIsLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ─── Handlers ──────────────────────────────────────────────────────────
  const handleAddArea = async () => {
    if (!newAreaName.trim()) return;
    try {
      const res = await fetch(`${API_URL}/areas/${restaurantId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newAreaName })
      });
      if (res.ok) {
        setNewAreaName("");
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteArea = async (id: string) => {
    if (!window.confirm("Delete this area? Tables inside won't be deleted but will need a new area.")) return;
    try {
      await fetch(`${API_URL}/areas/${restaurantId}/${id}`, { method: "DELETE" });
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddTable = async () => {
    if (!newTableName.trim() || !newTableArea) return alert("Table name and Area are required.");
    try {
      const res = await fetch(`${API_URL}/tables/${restaurantId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableName: newTableName,
          capacity: newTableCap,
          areaId: newTableArea, area: areas.find(a => a.id === newTableArea)?.name
        })
      });
      if (res.ok) {
        setNewTableName("");
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTable = async (id: string) => {
    if (!window.confirm("Delete this table? Printed QR codes will stop working!")) return;
    try {
      const response = await fetch(`${API_URL}/tables/${restaurantId}/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json();
        window.alert(result.error || 'The table could not be archived.');
        return;
      }
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  // ─── Grouping & Filtering ──────────────────────────────────────────────
  const groupedTables = useMemo(() => {
    const filtered = tables.filter(t =>
      t.tableName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.area.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const groups: Record<string, Table[]> = {};
    areas.forEach(a => { groups[a.name] = []; }); // Pre-fill sorted areas
    groups["Unassigned"] = []; // Fallback

    filtered.forEach(t => {
      const aName = t.area || "Unassigned";
      if (!groups[aName]) groups[aName] = [];
      groups[aName].push(t);
    });

    return groups;
  }, [tables, areas, searchTerm]);

  // ─── QR Generation & Download ──────────────────────────────────────────
  const getQrUrl = (table: Table) => `${APP_CONFIG.FRONTEND_BASE_URL}/menu.html?t=${table.qrToken}`;

  const downloadQR = () => {
    if (!selectedQr) return;
    const canvas = document.getElementById("qr-canvas-element") as HTMLCanvasElement;
    if (!canvas) return;
    const pngUrl = canvas.toDataURL("image/png").replace("image/png", "image/octet-stream");
    let downloadLink = document.createElement("a");
    downloadLink.href = pngUrl;
    downloadLink.download = `Reztro-QR-${selectedQr.tableName.replace(/\s+/g, "-")}.png`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  return (
    <div className="tm-page">
      {/* <div className="tm-page-header">
        <div>
          <h1 className="tm-page-title">Table & QR Management</h1>
          <p className="tm-page-breadcrumb">Dashboard / Layout</p>
        </div>
      </div> */}

      <div className="tm-layout">
        {/* Left Column: Forms */}
        <div className="tm-left-col">

          {/* Areas Card */}
          <div className="tm-card">
            <div className="tm-card-head">
              <h3 className="tm-kicker">Manage Areas / Sections</h3>
            </div>
            <div className="tm-form-group">
              <label>Add New Area</label>
              <div className="tm-flex-row">
                <input
                  type="text"
                  placeholder="e.g. Main Dining, Patio"
                  value={newAreaName}
                  onChange={(e) => setNewAreaName(e.target.value)}
                />
                <button className="tm-btn-primary" onClick={handleAddArea}>
                  <Plus size={16} /> Add
                </button>
              </div>
            </div>

            <ul className="tm-area-list">
              {areas.length === 0 && !isLoading ? (
                <li className="tm-empty-text">No areas added yet.</li>
              ) : (
                areas.map(area => (
                  <li key={area.id} className="tm-area-item">
                    <span className="tm-area-name">
                      <GripHorizontal size={14} className="tm-drag-icon" />
                      {area.name}
                    </span>
                    <button className="tm-btn-icon danger" onClick={() => handleDeleteArea(area.id)}>
                      <Trash2 size={16} />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>

          {/* Tables Card */}
          <div className="tm-card">
            <div className="tm-card-head">
              <h3 className="tm-kicker">Add New Table</h3>
            </div>
            <div className="tm-form-group">
              <label>Table Name / Number</label>
              <input
                type="text"
                placeholder="e.g. Table 1, Booth A"
                value={newTableName}
                onChange={(e) => setNewTableName(e.target.value)}
              />
            </div>
            <div className="tm-form-group">
              <label>Seating Capacity</label>
              <input
                type="number"
                min="1"
                value={newTableCap}
                onChange={(e) => setNewTableCap(e.target.value)}
              />
            </div>
            <div className="tm-form-group">
              <label>Area / Section</label>
              <select value={newTableArea} onChange={(e) => setNewTableArea(e.target.value)}>
                <option value="" disabled>Select Area...</option>
                {areas.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <button className="tm-btn-primary w-full" onClick={handleAddTable}>
              Create Table
            </button>
          </div>
        </div>

        {/* Right Column: Table Grid */}
        <div className="tm-right-col tm-card">
          <div className="tm-card-head tm-flex-between">
            <h3 className="tm-kicker">Active Tables</h3>
            <div className="tm-search-wrap">
              <Search size={14} className="tm-search-icon" />
              <input
                type="text"
                placeholder="Search tables..."
                value={searchTerm}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="tm-tables-container">
            {isLoading ? (
              <p className="tm-empty-text" style={{ padding: "40px" }}>Loading layout...</p>
            ) : tables.length === 0 ? (
              <p className="tm-empty-text" style={{ padding: "40px" }}>No tables created yet.</p>
            ) : (
              Object.entries(groupedTables).map(([areaName, areaTables]) => {
                if (areaTables.length === 0) return null;
                return (
                  <div key={areaName} className="tm-area-group">
                    <h4 className="tm-area-header">{areaName}</h4>
                    <div className="tm-grid">
                      {areaTables.map(table => (
                        <div key={table.id} className="tm-table-card">
                          <button
                            className="tm-table-delete"
                            title="Delete Table"
                            onClick={() => handleDeleteTable(table.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                          {/* <div className="tm-table-icon">🍽️</div> */}
                          <div><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="tm-table-icon" aria-hidden="true"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"></path><path d="M7 2v20"></path><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"></path></svg></div>
                          <h4 className="tm-table-title">{table.tableName}</h4>
                          <button className="tm-btn-outline" onClick={async () => {
                            const name = window.prompt('New table name', table.tableName)?.trim();
                            if (!name || name === table.tableName) return;
                            const response = await fetch(`${API_URL}/tables/${restaurantId}/${table.id}`, {
                              method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tableName: name })
                            });
                            if (response.ok) await fetchData();
                            else window.alert('The table could not be renamed. Refresh the layout.');
                          }}>Rename</button>
                          <p className="tm-table-meta">Capacity: {table.capacity}</p>
                          <button className="tm-btn-outline w-full" disabled={!table.qrToken} onClick={() => setSelectedQr(table)}>
                            <QrCode size={14} style={{ marginRight: 6 }} />
                            {table.qrToken ? 'QR Code' : 'Regenerate QR first'}
                          </button>
                          <button
                            className="tm-btn-outline w-full"
                            style={{ marginTop: 8 }}
                            onClick={async () => {
                              if (!window.confirm("This will invalidate the printed QR code and close any active sitting for this table. Continue?")) return;
                              const reason = window.prompt("Reason for QR regeneration / closing any active sitting (8-500 characters):");
                              if (reason === null) return;
                              if (reason.trim().length < 8 || reason.length > 500) {
                                window.alert("Enter a reason between 8 and 500 characters.");
                                return;
                              }
                              try {
                                const res = await fetch(`${API_URL}/tables/${restaurantId}/${table.id}/regenerate-qr`, {
                                  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason, commandId: (() => {
                                    const key = `reztro:qr-rotation:${restaurantId}:${table.id}`;
                                    const pending = sessionStorage.getItem(key) || sessionCommandId();
                                    sessionStorage.setItem(key, pending);
                                    return pending;
                                  })() })
                                });
                                const data = await res.json();
                                if (data.ok) {
                                  sessionStorage.removeItem(`reztro:qr-rotation:${restaurantId}:${table.id}`);
                                  fetchData(); // refreshes `tables` state so the new qrToken is reflected everywhere
                                }
                              } catch (err) {
                                console.error(err);
                              }
                            }}
                          >
                            Regenerate QR
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* QR Code Modal Overlay */}
      {selectedQr && (
        <div className="tm-modal-backdrop" onClick={() => setSelectedQr(null)}>
          <div className="tm-modal-panel" onClick={e => e.stopPropagation()}>
            <button className="tm-modal-close" onClick={() => setSelectedQr(null)}>
              <X size={20} />
            </button>
            <h2 className="tm-modal-title">{selectedQr.tableName}</h2>
            <p className="tm-modal-meta">{selectedQr.area} • Seating: {selectedQr.capacity}</p>

            <div className="tm-qr-container">
              {/* Uses qrcode.react to generate a perfect canvas */}
              <QRCodeCanvas
                id="qr-canvas-element"
                value={getQrUrl(selectedQr)}
                size={200}
                level={"H"}
                includeMargin={true}
              />
            </div>

            <button className="tm-btn-primary w-full" onClick={downloadQR}>
              <Download size={16} style={{ marginRight: 8 }} />
              Download QR PNG
            </button>
          </div>
        </div>
      )}

    </div>
  );
}