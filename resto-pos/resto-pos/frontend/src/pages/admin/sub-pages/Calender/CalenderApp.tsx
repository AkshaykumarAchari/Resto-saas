import { apiFetch as fetch } from '../../../../utils/apiFetch';
import React, { useState, useEffect } from 'react';
import { Plus, X, Calendar as CalIcon, Clock, Users, Phone, Trash2, ChevronLeft, ChevronRight, ArrowLeft, User as UserIcon } from 'lucide-react';
import './Calender.css';

import { API_URL } from '../../../../config';

const format12Hour = (time24: string) => {
    if (!time24) return '';
    const [h, m] = time24.split(':');
    const hours = parseInt(h, 10);
    const suffix = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${m} ${suffix}`;
};
// 🆕 12-hour picker helpers — internal storage stays 24hr "HH:MM" (unchanged everywhere else)
const parseTime24 = (time24: string) => {
    if (!time24) return { hour: '', minute: '', ampm: 'AM' };
    const [hStr, mStr] = time24.split(':');
    const h = parseInt(hStr, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    let hour12 = h % 12;
    if (hour12 === 0) hour12 = 12;
    return { hour: String(hour12), minute: mStr, ampm };
};

const buildTime24 = (hour12: string, minute: string, ampm: string) => {
    if (!hour12 || !minute) return '';
    let h = parseInt(hour12, 10) % 12;
    if (ampm === 'PM') h += 12;
    return `${String(h).padStart(2, '0')}:${minute}`;
};

interface Event {
    id: string;
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    guests: number;
    name: string;
    phone: string;
    email?: string;
    type: 'reservation' | 'private' | 'internal';
    notes?: string;
    area?: string;
    tableId?: string;
}

export default function CalendarApp({ restaurantId }: { restaurantId: string }) {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [events, setEvents] = useState<Event[]>([]);

    const [areas, setAreas] = useState<any[]>([]);
    const [tables, setTables] = useState<any[]>([]);

    // 🚀 Unified Sidebar Logic — unchanged: also doubles as the "selected date"
    // source of truth for the mobile agenda view below.
    const [sidebarState, setSidebarState] = useState({
        isOpen: false,
        view: 'list' as 'list' | 'detail',
        activeDate: new Date().toISOString().split('T')[0],
        event: null as Event | null
    });

    const [isModalOpen, setIsModalOpen] = useState(false);

    const [formData, setFormData] = useState({
        title: '', date: '', startTime: '', endTime: '', guests: '2',
        name: '', phone: '', email: '', type: 'reservation', notes: '',
        area: '', tableId: ''
    });

    useEffect(() => {
        if ("Notification" in window && Notification.permission !== "granted" && Notification.permission !== "denied") {
            Notification.requestPermission();
        }
    }, []);

    const fetchEvents = async () => {
        if (!restaurantId) return;
        try {
            const [calRes, areaRes, tableRes] = await Promise.all([
                fetch(`${API_URL}/calendar/${restaurantId}`),
                fetch(`${API_URL}/areas/${restaurantId}`),
                fetch(`${API_URL}/tables/all/${restaurantId}`)
            ]);

            const calData = await calRes.json();
            const areaData = await areaRes.json();
            const tableData = await tableRes.json();

            if (areaData.ok) setAreas(areaData.areas);
            if (tableData.ok) setTables(tableData.tables);

            if (calData.ok) {
                const now = new Date();
                const activeEvents = calData.events.filter((ev: Event) => {
                    const eventEnd = new Date(`${ev.date}T${ev.endTime}`);
                    return eventEnd >= now;
                });
                setEvents(activeEvents);
            }
        } catch (e) {
            console.error("Failed to fetch calendar data:", e);
        }
    };

    useEffect(() => { fetchEvents(); }, [restaurantId]);

    useEffect(() => {
        const interval = setInterval(() => {
            const now = new Date();
            events.forEach(ev => {
                const eventStart = new Date(`${ev.date}T${ev.startTime}`);
                const diffMins = Math.round((eventStart.getTime() - now.getTime()) / 60000);

                if (diffMins === 15) {
                    const msg = `Upcoming: "${ev.title}" for ${ev.guests} guests starts in 15 mins!`;
                    if ("Notification" in window && Notification.permission === "granted") {
                        new Notification("Restaurant Schedule Alert", { body: msg, icon: '/favicon.ico' });
                    } else {
                        alert(`🚨 15 MIN ALERT: ${msg}`);
                    }
                }
            });
        }, 60000);
        return () => clearInterval(interval);
    }, [events]);

    const handleAddEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await fetch(`${API_URL}/calendar/${restaurantId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            setIsModalOpen(false);

            setFormData({
                title: '', date: '', startTime: '', endTime: '', guests: '2',
                name: '', phone: '', email: '', type: 'reservation', notes: '',
                area: '', tableId: ''
            });

            fetchEvents();
        } catch (err) {
            alert("Failed to save event");
        }
    };

    const handleDeleteEvent = async (id: string) => {
        if (!window.confirm("Are you sure you want to cancel this event?")) return;
        try {
            await fetch(`${API_URL}/calendar/${id}`, { method: 'DELETE' });
            setSidebarState({ ...sidebarState, isOpen: false, event: null });
            fetchEvents();
        } catch (err) {
            alert("Failed to delete event");
        }
    };

    const handlePrevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    const handleNextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    const handleToday = () => setCurrentDate(new Date());

    // 🆕 Year navigation — keeps the current month, only shifts the year
    const handlePrevYear = () => setCurrentDate(new Date(currentDate.getFullYear() - 1, currentDate.getMonth(), 1));
    const handleNextYear = () => setCurrentDate(new Date(currentDate.getFullYear() + 1, currentDate.getMonth(), 1));

    const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
    const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();

    const localToday = new Date();
    const todayStr = `${localToday.getFullYear()}-${String(localToday.getMonth() + 1).padStart(2, '0')}-${String(localToday.getDate()).padStart(2, '0')}`;

    const blanks = Array.from({ length: firstDayOfMonth }, (_, i) => i);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    // Filter events for the sidebar / mobile agenda list — unchanged
    const sidebarEvents = events.filter(e => e.date === sidebarState.activeDate).sort((a, b) => a.startTime.localeCompare(b.startTime));

    const weekdayShort = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

    const openDate = (dateStr: string) => {
        setSidebarState({ isOpen: true, view: 'list', activeDate: dateStr, event: null });
    };
    // 🆕 Renders an hour / minute / AM-PM select trio, writes back a 24hr "HH:MM" into formData
    const renderTimeSelector = (field: 'startTime' | 'endTime') => {
        const { hour, minute, ampm } = parseTime24(formData[field]);
        const updateTime = (newHour: string, newMinute: string, newAmpm: string) => {
            setFormData(prev => ({ ...prev, [field]: buildTime24(newHour, newMinute, newAmpm) }));
        };
        return (
            <div className="cal-time-select-group">
                <select className="cal-time-select" value={hour} onChange={e => updateTime(e.target.value, minute || '00', ampm)} required>
                    <option value="" disabled>HH</option>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(h => (
                        <option key={h} value={h}>{h}</option>
                    ))}
                </select>
                <span className="cal-time-sep">:</span>
                <select className="cal-time-select" value={minute} onChange={e => updateTime(hour || '12', e.target.value, ampm)} required>
                    <option value="" disabled>MM</option>
                    {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map(m => (
                        <option key={m} value={m}>{m}</option>
                    ))}
                </select>
                <select className="cal-time-ampm-select" value={ampm} onChange={e => updateTime(hour || '12', minute || '00', e.target.value)} required>
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                </select>
            </div>
        );
    };

    // 🆕 Table double-booking guard — true if this table already has an event
    // on the same date whose time range overlaps the one being created
    const isTableTimeConflict = (tableName: string) => {
        if (!formData.date || !formData.startTime || !formData.endTime) return false; // not enough info yet, don't block
        return events.some(ev => {
            if (ev.tableId !== tableName) return false;
            if (ev.date !== formData.date) return false;
            return formData.startTime < ev.endTime && formData.endTime > ev.startTime;
        });
    };

    // 🆕 If the user picks a time AFTER already selecting a table, and that
    // table becomes conflicted, clear the stale selection instead of silently
    // submitting a double-booking
    useEffect(() => {
        if (formData.tableId && isTableTimeConflict(formData.tableId)) {
            setFormData(prev => ({ ...prev, tableId: '' }));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData.date, formData.startTime, formData.endTime]);

    const activeDateLabel = new Date(sidebarState.activeDate + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

    // ── Shared agenda-list content (used in desktop sidebar AND mobile inline agenda) ──
    const renderAgendaList = () => (
        sidebarEvents.length === 0 ? (
            <div className="cal-empty-state">

                <p>No schedules for this date.</p>
                <button
                    className="cal-empty-add-btn"
                    onClick={() => { setFormData(prev => ({ ...prev, date: sidebarState.activeDate })); setIsModalOpen(true); }}
                >
                    <Plus size={14} /> Add Schedule
                </button>
            </div>
        ) : (
            sidebarEvents.map(ev => (
                <div
                    key={ev.id}
                    className={`cal-agenda-card ${ev.type}`}
                    onClick={() => setSidebarState({ ...sidebarState, isOpen: true, view: 'detail', event: ev })}
                >
                    <div className="cal-agenda-card-top">
                        <div className="cal-agenda-card-time">
                            <span className="cal-agenda-dot"></span>
                            {format12Hour(ev.startTime)}
                        </div>
                        <span className="cal-agenda-badge">{ev.guests} Guests</span>
                    </div>
                    <div className="cal-agenda-card-title">{ev.title}</div>
                    <div className="cal-agenda-card-footer">
                        <div className="cal-agenda-card-host"><UserIcon size={14} /> {ev.name}</div>
                        {(ev.area || ev.tableId) && (
                            <div className="cal-agenda-card-table">{ev.tableId || ev.area}</div>
                        )}
                    </div>
                </div>
            ))
        )
    );

    // ── Shared event-detail content (used in desktop sidebar AND mobile modal-less inline) ──
    const renderDetail = () => sidebarState.event && (
        <>
            <h2 className="cal-detail-title">{sidebarState.event.title}</h2>
            <span className={`cal-sidebar-tag ${sidebarState.event.type}`}>{sidebarState.event.type}</span>

            <div className="cal-detail-meta"><CalIcon size={14} /> {new Date(sidebarState.event.date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</div>
            <div className="cal-detail-meta"><Clock size={14} /> {format12Hour(sidebarState.event.startTime)} - {format12Hour(sidebarState.event.endTime)}</div>
            <div className="cal-detail-meta"><Users size={14} /> {sidebarState.event.guests} Guests</div>

            <hr className="cal-divider" />

            <h3 className="cal-detail-section-title">Contact Details</h3>
            <div className="cal-detail-meta cal-detail-strong"><UserIcon size={14} /> {sidebarState.event.name}</div>
            <div className="cal-detail-meta"><Phone size={14} /> {sidebarState.event.phone}</div>
            {sidebarState.event.email && <div className="cal-detail-meta">✉️ {sidebarState.event.email}</div>}

            {(sidebarState.event.area || sidebarState.event.tableId) && (
                <>
                    <hr className="cal-divider" />
                    <h3 className="cal-detail-section-title">Placement</h3>
                    <div className="cal-detail-meta"><strong>Area:</strong>&nbsp;{sidebarState.event.area}</div>
                    <div className="cal-detail-meta"><strong>Table:</strong>&nbsp;{sidebarState.event.tableId}</div>
                </>
            )}

            {sidebarState.event.notes && (
                <>
                    <hr className="cal-divider" />
                    <h3 className="cal-detail-section-title">Notes</h3>
                    <p className="cal-detail-notes">{sidebarState.event.notes}</p>
                </>
            )}

            <button className="cal-btn-danger" onClick={() => handleDeleteEvent(sidebarState.event!.id)}>
                <Trash2 size={14} /> Cancel / Remove Event
            </button>
        </>
    );

    return (
        <div className="cal-container">

            {/* HEADER — unchanged handlers */}
            <div className="cal-header">
                <div className="cal-header-left">
                    <div className="cal-month-title">
                        {currentDate.toLocaleString('default', { month: 'long' })}
                        <span className="cal-year-nav">
                            <button onClick={handlePrevYear} aria-label="Previous year"><ChevronLeft size={14} /></button>
                            <span className="cal-year-value">{currentDate.getFullYear()}</span>
                            <button onClick={handleNextYear} aria-label="Next year"><ChevronRight size={14} /></button>
                        </span>
                    </div>
                    <div className="cal-nav-arrows">
                        <button onClick={handlePrevMonth}><ChevronLeft size={18} /></button>
                        <button onClick={handleNextMonth}><ChevronRight size={18} /></button>
                    </div>

                </div>
                <div className="cal-actions">
                    <button className="cal-btn-add" onClick={() => {
                        setFormData(prev => ({ ...prev, date: sidebarState.activeDate || todayStr }));
                        setIsModalOpen(true);
                    }}>
                        <Plus size={14} /> Add Schedule
                    </button>
                </div>
            </div>
            {/* HEADER — unchanged handlers */}
            {/* <div className="cal-header">
                <div className="cal-header-left">
                    <div className="cal-nav-arrows">
                        <button onClick={handlePrevMonth}><ChevronLeft size={18} /></button>
                        <button onClick={handleNextMonth}><ChevronRight size={18} /></button>
                    </div>
                    <h1 className="cal-month-title">
                        {currentDate.toLocaleString('default', { month: 'long' })} <span>{currentDate.getFullYear()}</span>
                    </h1>
                </div>
                <div className="cal-actions">
                    <button className="cal-btn-add" onClick={() => {
                        setFormData(prev => ({ ...prev, date: sidebarState.activeDate || todayStr }));
                        setIsModalOpen(true);
                    }}>
                        <Plus size={14} /> Add Schedule
                    </button>
                </div>
            </div> */}

            {/* ── DESKTOP LAYOUT: month grid + agenda sidebar ── */}
            <div className="cal-main-body hide-on-mobile">
                <div className="cal-grid-wrapper">
                    <div className="cal-weekdays">
                        {weekdayShort.map(d => <div key={d} className="cal-weekday">{d}</div>)}
                    </div>

                    <div className="cal-days-grid">
                        {blanks.map(b => <div key={`blank-${b}`} className="cal-day-cell empty"></div>)}

                        {days.map(d => {
                            const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                            const dayEvents = events.filter(e => e.date === dateStr).sort((a, b) => a.startTime.localeCompare(b.startTime));
                            const isToday = dateStr === todayStr;
                            const isSelected = sidebarState.isOpen && sidebarState.activeDate === dateStr;

                            return (
                                <div
                                    key={d}
                                    className={`cal-day-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                                    onClick={() => openDate(dateStr)}
                                >
                                    <span className="cal-date-num">{d}</span>
                                    <div className="cal-event-pill-stack">
                                        {dayEvents.map(ev => (
                                            <div
                                                key={ev.id}
                                                className={`cal-event-pill ${ev.type}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSidebarState({ isOpen: true, view: 'detail', activeDate: dateStr, event: ev });
                                                }}
                                            >
                                                {format12Hour(ev.startTime)} - {ev.title}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* AGENDA SIDEBAR */}
                <aside className={`cal-sidebar ${sidebarState.isOpen ? 'open' : ''}`}>
                    {sidebarState.view === 'list' && (
                        <>
                            <div className="cal-sidebar-header">
                                <h2 className="cal-sidebar-date-title">{activeDateLabel}</h2>
                                <button className="cal-sidebar-close" onClick={() => setSidebarState({ ...sidebarState, isOpen: false })}><X size={18} /></button>
                            </div>
                            <div className="cal-sidebar-kicker">Scheduled Events</div>
                            <div className="cal-agenda-scroll">{renderAgendaList()}</div>
                        </>
                    )}

                    {sidebarState.view === 'detail' && sidebarState.event && (
                        <>
                            <div className="cal-sidebar-header">
                                <button className="cal-sidebar-close" onClick={() => setSidebarState({ ...sidebarState, view: 'list' })}>
                                    <ArrowLeft size={18} />
                                </button>
                                <button
                                    className="cal-sidebar-close cal-icon-danger"
                                    onClick={() => handleDeleteEvent(sidebarState.event!.id)}
                                    title="Delete event"
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                            {renderDetail()}
                        </>
                    )}

                    {sidebarState.view === 'list' && (
                        <button
                            className="cal-sidebar-footer-add"
                            onClick={() => { setFormData(prev => ({ ...prev, date: sidebarState.activeDate })); setIsModalOpen(true); }}
                        >
                            <Plus size={16} /> Add Schedule
                        </button>
                    )}
                </aside>
            </div>

            {/* ── MOBILE LAYOUT: date strip + inline agenda ── */}
            <div className="cal-mobile-body mobile-only">
                <div className="cal-date-strip">
                    {days.map(d => {
                        const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                        const isToday = dateStr === todayStr;
                        const isActive = sidebarState.activeDate === dateStr;
                        const hasEvents = events.some(e => e.date === dateStr);
                        const dow = new Date(currentDate.getFullYear(), currentDate.getMonth(), d).getDay();

                        return (
                            <div
                                key={d}
                                className={`cal-date-chip ${isActive ? 'active' : ''} ${isToday && !isActive ? 'today' : ''}`}
                                onClick={() => openDate(dateStr)}
                            >
                                <span className="cal-date-chip-dow">{weekdayShort[dow]}</span>
                                <span className="cal-date-chip-num">{d}</span>
                                {hasEvents && <span className="cal-date-chip-indicator"></span>}
                            </div>
                        );
                    })}
                </div>

                <div className="cal-mobile-agenda">
                    {sidebarState.view === 'list' || !sidebarState.event ? (
                        <>
                            <h3 className="cal-mobile-agenda-title">{activeDateLabel}</h3>
                            {renderAgendaList()}
                        </>
                    ) : (
                        <div className="cal-mobile-detail">
                            <div className="cal-mobile-detail-header">
                                <button className="cal-mobile-back" onClick={() => setSidebarState({ ...sidebarState, view: 'list', event: null })}>
                                    <ArrowLeft size={16} /> Back to agenda
                                </button>
                                <button
                                    className="cal-mobile-delete-btn"
                                    onClick={() => handleDeleteEvent(sidebarState.event!.id)}
                                    title="Delete event"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                            {renderDetail()}
                        </div>
                    )}
                </div>

                <button
                    className="cal-fab"
                    onClick={() => { setFormData(prev => ({ ...prev, date: sidebarState.activeDate || todayStr })); setIsModalOpen(true); }}
                >
                    <Plus size={26} />
                </button>
            </div>

            {/* ADD MODAL — unchanged logic, restyled */}
            {isModalOpen && (
                <div className="cal-modal-overlay" onClick={() => setIsModalOpen(false)}>
                    <div className="cal-modal" onClick={e => e.stopPropagation()}>
                        <h2 className="cal-sidebar-date-title" style={{ marginBottom: '20px' }}>Add Schedule / Reservation</h2>
                        <form onSubmit={handleAddEvent}>
                            <div className="cal-form-group">
                                <label>Event / Name Title</label>
                                <input required type="text" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} placeholder="e.g. Birthday Party" />
                            </div>

                            <div style={{ display: 'flex', gap: '15px' }}>
                                <div className="cal-form-group" style={{ flex: 1 }}>
                                    <label>Date</label>
                                    <input required type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
                                </div>
                                <div className="cal-form-group" style={{ width: '80px' }}>
                                    <label>Guests</label>
                                    <input required type="number" min="1" value={formData.guests} onChange={e => setFormData({ ...formData, guests: e.target.value })} />
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '15px' }}>
                                <div className="cal-form-group" style={{ flex: 1 }}>
                                    <label>Start Time</label>
                                    {renderTimeSelector('startTime')}
                                </div>
                                <div className="cal-form-group" style={{ flex: 1 }}>
                                    <label>End Time</label>
                                    {renderTimeSelector('endTime')}
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '15px' }}>
                                <div className="cal-form-group" style={{ flex: 1 }}>
                                    <label>Host Name</label>
                                    <input required type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                                </div>
                                <div className="cal-form-group" style={{ flex: 1 }}>
                                    <label>Phone</label>
                                    <input required type="tel" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} />
                                </div>
                            </div>

                            <div className="cal-form-group">
                                <label>Type</label>
                                <select value={formData.type} onChange={e => setFormData({ ...formData, type: e.target.value as any })}>
                                    <option value="reservation">Table Reservation</option>
                                    <option value="private">Private Event / Party</option>
                                    <option value="internal">Internal Staff / Maintenance</option>
                                </select>
                            </div>

                            <div style={{ display: 'flex', gap: '15px' }}>
                                <div className="cal-form-group" style={{ flex: 1 }}>
                                    <label>Area / Section</label>
                                    <select required value={formData.area} onChange={e => setFormData({ ...formData, area: e.target.value, tableId: '' })}>
                                        <option value="">-- Select Area --</option>
                                        {areas.map(a => <option key={a.id} value={a.name}>{a.name}</option>)}
                                    </select>
                                </div>
                                <div className="cal-form-group" style={{ flex: 1 }}>
                                    <label>Table</label>
                                    <select required value={formData.tableId} onChange={e => setFormData({ ...formData, tableId: e.target.value })} disabled={!formData.area}>
                                        <option value="">-- Select Table --</option>
                                        {tables
                                            .filter(t => t.area === formData.area)
                                            .filter(t => !isTableTimeConflict(t.tableName))
                                            .map(t => (
                                                <option key={t.id} value={t.tableName}>{t.tableName} (Cap: {t.capacity})</option>
                                            ))}
                                    </select>
                                </div>
                            </div>

                            <div className="cal-form-group">
                                <label>Notes (Optional)</label>
                                <input type="text" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} placeholder="Special requests..." />
                            </div>

                            <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                                <button type="button" onClick={() => setIsModalOpen(false)} className="cal-btn-cancel">Cancel</button>
                                <button type="submit" style={{ flex: 2 }} className="cal-btn-add">Save Schedule</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
}