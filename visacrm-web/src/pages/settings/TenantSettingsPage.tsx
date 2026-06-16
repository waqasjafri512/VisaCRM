import React, { useEffect, useState } from 'react';
import { api } from '../../lib/axios';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { SystemRole } from '@visacrm/shared';
import './TenantSettingsPage.css';

type TabKey = 'general' | 'team' | 'subscription';

interface StaffUser {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export const TenantSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('general');

  // ---- General ----
  const [loading, setLoading] = useState(true);
  const [tenant, setTenant] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  // ---- Team ----
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteForm, setInviteForm] = useState({ firstName: '', lastName: '', email: '', password: '', role: SystemRole.CONSULTANT });
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState('');

  // ---- Subscription ----
  const [processingSub, setProcessingSub] = useState(false);

  useEffect(() => {
    loadTenant();
    loadStaff();
  }, []);

  const loadTenant = async () => {
    try {
      const data = await api.get('/tenants/me');
      setTenant(data);
      setForm({ name: data.name, email: data.email, phone: data.phone, domain: data.domain });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api.patch('/tenants/me', form);
      setTenant(updated);
      alert('Settings saved successfully.');
    } catch (err: any) {
      alert(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const loadStaff = async () => {
    setStaffLoading(true);
    try {
      const res: any = await api.get('/users');
      setStaffList(res.data || res || []);
    } catch (err) {
      console.error(err);
    } finally {
      setStaffLoading(false);
    }
  };

  const inviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');
    if (!inviteForm.firstName || !inviteForm.email || !inviteForm.password) {
      setInviteError('First name, email, and password are required.');
      return;
    }
    setInviteLoading(true);
    try {
      await api.post('/users', inviteForm);
      setShowInvite(false);
      setInviteForm({ firstName: '', lastName: '', email: '', password: '', role: SystemRole.CONSULTANT });
      loadStaff();
    } catch (err: any) {
      setInviteError(err?.response?.data?.message || err?.message || 'Failed to invite user.');
    } finally {
      setInviteLoading(false);
    }
  };

  const toggleUserActive = async (userId: string, currentActive: boolean) => {
    try {
      await api.patch(`/users/${userId}`, { isActive: !currentActive });
      loadStaff();
    } catch (err: any) {
      alert(err?.message || 'Failed to update user status.');
    }
  };

  const purchasePlan = async (plan: string) => {
    try {
      setProcessingSub(true);
      const resp = await api.post('/payments/initiate-subscription', { plan });
      if (resp && resp.url) {
        window.open(resp.url, '_blank');
      } else {
        alert('Unable to start subscription checkout');
      }
    } catch (err: any) {
      alert(err?.message || 'Subscription initiation failed');
    } finally {
      setProcessingSub(false);
    }
  };

  if (loading) {
    return (
      <div className="settings-loading">
        <div className="spinner" />
        <p>Loading settings...</p>
      </div>
    );
  }

  const TABS: { key: TabKey; label: string; icon: string }[] = [
    { key: 'general', label: 'General', icon: '⚙️' },
    { key: 'team', label: 'Team Management', icon: '👥' },
    { key: 'subscription', label: 'Subscription & Usage', icon: '💳' },
  ];

  const roleBadgeColor: Record<string, string> = {
    OWNER: 'var(--color-accent)',
    CONSULTANT: 'var(--color-primary)',
    DOC_OFFICER: 'var(--color-info)',
    SUPPORT: 'var(--color-warning)',
    CUSTOMER: 'var(--color-success)',
    SUPER_ADMIN: 'var(--color-error)',
  };

  return (
    <div className="settings-wrapper animate-slide-up">
      <header className="settings-header">
        <h1 className="settings-title">Organization Settings</h1>
        <p className="settings-subtitle">Manage your consultancy profile, team, and subscription.</p>
      </header>

      {/* Tab Navigation */}
      <nav className="settings-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className={`settings-tab ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            <span className="tab-icon">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
          </button>
        ))}
      </nav>

      {/* ==== General Tab ==== */}
      {activeTab === 'general' && (
        <section className="settings-section glassmorphism">
          <h3 className="section-heading">Company Information</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Company Name</label>
              <input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Contact Email</label>
              <input value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Phone Number</label>
              <input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Custom Domain</label>
              <input value={form.domain || ''} onChange={(e) => setForm({ ...form, domain: e.target.value })} placeholder="e.g. app.yourcompany.com" />
            </div>
          </div>
          <div className="form-actions">
            <button className="btn-primary" onClick={save} disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </section>
      )}

      {/* ==== Team Tab ==== */}
      {activeTab === 'team' && (
        <section className="settings-section glassmorphism">
          <div className="section-header-row">
            <div>
              <h3 className="section-heading">Staff Members</h3>
              <p className="section-desc">
                {tenant ? `${staffList.length} of ${tenant.maxStaff} seats used` : ''}
              </p>
            </div>
            <button className="btn-primary" onClick={() => setShowInvite(!showInvite)}>
              {showInvite ? 'Cancel' : '+ Invite Staff'}
            </button>
          </div>

          {/* Invite Form */}
          {showInvite && (
            <form className="invite-form" onSubmit={inviteStaff}>
              {inviteError && <div className="form-error">{inviteError}</div>}
              <div className="invite-form-grid">
                <div className="form-group">
                  <label>First Name *</label>
                  <input value={inviteForm.firstName} onChange={(e) => setInviteForm({ ...inviteForm, firstName: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Last Name</label>
                  <input value={inviteForm.lastName} onChange={(e) => setInviteForm({ ...inviteForm, lastName: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input type="email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Password *</label>
                  <input type="password" value={inviteForm.password} onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Role</label>
                  <select
                    value={inviteForm.role}
                    onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as SystemRole })}
                  >
                    <option value={SystemRole.CONSULTANT}>Consultant</option>
                    <option value={SystemRole.DOC_OFFICER}>Document Officer</option>
                    <option value={SystemRole.SUPPORT}>Support</option>
                  </select>
                </div>
              </div>
              <button className="btn-primary" type="submit" disabled={inviteLoading}>
                {inviteLoading ? 'Inviting…' : 'Send Invitation'}
              </button>
            </form>
          )}

          {/* Staff Table */}
          {staffLoading ? (
            <div className="settings-loading" style={{ minHeight: 120 }}>
              <div className="spinner" />
            </div>
          ) : (
            <div className="staff-table-wrapper">
              <table className="staff-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Joined</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {staffList.map((s) => (
                    <tr key={s._id}>
                      <td style={{ fontWeight: 600 }}>{s.firstName} {s.lastName}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{s.email}</td>
                      <td>
                        <span
                          className="role-badge"
                          style={{
                            backgroundColor: (roleBadgeColor[s.role] || 'var(--text-tertiary)') + '18',
                            color: roleBadgeColor[s.role] || 'var(--text-tertiary)',
                            border: `1px solid ${(roleBadgeColor[s.role] || 'var(--text-tertiary)') + '33'}`,
                          }}
                        >
                          {s.role}
                        </span>
                      </td>
                      <td>
                        <span className={`status-dot ${s.isActive ? 'active' : 'inactive'}`} />
                        {s.isActive ? 'Active' : 'Inactive'}
                      </td>
                      <td style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>
                        {new Date(s.createdAt).toLocaleDateString()}
                      </td>
                      <td>
                        {s.role !== SystemRole.OWNER && (
                          <button
                            className={`toggle-btn-action ${s.isActive ? 'deactivate' : 'activate'}`}
                            onClick={() => toggleUserActive(s._id, s.isActive)}
                          >
                            {s.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {staffList.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--text-tertiary)' }}>
                        No staff members found. Click "Invite Staff" to add your team.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ==== Subscription Tab ==== */}
      {activeTab === 'subscription' && tenant && (
        <section className="settings-section glassmorphism">
          <h3 className="section-heading">Current Plan</h3>
          <div className="plan-header">
            <div className="plan-badge">{tenant.subscriptionPlan || 'STARTER'}</div>
            <span className={`plan-status ${(tenant.subscriptionStatus || '').toLowerCase()}`}>
              {tenant.subscriptionStatus || 'TRIAL'}
            </span>
          </div>

          {/* Usage Meters */}
          <h4 className="usage-heading">Usage & Quotas</h4>
          <div className="usage-grid">
            <UsageMeter
              label="Staff Seats"
              used={staffList.length}
              max={tenant.maxStaff || 2}
              icon="👥"
            />
            <UsageMeter
              label="Lead Capacity"
              used={tenant._leadCount || 0}
              max={tenant.maxLeads || 50}
              icon="📋"
            />
            <UsageMeter
              label="Storage (GB)"
              used={parseFloat(((tenant.storageUsedBytes || 0) / (1024 ** 3)).toFixed(1))}
              max={tenant.maxStorageGB || 5}
              icon="💾"
            />
          </div>

          {/* Upgrade Section */}
          <h4 className="usage-heading" style={{ marginTop: 28 }}>Upgrade Plan</h4>
          <div className="plans-grid">
            {['STARTER', 'PROFESSIONAL', 'ENTERPRISE'].map((plan) => {
              const isCurrentPlan = tenant.subscriptionPlan === plan;
              return (
                <div key={plan} className={`plan-card ${isCurrentPlan ? 'current' : ''}`}>
                  <h4>{plan}</h4>
                  <button
                    className="btn-primary"
                    disabled={processingSub || isCurrentPlan}
                    onClick={() => purchasePlan(plan)}
                    style={isCurrentPlan ? { opacity: 0.5, cursor: 'default' } : {}}
                  >
                    {isCurrentPlan ? 'Current Plan' : 'Upgrade'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

// ---- Usage Meter Sub-Component ----
function UsageMeter({ label, used, max, icon }: { label: string; used: number; max: number; icon: string }) {
  const pct = max > 0 ? Math.min((used / max) * 100, 100) : 0;
  const isHigh = pct > 80;
  return (
    <div className="usage-meter">
      <div className="usage-meter-header">
        <span className="usage-meter-icon">{icon}</span>
        <span className="usage-meter-label">{label}</span>
        <span className="usage-meter-value" style={{ color: isHigh ? 'var(--color-error)' : 'var(--text-primary)' }}>
          {used} / {max}
        </span>
      </div>
      <div className="usage-bar-track">
        <div
          className="usage-bar-fill"
          style={{
            width: `${pct}%`,
            backgroundColor: isHigh ? 'var(--color-error)' : 'var(--color-primary)',
          }}
        />
      </div>
    </div>
  );
}

export default TenantSettingsPage;
