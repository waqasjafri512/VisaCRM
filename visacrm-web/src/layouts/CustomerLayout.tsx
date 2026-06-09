import { Outlet, NavLink, Navigate } from 'react-router-dom';
import { useUiStore } from '../app/store';
import { useAuth } from '../features/auth/hooks/useAuth';
import './CustomerLayout.css';

export function CustomerLayout() {
  const { user, isLoading, logout } = useAuth();
  const { 
    sidebarOpen, 
    toggleSidebar, 
    theme, 
    toggleTheme 
  } = useUiStore();

  if (isLoading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-primary)' }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: '3px solid var(--border-color)',
          borderTopColor: 'var(--color-primary)',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
        }} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Redirect staff to staff portal if they land here, and customers to portal if they land in staff portal
  if (user.role !== 'CUSTOMER') {
    return <Navigate to="/dashboard" replace />;
  }

  const handleLogout = async () => {
    await logout();
  };

  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'C';

  return (
    <div className="customer-container">
      {/* Sidebar Navigation */}
      <aside className={`customer-sidebar ${sidebarOpen ? '' : 'collapsed'}`}>
        <div className="customer-sidebar-header">
          <span className="customer-sidebar-logo">VisaCRM Client</span>
          <span className="customer-sidebar-logo-collapsed">C</span>
        </div>
        
        <nav className="customer-sidebar-nav">
          <NavLink 
            to="/portal/dashboard" 
            className={({ isActive }) => `customer-nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="customer-nav-icon">✈️</span>
            <span className="customer-nav-text">My Visa</span>
          </NavLink>
          
          <NavLink 
            to="/portal/documents" 
            className={({ isActive }) => `customer-nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="customer-nav-icon">📁</span>
            <span className="customer-nav-text">Documents</span>
          </NavLink>

          <NavLink 
            to="/portal/bookings" 
            className={({ isActive }) => `customer-nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="customer-nav-icon">📅</span>
            <span className="customer-nav-text">Bookings</span>
          </NavLink>

          
          <NavLink 
            to="/portal/invoices" 
            className={({ isActive }) => `customer-nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="customer-nav-icon">🧾</span>
            <span className="customer-nav-text">Invoices</span>
          </NavLink>
          
          <NavLink 
            to="/portal/chat" 
            className={({ isActive }) => `customer-nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="customer-nav-icon">💬</span>
            <span className="customer-nav-text">Chat Support</span>
          </NavLink>
        </nav>

        <div style={{ padding: '16px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button 
            onClick={handleLogout} 
            className="customer-nav-item" 
            style={{ 
              background: 'none', 
              border: 'none', 
              width: '100%', 
              textAlign: 'left',
              color: 'var(--color-error)',
              padding: '10px 14px',
              cursor: 'pointer'
            }}
          >
            <span className="customer-nav-icon">🚪</span>
            <span className="customer-nav-text">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Space */}
      <div className="customer-main-content">
        <header className="customer-header">
          <div className="customer-header-left">
            <button className="toggle-btn" onClick={toggleSidebar} aria-label="Toggle Sidebar">
              {sidebarOpen ? '◀' : '▶'}
            </button>
          </div>

          <div className="customer-header-right">
            {/* Theme Toggle Button */}
            <button 
              className="header-action-btn" 
              onClick={toggleTheme} 
              aria-label="Toggle Color Theme"
              style={{ fontSize: '18px' }}
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>

            {/* Profile Avatar */}
            <div className="user-profile">
              <div className="avatar">{initials}</div>
              <div className="user-info">
                <span className="user-name">{user.firstName} {user.lastName}</span>
                <span className="user-role">Client</span>
              </div>
            </div>
          </div>
        </header>

        {/* Customer Main Workspace */}
        <main className="customer-content-body">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
