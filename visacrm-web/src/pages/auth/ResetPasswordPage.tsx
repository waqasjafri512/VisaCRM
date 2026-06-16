import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/axios';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Invalid or missing reset token. Please request a new password reset link.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      setSuccess(true);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="animate-slide-up" style={{ width: '100%', maxWidth: 420, textAlign: 'center' }}>
        <span style={{ fontSize: 48, display: 'block', marginBottom: 16 }}>🔗</span>
        <h2 style={{ fontFamily: 'var(--font-display)', marginBottom: 8 }}>Invalid Reset Link</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 20 }}>
          The password reset link is invalid or has expired. Please request a new one.
        </p>
        <Link to="/forgot-password" style={{
          display: 'inline-block',
          padding: '10px 24px',
          background: 'var(--color-primary)',
          color: '#fff',
          borderRadius: 'var(--border-radius-sm)',
          fontWeight: 600,
          fontSize: 14,
        }}>
          Request New Link
        </Link>
      </div>
    );
  }

  return (
    <div className="animate-slide-up" style={{ width: '100%', maxWidth: 420 }}>
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <h1 style={{
          fontFamily: 'var(--font-display)',
          fontSize: 28,
          fontWeight: 700,
          background: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          marginBottom: 8,
        }}>
          Set New Password
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
          {success ? 'Your password has been updated.' : 'Choose a strong, unique password for your account.'}
        </p>
      </div>

      {success ? (
        <div style={{
          background: 'var(--color-success-bg)',
          border: '1px solid var(--color-success)',
          borderRadius: 'var(--border-radius-sm)',
          padding: '20px 24px',
          textAlign: 'center',
        }}>
          <span style={{ fontSize: 32, display: 'block', marginBottom: 8 }}>✅</span>
          <p style={{ fontWeight: 600, margin: 0 }}>Password Reset Successfully!</p>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 6 }}>
            You can now log in with your new password.
          </p>
          <Link to="/login" style={{
            display: 'inline-block',
            marginTop: 16,
            padding: '10px 24px',
            background: 'var(--color-primary)',
            color: '#fff',
            borderRadius: 'var(--border-radius-sm)',
            fontWeight: 600,
            fontSize: 14,
          }}>
            Go to Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {error && (
            <div style={{
              background: 'var(--color-error-bg)',
              color: 'var(--color-error)',
              padding: '10px 14px',
              borderRadius: 'var(--border-radius-sm)',
              fontSize: 13,
              fontWeight: 500,
            }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>New Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoFocus
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--border-radius-sm)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                outline: 'none',
                fontSize: 14,
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--border-radius-sm)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                outline: 'none',
                fontSize: 14,
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: '12px 0',
              borderRadius: 'var(--border-radius-sm)',
              border: 'none',
              background: loading
                ? 'var(--border-color)'
                : 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 100%)',
              color: '#fff',
              fontWeight: 600,
              fontSize: 15,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Resetting…' : 'Reset Password'}
          </button>

          <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
            <Link to="/login" style={{ fontWeight: 600, color: 'var(--color-primary)' }}>Back to Login</Link>
          </p>
        </form>
      )}
    </div>
  );
}
