import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { api } from '../../lib/axios';
import { toast } from 'react-hot-toast';

export function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  
  // Step 1: Workspace Details
  const [tenantName, setTenantName] = useState('');
  const [slug, setSlug] = useState('');
  const [tenantEmail, setTenantEmail] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');

  // Step 2: Owner User Details
  const [ownerFirstName, setOwnerFirstName] = useState('');
  const [ownerLastName, setOwnerLastName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');

  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleNext = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!tenantName || !slug || !tenantEmail) {
      toast.error('Please fill in all required fields');
      return;
    }
    
    if (!/^[a-z0-9-]+$/.test(slug)) {
      toast.error('Slug can only contain lowercase letters, numbers, and hyphens');
      return;
    }

    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerFirstName || !ownerLastName || !ownerEmail || !ownerPassword) {
      toast.error('Please fill in all owner fields');
      return;
    }

    setIsSubmitting(true);

    try {
      localStorage.setItem('dev_tenant_slug', slug.toLowerCase().trim());

      const response: any = await api.post('/auth/register', {
        tenantName,
        slug: slug.toLowerCase().trim(),
        tenantEmail,
        tenantPhone: tenantPhone || undefined,
        ownerFirstName,
        ownerLastName,
        ownerEmail,
        ownerPassword,
      });

      const { accessToken, refreshToken, user } = response.data || response;
      login(accessToken, refreshToken, user);
      toast.success('Workspace registered successfully!');
      navigate('/dashboard');
    } catch (error: any) {
      toast.error(error.message || 'Onboarding failed. Please review values.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="animate-slide-up" style={{ padding: '24px 32px 32px' }}>
      <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', marginBottom: '8px', textAlign: 'center' }}>
        Create Workspace
      </h2>
      <p style={{ color: 'var(--text-secondary)', fontSize: '13px', textAlign: 'center', marginBottom: '24px' }}>
        {step === 1 ? 'Step 1 of 2: Setup your business details' : 'Step 2 of 2: Setup your owner account'}
      </p>

      {step === 1 ? (
        <form style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Business Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Apex Visa Consultants"
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--border-radius-sm)',
                backgroundColor: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Subdomain Slug *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. apex"
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              style={{
                width: '100%',
                padding: '10px 14px',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--border-radius-sm)',
                backgroundColor: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
            <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
              Workspace URL: {slug || 'slug'}.visacrm.com
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Business Email *
            </label>
            <input
              type="email"
              required
              placeholder="info@yourcompany.com"
              value={tenantEmail}
              onChange={(e) => setTenantEmail(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--border-radius-sm)',
                backgroundColor: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Phone Number
            </label>
            <input
              type="text"
              placeholder="+92 300 1234567"
              value={tenantPhone}
              onChange={(e) => setTenantPhone(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--border-radius-sm)',
                backgroundColor: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
          </div>

          <button
            type="button"
            onClick={handleNext}
            style={{
              marginTop: '8px',
              padding: '12px',
              backgroundColor: 'var(--color-primary)',
              color: 'var(--text-light)',
              border: 'none',
              borderRadius: 'var(--border-radius-sm)',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            Continue
          </button>
        </form>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                First Name *
              </label>
              <input
                type="text"
                required
                placeholder="Waqas"
                value={ownerFirstName}
                onChange={(e) => setOwnerFirstName(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--border-radius-sm)',
                  backgroundColor: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Last Name *
              </label>
              <input
                type="text"
                required
                placeholder="Anjum"
                value={ownerLastName}
                onChange={(e) => setOwnerLastName(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--border-radius-sm)',
                  backgroundColor: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Owner Email *
            </label>
            <input
              type="email"
              required
              placeholder="owner@yourcompany.com"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--border-radius-sm)',
                backgroundColor: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Password *
            </label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={ownerPassword}
              onChange={(e) => setOwnerPassword(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--border-radius-sm)',
                backgroundColor: 'var(--bg-tertiary)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
            <button
              type="button"
              onClick={() => setStep(1)}
              style={{
                flex: 1,
                padding: '12px',
                backgroundColor: 'var(--bg-tertiary)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--border-radius-sm)',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Back
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                flex: 2,
                padding: '12px',
                backgroundColor: 'var(--color-primary)',
                color: 'var(--text-light)',
                border: 'none',
                borderRadius: 'var(--border-radius-sm)',
                fontWeight: 600,
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              {isSubmitting ? 'Setting up...' : 'Setup Workspace'}
            </button>
          </div>
        </form>
      )}

      <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary)' }}>
        Already have an account?{' '}
        <Link to="/login" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
          Sign In
        </Link>
      </div>
    </div>
  );
}
