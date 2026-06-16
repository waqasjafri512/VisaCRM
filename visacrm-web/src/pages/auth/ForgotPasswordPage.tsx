import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/axios';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setSubmitted(true);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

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
          Reset Password
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
          {submitted
            ? 'Check your inbox for a reset link.'
            : 'Enter the email address associated with your account.'}
        </p>
      </div>

      {submitted ? (
        <div style={{
          background: 'var(--color-success-bg)',
          border: '1px solid var(--color-success)',
          borderRadius: 'var(--border-radius-sm)',
          padding: '20px 24px',
          textAlign: 'center',
        }}>
          <span style={{ fontSize: 32, display: 'block', marginBottom: 8 }}>✉️</span>
          <p style={{ fontWeight: 600, margin: 0 }}>Email Sent!</p>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 6 }}>
            If <strong>{email}</strong> exists in our system, a password reset link has been sent. Please check your inbox and spam folder.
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
            Back to Login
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
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoFocus
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--border-radius-sm)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                outline: 'none',
                fontSize: 14,
                transition: 'border-color var(--transition-fast)',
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
              transition: 'opacity var(--transition-fast)',
            }}
          >
            {loading ? 'Sending…' : 'Send Reset Link'}
          </button>

          <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
            Remember your password?{' '}
            <Link to="/login" style={{ fontWeight: 600, color: 'var(--color-primary)' }}>Sign In</Link>
          </p>
        </form>
      )}
    </div>
  );
}
