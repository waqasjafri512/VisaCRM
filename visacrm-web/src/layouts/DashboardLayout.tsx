import { Outlet, NavLink, Navigate } from 'react-router-dom';
import { useUiStore } from '../app/store';
import { useAuth } from '../features/auth/hooks/useAuth';
import './DashboardLayout.css';

export function DashboardLayout() {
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

  if (user.role === 'CUSTOMER') {
    return <Navigate to="/portal/dashboard" replace />;
  }


  const handleLogout = async () => {
    await logout();
  };

  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || 'U';

  return (
    <div className="dashboard-container">
      {/* Sidebar Navigation */}
      <aside className={`sidebar ${sidebarOpen ? '' : 'collapsed'}`}>
        <div className="sidebar-header">
          <span className="sidebar-logo">VisaCRM</span>
          <span className="sidebar-logo-collapsed">V</span>
        </div>
        
        <nav className="sidebar-nav">
          <NavLink 
            to="/dashboard" 
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">📊</span>
            <span className="nav-text">Dashboard</span>
          </NavLink>
          
          <NavLink 
            to="/leads" 
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">👥</span>
            <span className="nav-text">Leads List</span>
          </NavLink>
          
          <NavLink 
            to="/pipeline" 
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">📋</span>
            <span className="nav-text">Pipeline Board</span>
          </NavLink>
          <NavLink 
            to="/applications" 
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">🗂️</span>
            <span className="nav-text">Applications</span>
          </NavLink>
          <NavLink 
            to="/invoices" 
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">🧾</span>
            <span className="nav-text">Invoices</span>
          </NavLink>
          <NavLink 
            to="/revenue" 
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">💰</span>
            <span className="nav-text">Revenue</span>
          </NavLink>
        </nav>

        <div style={{ padding: '16px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button 
            onClick={handleLogout} 
            className="nav-item" 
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
            <span className="nav-icon">🚪</span>
            <span className="nav-text">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Dashboard Space */}
      <div className="main-content">
        <header className="header">
          <div className="header-left">
            <button className="toggle-btn" onClick={toggleSidebar} aria-label="Toggle Sidebar">
              {sidebarOpen ? '◀' : '▶'}
            </button>
          </div>

          <div className="header-right">
            {/* Theme Toggle Button */}
            <button 
              className="header-action-btn" 
              onClick={toggleTheme} 
              aria-label="Toggle Color Theme"
              style={{ fontSize: '18px' }}
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>

            {/* Notification Bell */}
            <button className="header-action-btn" aria-label="View Notifications" style={{ fontSize: '18px' }}>
              🔔
              <span className="badge-dot" />
            </button>

            {/* Profile Avatar */}
            <div className="user-profile">
              <div className="avatar">{initials}</div>
              <div className="user-info">
                <span className="user-name">{user.firstName} {user.lastName}</span>
                <span className="user-role" style={{ textTransform: 'capitalize' }}>{user.role.toLowerCase()}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Main Workspace */}
        <main className="content-body">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
