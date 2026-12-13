import { apiFetch as fetch } from '../../utils/apiFetch';
import { getPrincipal, hasCapability } from '../../utils/apiFetch';
// import React, { useState, useEffect } from 'react';
// import './admin.css';
// import HomePage from './sub-pages/HomePage/HomePage';
// import ProfileSidebar from './ProfileSidebar';
// import MenuManagement from './sub-pages/MenuManagement/MenuManagement';
// import OrdersManagement from './sub-pages/OrdersManagement/OrdersManagement';
// import TableManagement from './sub-pages/TableManagement/TableManagement';
// import PromotionApp from './sub-pages/PromotionPage/PromotionApp';
// import CalendarApp from './sub-pages/Calender/CalenderApp';
// import StaffManagementApp from './sub-pages/StaffManagement/StaffManagementApp';
// import InventoryApp from './sub-pages/Inventory/Inventory';
// import IntegrationsDashboard from './sub-pages/Integrations/IntegrationsDashboard';
// import BillingAndTaxDashboard from './sub-pages/BillingAndTax/BillingAndTaxDashboard';
// import { API_URL } from '../../config';

// export default function AdminApp() {
//   const [activeView, setActiveView] = useState('overview');
//   const [isSidebarOpen, setIsSidebarOpen] = useState(false);

//   const [profileData, setProfileData] = useState<any>(getPrincipal()?.profile || null);
//   const [isProfileSidebarOpen, setIsProfileSidebarOpen] = useState(false);
//   const restaurantId = getPrincipal()?.restaurantId || '';

//   useEffect(() => {
//     if (restaurantId && hasCapability('admin')) {
//       // ✅ FIX: API_URL already contains /api, so path here is /admin/profile/...
//       fetch(`${API_URL}/admin/profile/${restaurantId}`)
//         .then(res => {
//           if (!res.ok) throw new Error(`HTTP ${res.status}`);
//           return res.json();
//         })
//         .then(data => {
//           if (data.ok && data.profile) {
//             setProfileData(data.profile);
//           }
//         })
//         .catch(err => console.error("Error fetching profile:", err));
//     }
//   }, [restaurantId]);

//   const handleProfileUpdate = (updatedData: any) => {
//     setProfileData((prev: any) => ({ ...prev, ...updatedData }));
//   };

//   const handleNavClick = (view: string) => {
//     setActiveView(view);
//     setIsSidebarOpen(false);
//   };

//   const getInitial = (name: string) => {
//     return name && name.trim() ? name.trim().charAt(0).toUpperCase() : '?';
//   };

//   const renderCurrentView = () => {
//     switch (activeView) {
//       case 'overview':
//         return <HomePage restaurantId={restaurantId} onNavigate={handleNavClick} />;
//       case 'Order Management': return <OrdersManagement restaurantId={restaurantId} />;
//       case 'Menu Management': return <MenuManagement />;
//       case 'Table Management': return <TableManagement restaurantId={restaurantId} />;
//       case 'Promo Management': return <PromotionApp restaurantId={restaurantId} />;
//       case 'calendar': return <CalendarApp restaurantId={restaurantId} />;
//       case 'Staff Management': return <StaffManagementApp restaurantId={restaurantId} />;
//       case 'Inventory Management': return <InventoryApp restaurantId={restaurantId} />
//       case 'Integrations': return <IntegrationsDashboard restaurantId={restaurantId} />;
//       case 'Billing': return <BillingAndTaxDashboard restaurantId={restaurantId} />;
//       case 'reviews': return <div style={{ padding: '40px', textAlign: 'center' }}><h2>⭐ Reviews</h2></div>;
//       default:
//         return (
//           <div style={{ background: 'var(--bg-card)', borderRadius: '12px', padding: '40px', border: '1px dashed var(--border)', textAlign: 'center', marginTop: '20px' }}>
//             <h2 style={{ color: 'var(--text-main)', marginBottom: '10px' }}>Module Placeholder</h2>
//             <p style={{ color: 'var(--text-muted)' }}>Currently viewing the <strong>{activeView.toUpperCase()}</strong> module.</p>
//           </div>
//         );
//     }
//   };

//   return (
//     <div className="admin-layout">

//       {/* --- MOBILE OVERLAY --- */}
//       <div
//         className={`admin-sidebar-overlay ${isSidebarOpen ? 'show' : ''}`}
//         onClick={() => setIsSidebarOpen(false)}
//       ></div>

//       {/* --- SIDEBAR --- */}
//       <aside className={`admin-sidebar ${isSidebarOpen ? 'open' : ''}`}>
//         <div className="sidebar-header">
//           <div className="brand-wrapper">
//             <div className="brand-icon">R</div>
//             <span className="brand-title">Reztro</span>
//           </div>
//           <button className="close-sidebar-btn" onClick={() => setIsSidebarOpen(false)}>✕</button>
//         </div>

//         <div className="sidebar-divider"></div>

//         <nav className="sidebar-nav">
//           <button className={`nav-item ${activeView === 'overview' ? 'active' : ''}`} onClick={() => handleNavClick('overview')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
//               </span>
//               <span className="nav-text">Dashboard</span>
//             </div>
//           </button>

//           <button className={`nav-item ${activeView === 'Order Management' ? 'active' : ''}`} onClick={() => handleNavClick('Order Management')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
//               </span>
//               <span className="nav-text">Orders</span>
//             </div>
//           </button>

//           <button className={`nav-item ${activeView === 'Menu Management' ? 'active' : ''}`} onClick={() => handleNavClick('Menu Management')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"></path><path d="M7 2v20"></path><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"></path></svg>
//               </span>
//               <span className="nav-text">Menu</span>
//             </div>
//           </button>

//           <button className={`nav-item ${activeView === 'Table Management' ? 'active' : ''}`} onClick={() => handleNavClick('Table Management')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="6" rx="2"></rect><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"></path><path d="M9 22v-4"></path><path d="M15 22v-4"></path></svg>
//               </span>
//               <span className="nav-text">Tables & QR</span>
//             </div>
//           </button>

//           <button className={`nav-item ${activeView === 'Promo Management' ? 'active' : ''}`} onClick={() => handleNavClick('Promo Management')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//                   <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
//                   <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
//                 </svg>
//               </span>
//               <span className="nav-text">Promotion</span>
//             </div>
//           </button>

//           <button className={`nav-item ${activeView === 'calendar' ? 'active' : ''}`} onClick={() => handleNavClick('calendar')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
//               </span>
//               <span className="nav-text">Calendar</span>
//             </div>
//           </button>

//           <button className={`nav-item ${activeView === 'Staff Management' ? 'active' : ''}`} onClick={() => handleNavClick('Staff Management')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//                   <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
//                   <circle cx="9" cy="7" r="4"></circle>
//                   <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
//                   <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
//                 </svg>
//               </span>
//               <span className="nav-text">Staff Mng</span>
//             </div>
//           </button>

//           <button className={`nav-item ${activeView === 'Inventory Management' ? 'active' : ''}`} onClick={() => handleNavClick('Inventory Management')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
//               </span>
//               <span className="nav-text">Inventory</span>
//             </div>
//           </button>

//           <button className={`nav-item ${activeView === 'reviews' ? 'active' : ''}`} onClick={() => handleNavClick('reviews')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
//               </span>
//               <span className="nav-text">Reviews</span>
//             </div>
//           </button>

//           <button className={`nav-item ${activeView === 'Integrations' ? 'active' : ''}`} onClick={() => handleNavClick('Integrations')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//                   <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
//                 </svg>
//               </span>
//               <span className="nav-text">Integrations</span>
//             </div>
//           </button>

//           <button className={`nav-item ${activeView === 'Billing' ? 'active' : ''}`} onClick={() => handleNavClick('Billing')}>
//             <div className="nav-left">
//               <span className="nav-icon">
//                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
//                   <polyline points="6 9 6 2 18 2 18 9" />
//                   <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
//                   <rect x="6" y="14" width="12" height="8" />
//                 </svg>
//               </span>
//               <span className="nav-text">Billing & Tax</span>
//             </div>
//           </button>
//         </nav>
//       </aside>

//       {/* --- MAIN RIGHT SECTION --- */}
//       <div className="admin-main">

//         {/* HEADER */}
//         <header className="admin-topbar">
//           <div className="topbar-left">
//             <button className="mobile-menu-btn" onClick={() => setIsSidebarOpen(true)}>
//               <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
//             </button>
//             <h1 className="topbar-title">
//               {activeView === 'overview' ? 'Dashboard' :
//                 activeView === 'Table Management' ? 'Table & QR Management' :
//                   activeView === 'Integrations' ? 'Delivery Integrations' :
//                     activeView === 'Billing' ? 'Billing & Tax Management' :
//                       activeView.charAt(0).toUpperCase() + activeView.slice(1)}
//             </h1>
//           </div>

//           <div className="topbar-right">
//             <div className="topbar-search">
//               <span className="search-icon">
//                 <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
//               </span>
//               <input type="text" placeholder="Search..." />
//             </div>

//             {/* <div className="topbar-actions hide-on-mobile">
//               <button className="action-btn">
//                 <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
//               </button>
//             </div> */}
//             <div className="topbar-actions hide-on-mobile">
//               <NotificationBell restaurantId={restaurantId} onNavigate={handleNavClick} />
//             </div>

//             <div
//               className="admin-profile"
//               onClick={() => setIsProfileSidebarOpen(true)}
//               title="Open profile"
//               style={{ cursor: 'pointer' }}
//             >
//               {profileData?.profileImage ? (
//                 <img
//                   src={profileData.profileImage}
//                   alt="Profile"
//                   style={{
//                     width: '34px',
//                     height: '34px',
//                     borderRadius: '50%',
//                     objectFit: 'cover',
//                     border: '2px solid #E5E7EB',
//                     display: 'block',
//                   }}
//                 />
//               ) : (
//                 <div className="topbar-avatar-fallback">
//                   {getInitial(profileData?.name || profileData?.restaurantName)}
//                 </div>
//               )}
//             </div>
//           </div>
//         </header>

//         {/* DYNAMIC VIEW CONTAINER */}
//         <main className="admin-view-container">
//           {renderCurrentView()}
//         </main>

//         {/* FOOTER */}
//         <footer className="admin-footer">
//           <div>© {new Date().getFullYear()} Reztro Inc. All rights reserved.</div>
//           <div className="footer-center-links">
//             <a href="#privacy">Privacy</a>
//             <a href="#terms">Terms</a>
//             <a href="#support">Support</a>
//           </div>
//         </footer>

//       </div>

//       {/* --- PROFILE DRAWER --- */}
//       <ProfileSidebar
//         isOpen={isProfileSidebarOpen}
//         onClose={() => setIsProfileSidebarOpen(false)}
//         profileData={profileData}
//         restaurantId={restaurantId}
//         onProfileUpdate={handleProfileUpdate}
//       />
//     </div>
//   );
// }





import React, { useState, useEffect } from 'react';
import './admin.css';
import HomePage from './sub-pages/HomePage/HomePage';
import ProfileSidebar from './ProfileSidebar';
import MenuManagement from './sub-pages/MenuManagement/MenuManagement';
import OrdersManagement from './sub-pages/OrdersManagement/OrdersManagement';
import TableManagement from './sub-pages/TableManagement/TableManagement';
import PromotionApp from './sub-pages/PromotionPage/PromotionApp';
import CalendarApp from './sub-pages/Calender/CalenderApp';
import StaffManagementApp from './sub-pages/StaffManagement/StaffManagementApp';
import EmployeeAccess from './sub-pages/StaffManagement/EmployeeAccess';
import InventoryApp from './sub-pages/Inventory/Inventory';
import IntegrationsDashboard from './sub-pages/Integrations/IntegrationsDashboard';
import BillingAndTaxDashboard from './sub-pages/BillingAndTax/BillingAndTaxDashboard';
import NotificationBell from './Notificationicon/NotificationBell';
import { API_URL } from '../../config';

export default function AdminApp() {
  const [activeView, setActiveView] = useState('overview');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [profileData, setProfileData] = useState<any>(getPrincipal()?.profile || null);
  const [isProfileSidebarOpen, setIsProfileSidebarOpen] = useState(false);
  const restaurantId = getPrincipal()?.restaurantId || '';

  useEffect(() => {
    if (restaurantId && hasCapability('admin')) {
      // ✅ FIX: API_URL already contains /api, so path here is /admin/profile/...
      fetch(`${API_URL}/admin/profile/${restaurantId}`)
        .then(res => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then(data => {
          if (data.ok && data.profile) {
            setProfileData(data.profile);
          }
        })
        .catch(err => console.error("Error fetching profile:", err));
    }
  }, [restaurantId]);

  const handleProfileUpdate = (updatedData: any) => {
    setProfileData((prev: any) => ({ ...prev, ...updatedData }));
  };

  const handleNavClick = (view: string) => {
    setActiveView(view);
    setIsSidebarOpen(false);
  };

  const getInitial = (name: string) => {
    return name && name.trim() ? name.trim().charAt(0).toUpperCase() : '?';
  };

  const renderCurrentView = () => {
    if (['Promo Management', 'calendar', 'Inventory Management', 'Integrations'].includes(activeView)) {
      return <div role="status" style={{ padding: 24 }}>This feature is currently unavailable. Existing records are preserved.</div>;
    }
    const capability: Record<string, string> = { overview: 'report.read', 'Order Management': 'report.read', 'Menu Management': 'catalog.manage', 'Table Management': 'layout.manage', 'Staff Management': 'staff.read', 'Access Management': 'access.manage', Billing: 'billing.manage' };
    if (capability[activeView] && !hasCapability(capability[activeView])) return <div role="alert" style={{ padding: 24 }}>You do not have permission to access this page.</div>;
    switch (activeView) {
      case 'overview':
        return <HomePage restaurantId={restaurantId} onNavigate={handleNavClick} />;
      case 'Order Management': return <OrdersManagement restaurantId={restaurantId} />;
      case 'Menu Management': return <MenuManagement />;
      case 'Table Management': return <TableManagement restaurantId={restaurantId} />;
      case 'Promo Management': return <PromotionApp restaurantId={restaurantId} />;
      case 'calendar': return <CalendarApp restaurantId={restaurantId} />;
      case 'Staff Management': return <StaffManagementApp restaurantId={restaurantId} />;
      case 'Access Management': return <EmployeeAccess restaurantId={restaurantId} />;
      case 'Inventory Management': return <InventoryApp restaurantId={restaurantId} />
      case 'Integrations': return <IntegrationsDashboard restaurantId={restaurantId} />;
      case 'Billing': return <BillingAndTaxDashboard restaurantId={restaurantId} />;
      case 'reviews': return <div style={{ padding: '40px', textAlign: 'center' }}><h2>⭐ Reviews</h2></div>;
      default:
        return (
          <div style={{ background: 'var(--bg-card)', borderRadius: '12px', padding: '40px', border: '1px dashed var(--border)', textAlign: 'center', marginTop: '20px' }}>
            <h2 style={{ color: 'var(--text-main)', marginBottom: '10px' }}>Module Placeholder</h2>
            <p style={{ color: 'var(--text-muted)' }}>Currently viewing the <strong>{activeView.toUpperCase()}</strong> module.</p>
          </div>
        );
    }
  };

  return (
    <div className="admin-layout">

      {/* --- MOBILE OVERLAY --- */}
      <div
        className={`admin-sidebar-overlay ${isSidebarOpen ? 'show' : ''}`}
        onClick={() => setIsSidebarOpen(false)}
      ></div>

      {/* --- SIDEBAR --- */}
      <aside className={`admin-sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="brand-wrapper">
            <div className="brand-icon">R</div>
            <span className="brand-title">Reztro</span>
          </div>
          <button className="close-sidebar-btn" onClick={() => setIsSidebarOpen(false)}>✕</button>
        </div>

        <div className="sidebar-divider"></div>

        <nav className="sidebar-nav">
          <button className={`nav-item ${activeView === 'overview' ? 'active' : ''}`} onClick={() => handleNavClick('overview')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
              </span>
              <span className="nav-text">Dashboard</span>
            </div>
          </button>

          <button className={`nav-item ${activeView === 'Order Management' ? 'active' : ''}`} onClick={() => handleNavClick('Order Management')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              </span>
              <span className="nav-text">Orders</span>
            </div>
          </button>

          <button className={`nav-item ${activeView === 'Menu Management' ? 'active' : ''}`} onClick={() => handleNavClick('Menu Management')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"></path><path d="M7 2v20"></path><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"></path></svg>
              </span>
              <span className="nav-text">Menu</span>
            </div>
          </button>

          <button className={`nav-item ${activeView === 'Table Management' ? 'active' : ''}`} onClick={() => handleNavClick('Table Management')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="6" rx="2"></rect><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"></path><path d="M9 22v-4"></path><path d="M15 22v-4"></path></svg>
              </span>
              <span className="nav-text">Tables & QR</span>
            </div>
          </button>

          <button className={`nav-item ${activeView === 'Promo Management' ? 'active' : ''}`} onClick={() => handleNavClick('Promo Management')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                </svg>
              </span>
              <span className="nav-text">Promotion</span>
            </div>
          </button>

          <button className={`nav-item ${activeView === 'calendar' ? 'active' : ''}`} onClick={() => handleNavClick('calendar')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              </span>
              <span className="nav-text">Calendar</span>
            </div>
          </button>

          {hasCapability('access.manage') && <button aria-label="Access Management" className={`nav-item ${activeView === 'Access Management' ? 'active' : ''}`} onClick={() => handleNavClick('Access Management')}>
            <div className="nav-left"><span className="nav-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span><span className="nav-text">Access Management</span></div>
          </button>}
          <button className={`nav-item ${activeView === 'Staff Management' ? 'active' : ''}`} onClick={() => handleNavClick('Staff Management')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                  <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                </svg>
              </span>
              <span className="nav-text">Staff Mng</span>
            </div>
          </button>

          <button className={`nav-item ${activeView === 'Inventory Management' ? 'active' : ''}`} onClick={() => handleNavClick('Inventory Management')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
              </span>
              <span className="nav-text">Inventory</span>
            </div>
          </button>

          <button className={`nav-item ${activeView === 'reviews' ? 'active' : ''}`} onClick={() => handleNavClick('reviews')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
              </span>
              <span className="nav-text">Reviews</span>
            </div>
          </button>

          <button className={`nav-item ${activeView === 'Integrations' ? 'active' : ''}`} onClick={() => handleNavClick('Integrations')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                </svg>
              </span>
              <span className="nav-text">Integrations</span>
            </div>
          </button>

          <button className={`nav-item ${activeView === 'Billing' ? 'active' : ''}`} onClick={() => handleNavClick('Billing')}>
            <div className="nav-left">
              <span className="nav-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 6 2 18 2 18 9" />
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                  <rect x="6" y="14" width="12" height="8" />
                </svg>
              </span>
              <span className="nav-text">Billing & Tax</span>
            </div>
          </button>
        </nav>
      </aside>

      {/* --- MAIN RIGHT SECTION --- */}
      <div className="admin-main">

        {/* HEADER */}
        <header className="admin-topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setIsSidebarOpen(true)}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
            </button>
            <h1 className="topbar-title">
              {activeView === 'overview' ? 'Dashboard' :
                activeView === 'Table Management' ? 'Table & QR Management' :
                  activeView === 'Integrations' ? 'Delivery Integrations' :
                    activeView === 'Billing' ? 'Billing & Tax Management' :
                      activeView.charAt(0).toUpperCase() + activeView.slice(1)}
            </h1>
          </div>

          <div className="topbar-right">
            <div className="topbar-search">
              <span className="search-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              </span>
              <input type="text" placeholder="Search..." />
            </div>

            <div className="topbar-actions hide-on-mobile">
              {/* 🔔 REPLACED the static bell button with the live NotificationBell component */}
              <NotificationBell restaurantId={restaurantId} onNavigate={handleNavClick} />
            </div>

            <div
              className="admin-profile"
              onClick={() => setIsProfileSidebarOpen(true)}
              title="Open profile"
              style={{ cursor: 'pointer' }}
            >
              {profileData?.profileImage ? (
                <img
                  src={profileData.profileImage}
                  alt="Profile"
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '2px solid #E5E7EB',
                    display: 'block',
                  }}
                />
              ) : (
                <div className="topbar-avatar-fallback">
                  {getInitial(profileData?.name || profileData?.restaurantName)}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* DYNAMIC VIEW CONTAINER */}
        <main className="admin-view-container">
          {renderCurrentView()}
        </main>

        {/* FOOTER */}
        <footer className="admin-footer">
          <div>© {new Date().getFullYear()} Reztro Inc. All rights reserved.</div>
          <div className="footer-center-links">
            <a href="#privacy">Privacy</a>
            <a href="#terms">Terms</a>
            <a href="#support">Support</a>
          </div>
        </footer>

      </div>

      {/* --- PROFILE DRAWER --- */}
      <ProfileSidebar
        isOpen={isProfileSidebarOpen}
        onClose={() => setIsProfileSidebarOpen(false)}
        profileData={profileData}
        restaurantId={restaurantId}
        onProfileUpdate={handleProfileUpdate}
      />
    </div>
  );
}
