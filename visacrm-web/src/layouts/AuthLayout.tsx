import { Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '../features/auth/hooks/useAuth';
import './AuthLayout.css';

export function AuthLayout() {
  const { user, isLoading } = useAuth();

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

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="auth-container">
      <div className="auth-background-glow" />
      <div className="auth-background-glow-left" />
      
      <div className="auth-card glassmorphism">
        <div style={{ 
          textAlign: 'center', 
          paddingTop: '32px', 
          paddingBottom: '8px',
          borderBottom: '1px solid var(--border-color)',
        }}>
          <h1 style={{ 
            fontFamily: 'var(--font-display)', 
            fontSize: '28px', 
            background: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}>
            VisaCRM
          </h1>
          <p style={{ 
            fontSize: '11px', 
            color: 'var(--text-tertiary)', 
            letterSpacing: '0.15em', 
            textTransform: 'uppercase', 
            marginTop: '4px' 
          }}>
            SaaS Platform
          </p>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
