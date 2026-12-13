import { apiFetch as fetch, hasCapability } from '../../../../utils/apiFetch';
import React, { useState, useEffect } from 'react';
import { io } from '../../../../utils/secureSocket';
import { Trash2, Edit } from 'lucide-react'; // 🚀 Added professional icons
import './Staffmanagement.css';
import { API_URL, SOCKET_URL } from '../../../../config';

import { needsLatinRendering } from '../../../../utils/publicIdentifier';
import { IdentifierDetails, PublicId } from '../../../../utils/PublicId';
import { useEmployeePresence } from './useEmployeePresence';

function EmployeePresenceStatus({ presence, staffId }: { presence: ReturnType<typeof useEmployeePresence>; staffId: string }) {
  const apps = presence.status === 'verified' ? presence.online.get(staffId) : undefined;
  const label = apps?.length
    ? 'Online — ' + apps.map(app => app === 'kitchen' ? 'Kitchen' : 'Staff').join(' & ')
    : { verified: 'Offline', unavailable: 'Presence unavailable', reconnecting: 'Checking presence…' }[presence.status];
  return <span className={apps?.length ? 'pill-active' : 'pill-inactive'}>{label}</span>;
}

export default function StaffManagementApp({ restaurantId }: { restaurantId: string }) {
  const [activeTab, setActiveTab] = useState<'directory' | 'assignments' | 'logs'>('directory');
  const presence = useEmployeePresence(restaurantId, activeTab === 'directory');
  const [staff, setStaff] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [tables, setTables] = useState<any[]>([]);

  // 🚀 EDIT STATES
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editingAssignId, setEditingAssignId] = useState<string | null>(null);

  const [reviewedLatinName, setReviewedLatinName] = useState('');
  const [staffForm, setStaffForm] = useState({ name: '', age: '', phone: '', email: '', isMarried: 'No', gender: 'Male', role: 'Waiter', address: '' });
  
  const localToday = new Date().toISOString().split('T')[0];
  const [assignForm, setAssignForm] = useState({ staffId: '', areaId: '', selection: '', date: localToday, time: '09:00' });

  const fetchData = async () => {
    if (!restaurantId) return;
    const [sRes, aRes, arRes, tRes] = await Promise.all([
      fetch(`${API_URL}/staff/${restaurantId}`),
      fetch(`${API_URL}/staff-assignments/${restaurantId}`),
      fetch(`${API_URL}/areas/${restaurantId}`),
      fetch(`${API_URL}/tables/all/${restaurantId}`)
    ]);
    const sData = await sRes.json(); const aData = await aRes.json(); const arData = await arRes.json(); const tData = await tRes.json();
    if (sData.ok) setStaff(sData.staff);
    if (aData.ok) setAssignments(aData.assignments);
    if (arData.ok) setAreas(arData.areas);
    if (tData.ok) setTables(tData.tables);
  };

  useEffect(() => {
    fetchData();
    const socket = io(SOCKET_URL, {
      extraHeaders: { 'Bypass-Tunnel-Reminder': 'true' },
    });
    socket.on('connect', () => { socket.emit('join_restaurant', { restaurantId }); fetchData(); });
    socket.on('layout_updated', () => fetchData());
    socket.on('staff_updated', () => fetchData());
    return () => { socket.disconnect(); };
  }, [restaurantId]);

  // ─── STAFF CRUD ───────────────────────────────────────────
  const handleAddOrUpdateStaff = async (e: any) => {
    e.preventDefault();
    if (!hasCapability('staff.manage')) return;
    if (editingStaffId) {
      // 🚀 UPDATE
      await fetch(`${API_URL}/staff/${editingStaffId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(staffForm) });
      setEditingStaffId(null);
    } else {
      // 🚀 CREATE
      const uniqueRestoCode = restaurantId.replace('RESTO-', '').toUpperCase();
      const randomDigits = Math.floor(10 + Math.random() * 90);
      const staffInitials = staffForm.name.replace(/[^a-zA-Z]/g, '').substring(0, 2).toUpperCase().padEnd(2, 'X');
      const newEmployeeId = `${uniqueRestoCode}-${randomDigits}${staffInitials}`;
      const response = await fetch(`${API_URL}/staff/${restaurantId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({...staffForm, employeeId: newEmployeeId, ...(needsLatinRendering(staffForm.name) ? { reviewedLatinName } : {})}) });
      if (!response.ok) { window.alert((await response.json()).error || 'Employee creation failed'); return; }
      setReviewedLatinName('');
    }
    setStaffForm({ name: '', age: '', phone: '', email: '', isMarried: 'No', gender: 'Male', role: 'Waiter', address: '' });
    fetchData();
  };

  const handleEditStaff = (s: any) => {
    setStaffForm({ name: s.name, age: s.age, phone: s.phone, email: s.email || '', isMarried: s.isMarried, gender: s.gender, role: s.role, address: s.address });
    setEditingStaffId(s.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteStaff = async (id: string) => {
    if (!hasCapability('staff.manage')) return;
    if (!window.confirm("Remove this staff member completely?")) return;
    await fetch(`${API_URL}/staff/${id}`, { method: 'DELETE' });
    fetchData();
  };

  // ─── ASSIGNMENTS CRUD ─────────────────────────────────────
  const handleAssignOrUpdate = async (e: any) => {
    e.preventDefault();
    if (!hasCapability('assignment.manage')) return;
    const staffMember = staff.find(s => s.id === assignForm.staffId);
    if (!staffMember) return;
    
    const target = tables.find(table => table.id === assignForm.selection);
    const bindArea = target && !areas.some(area => area.id === target.areaId);
    if (bindArea && !window.confirm(`Link table ${target.tableName} (${target.id}) to the selected area? Staff assigned to the whole area will gain access.`)) return;
    const payload = {
      staffId: staffMember.id, staffName: staffMember.name, role: staffMember.role, 
      areaId: assignForm.areaId, scopeType: assignForm.selection === 'area:*' ? 'area' : 'table',
      ...(bindArea && { confirmAreaBinding: true }),
      tableDocId: assignForm.selection === 'area:*' ? null : assignForm.selection, isHelper: false,
      date: assignForm.date, time: assignForm.time
    };

    const result = await fetch(`${API_URL}/staff-assignments/${editingAssignId || restaurantId}`, {
      method: editingAssignId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    if (!result.ok) { window.alert('Assignment could not be saved. Refresh and verify the selected staff, area and table.'); return; }
    setEditingAssignId(null);
    setAssignForm({ staffId: '', areaId: '', selection: '', date: localToday, time: '09:00' });
    fetchData();
  };

  const handleEditAssign = (a: any) => {
    setAssignForm({ staffId: a.staffId, areaId: a.areaId || '', selection: a.scopeType === 'area' ? 'area:*' : a.tableDocId || '', date: a.date, time: a.time });
    setEditingAssignId(a.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteAssign = async (id: string) => {
    if (!hasCapability('assignment.manage')) return;
    if (!window.confirm("Remove this assigned task?")) return;
    await fetch(`${API_URL}/staff-assignments/${id}`, { method: 'DELETE' });
    fetchData(); 
  };

  return (
    <div className="staff-container">
      <div className="staff-tabs">
        <button className={`staff-tab-btn ${activeTab === 'directory' ? 'active' : ''}`} onClick={() => setActiveTab('directory')}>Staff Directory</button>
        <button className={`staff-tab-btn ${activeTab === 'assignments' ? 'active' : ''}`} onClick={() => setActiveTab('assignments')}>Daily Assignments</button>
        <button className={`staff-tab-btn ${activeTab === 'logs' ? 'active' : ''}`} onClick={() => setActiveTab('logs')}>Working Hrs / Logs</button>
      </div>

      {activeTab === 'directory' && (
        <div className="staff-card">
          <h3 style={{marginBottom: '15px'}}>{editingStaffId ? 'Edit Employee Details' : 'Onboard New Employee'}</h3>
          <form onSubmit={handleAddOrUpdateStaff}>
            <div className="staff-form-row">
              <div className="staff-input-group"><label>Name</label><input required className="staff-input" value={staffForm.name} onChange={e => setStaffForm({...staffForm, name: e.target.value})} /></div>
              <div className="staff-input-group"><label>Phone</label><input required className="staff-input" value={staffForm.phone} onChange={e => setStaffForm({...staffForm, phone: e.target.value})} /></div>
              <div className="staff-input-group"><label>Display role (does not grant access)</label><select className="staff-input" value={staffForm.role} onChange={e => setStaffForm({...staffForm, role: e.target.value})}><option>Waiter</option><option>Ground Manager</option><option>Main Manager</option><option>Cleaner</option></select></div>
            </div>
            <div className="staff-form-row">
              <div className="staff-input-group"><label>Age</label><input type="number" className="staff-input" value={staffForm.age} onChange={e => setStaffForm({...staffForm, age: e.target.value})} /></div>
              <div className="staff-input-group"><label>Gender</label><select className="staff-input" value={staffForm.gender} onChange={e => setStaffForm({...staffForm, gender: e.target.value})}><option>Male</option><option>Female</option><option>Other</option></select></div>
              <div className="staff-input-group"><label>Married</label><select className="staff-input" value={staffForm.isMarried} onChange={e => setStaffForm({...staffForm, isMarried: e.target.value})}><option>No</option><option>Yes</option></select></div>
            </div>
            <div className="staff-form-row">
              <div className="staff-input-group"><label>Address</label><input className="staff-input" value={staffForm.address} onChange={e => setStaffForm({...staffForm, address: e.target.value})} /></div>
              
              <div style={{ display: 'flex', gap: '10px', alignSelf: 'flex-end' }}>
                {!editingStaffId && staffForm.name && needsLatinRendering(staffForm.name) && <label>Reviewed Latin employee name<input required maxLength={120} value={reviewedLatinName} onChange={e => setReviewedLatinName(e.target.value)} /></label>}
                {editingStaffId && (
                  <button type="button" className="staff-btn" style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-main)' }} onClick={() => { setEditingStaffId(null); setStaffForm({ name: '', age: '', phone: '', email: '', isMarried: 'No', gender: 'Male', role: 'Waiter', address: '' }); }}>Cancel</button>
                )}
                <button type="submit" disabled={!hasCapability('staff.manage')} className="staff-btn">{editingStaffId ? 'Update Employee' : 'Save Employee'}</button>
              </div>
            </div>
          </form>
          <hr style={{margin: '20px 0', border: 'none', borderTop: '1px solid var(--border)'}}/>
          <h3>All Staff ({staff.length})</h3>
          <table className="staff-table" style={{marginTop: '10px'}}>
            <thead><tr><th>EMP ID</th><th>Name</th><th>Role</th><th>Phone</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {staff.map(s => (
                <tr key={s.id}>
                  <td>
                    {s.employeeAlias ? <>
                      <PublicId value={s.employeeAlias} label="Employee ID" />
                      <IdentifierDetails employeeId={s.employeeId} />
                    </> : s.employeeId ? <><code>{s.employeeId}</code><br /><small>Legacy ID</small></> : <small>Public ID pending</small>}
                  </td>
                  <td><strong>{s.name}</strong></td><td>{s.role}</td><td>{s.phone}</td>
                  <td><EmployeePresenceStatus presence={presence} staffId={s.id} /></td>
                  <td style={{ display: 'flex', gap: '15px' }}>
                    {/* 🚀 FIXED: Added Edit and Delete Icons */}
                    <button disabled={!hasCapability('staff.manage')} onClick={() => handleEditStaff(s)} style={{background:'transparent', border:'none', color:'var(--text-main)', cursor:'pointer'}} title="Edit"><Edit size={16}/></button>
                    <button disabled={!hasCapability('staff.manage')} onClick={() => handleDeleteStaff(s.id)} style={{background:'transparent', border:'none', color:'#ff3b30', cursor:'pointer'}} title="Delete"><Trash2 size={16}/></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'assignments' && (
        <div className="staff-card">
          <h3 style={{marginBottom: '15px'}}>{editingAssignId ? 'Edit Task-Sheet' : 'Create Task-Sheet'}</h3>
          <form onSubmit={handleAssignOrUpdate} className="staff-form-row">
            <div className="staff-input-group">
              <label>Select Staff</label>
              <select required className="staff-input" value={assignForm.staffId} onChange={e => setAssignForm({...assignForm, staffId: e.target.value})}>
                <option value="">-- Choose --</option>
                {staff.map(s => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)}
              </select>
            </div>
            <div className="staff-input-group">
              <label>Assign Area</label>
              <select required className="staff-input" value={assignForm.areaId} onChange={e => setAssignForm({...assignForm, areaId: e.target.value, selection: ''})}>
                <option value="">-- Choose Area --</option>
                {areas.map(a => <option key={a.id} value={a.id}>{a.name}{areas.some(other => other.id !== a.id && other.name === a.name) ? ` (${a.id})` : ''}</option>)}
              </select>
            </div>
            <div className="staff-input-group">
              <label>Assign Table</label>
              <select required className="staff-input" value={assignForm.selection} onChange={e => setAssignForm({...assignForm, selection: e.target.value})} disabled={!assignForm.areaId}>
                <option value="">-- Choose scope --</option>
                <option value="area:*">All Tables in Area</option>
                {tables.filter(t => t.areaId === assignForm.areaId || !areas.some(area => area.id === t.areaId)).map(t =>
                  <option key={t.id} value={t.id}>{t.tableName}{!areas.some(area => area.id === t.areaId)
                    ? ` (confirm area, ${t.id})` : tables.some(other => other.id !== t.id && other.tableName === t.tableName)
                      ? ` (${t.id})` : ''}</option>)}
              </select>
            </div>
            <div className="staff-input-group">
              <label>Date</label>
              <input type="date" required className="staff-input" value={assignForm.date} onChange={e => setAssignForm({...assignForm, date: e.target.value})} />
            </div>
            <div className="staff-input-group">
              <label>Time</label>
              <input type="time" required className="staff-input" value={assignForm.time} onChange={e => setAssignForm({...assignForm, time: e.target.value})} />
            </div>

            <div style={{ display: 'flex', gap: '10px', alignSelf: 'flex-end' }}>
              {editingAssignId && (
                <button type="button" className="staff-btn" style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-main)' }} onClick={() => { setEditingAssignId(null); setAssignForm({ staffId: '', areaId: '', selection: '', date: localToday, time: '09:00' }); }}>Cancel</button>
              )}
              <button type="submit" disabled={!hasCapability('assignment.manage')} className="staff-btn">{editingAssignId ? 'Update Task' : 'Assign Task'}</button>
            </div>
          </form>
          <hr style={{margin: '20px 0', border: 'none', borderTop: '1px solid var(--border)'}}/>
          <h3>Task Schedule</h3>
          <table className="staff-table" style={{marginTop: '10px'}}>
            <thead><tr><th>Date & Time</th><th>Staff Name</th><th>Role</th><th>Location</th><th>Action</th></tr></thead>
            <tbody>
              {assignments.filter(a => !a.isHelper).map(a => (
                <tr key={a.id}>
                  <td style={{color:'var(--accent-orange)'}}><strong>{a.date} | {a.time}</strong></td>
                  <td><strong>{a.staffName}</strong></td><td>{a.role}</td>
                  <td>{a.area} - {a.scopeType === 'area' ? 'All Tables' : a.tableDocId ? tables.find(t => t.id === a.tableDocId)?.tableName || a.tableId : `${a.tableId || ''} (reassignment required)`}</td>
                  <td style={{ display: 'flex', gap: '15px' }}>
                    {/* 🚀 FIXED: Added Edit and Delete Icons */}
                    <button disabled={!hasCapability('assignment.manage')} onClick={() => handleEditAssign(a)} style={{background:'transparent', border:'none', color:'var(--text-main)', cursor:'pointer'}} title="Edit"><Edit size={16}/></button>
                    <button disabled={!hasCapability('assignment.manage')} onClick={() => handleDeleteAssign(a.id)} style={{background:'transparent', border:'none', color:'#ff3b30', cursor:'pointer'}} title="Delete"><Trash2 size={16}/></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="staff-card">
          <h3 style={{marginBottom: '15px'}}>Helper & Working Logs</h3>
          <table className="staff-table">
            <thead><tr><th>Date</th><th>Helper Name</th><th>Assisted Table</th><th>Reason</th></tr></thead>
            <tbody>
              {assignments.filter(a => a.isHelper).map(a => (
                <tr key={a.id}>
                  <td>{a.date}</td>
                  <td><strong style={{color: 'var(--accent-orange)'}}>{a.staffName}</strong></td>
                  <td>{a.tableId}</td>
                  <td>{a.helperReason}</td>
                </tr>
              ))}
              {assignments.filter(a => a.isHelper).length === 0 && <tr><td colSpan={4} style={{textAlign:'center', color:'#888'}}>No helper logs recorded.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
