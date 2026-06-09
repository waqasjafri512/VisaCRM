import React, { useEffect, useState } from 'react';
import { api } from '../../lib/axios';

export const TenantsAdminPage: React.FC = () => {
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api.get('/tenants');
        setTenants(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <div>Loading tenants...</div>;

  return (
    <div>
      <h2>Tenants</h2>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th>Name</th>
            <th>Slug</th>
            <th>Email</th>
            <th>Plan</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {tenants.map((t) => (
            <tr key={t._id}>
              <td>{t.name}</td>
              <td>{t.slug}</td>
              <td>{t.email}</td>
              <td>{t.subscriptionPlan}</td>
              <td>{t.subscriptionStatus}</td>
              <td>
                <select defaultValue={t.subscriptionPlan} onChange={async (e) => {
                  const newPlan = e.target.value;
                  try {
                    await api.patch(`/tenants/${t._id}/subscription`, { plan: newPlan, status: 'ACTIVE' });
                    setTenants((prev) => prev.map((p) => p._id === t._id ? { ...p, subscriptionPlan: newPlan, subscriptionStatus: 'ACTIVE' } : p));
                    alert('Updated plan');
                  } catch (err) {
                    alert('Failed to update plan');
                  }
                }}>
                  <option value="STARTER">STARTER</option>
                  <option value="PROFESSIONAL">PROFESSIONAL</option>
                  <option value="ENTERPRISE">ENTERPRISE</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default TenantsAdminPage;
