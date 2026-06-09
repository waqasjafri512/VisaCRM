import React, { useEffect, useState } from 'react';
import { api } from '../../lib/axios';
import { useAuth } from '../../features/auth/hooks/useAuth';

export const TenantSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [tenant, setTenant] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [processingSub, setProcessingSub] = useState(false);

  useEffect(() => {
    const load = async () => {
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
    load();
  }, []);

  const save = async () => {
    try {
      const updated = await api.patch('/tenants/me', form);
      setTenant(updated);
      alert('Saved');
    } catch (err: any) {
      alert(err.message || 'Save failed');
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

  if (loading) return <div>Loading tenant...</div>;

  return (
    <div>
      <h2>Organization Settings</h2>
      <div style={{ maxWidth: 720 }}>
        <label>Name</label>
        <input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />

        <label>Email</label>
        <input value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />

        <label>Phone</label>
        <input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />

        <label>Domain</label>
        <input value={form.domain || ''} onChange={(e) => setForm({ ...form, domain: e.target.value })} />

        <div style={{ marginTop: 12 }}>
          <button onClick={save}>Save</button>
        </div>

        <hr />
        <h3>Subscription</h3>
        <p>Plan: {tenant.subscriptionPlan || 'FREE'}</p>
        <p>Status: {tenant.subscriptionStatus || 'NONE'}</p>

        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button disabled={processingSub} onClick={() => purchasePlan('STARTER')}>Buy Starter</button>
          <button disabled={processingSub} onClick={() => purchasePlan('PROFESSIONAL')}>Buy Professional</button>
          <button disabled={processingSub} onClick={() => purchasePlan('ENTERPRISE')}>Buy Enterprise</button>
        </div>
      </div>
    </div>
  );
};

export default TenantSettingsPage;
