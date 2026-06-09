import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import '../leads/LeadsPage.css';

interface RevenueData {
  totalRevenue: number;
  breakdownByMethod: Record<string, number>;
  monthlyRevenue: Array<{ month: string; amount: number }>;
  recentPayments: Array<{
    id: string;
    amount: number;
    currency: string;
    method: string;
    gatewayTransactionId?: string;
    referenceNumber?: string;
    paidAt: string;
  }>;
}

export function RevenuePage() {
  const { data, isLoading, isError } = useQuery<RevenueData>({
    queryKey: ['revenueReport'],
    queryFn: async () => {
      const response = await api.get('/payments/revenue');
      return response.data;
    },
  });

  const chartData = data?.monthlyRevenue || [];

  const paymentMethodsPie = data
    ? Object.entries(data.breakdownByMethod).map(([name, value]) => ({ name, value }))
    : [];

  return (
    <div className="leads-page animate-slide-up">
      <div className="page-header">
        <div>
          <h1>Financial Revenue Report</h1>
          <p>Gain insights on company cash flows, gateway distributions, and monthly earnings.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="empty-state">Loading financial analytics...</div>
      ) : isError || !data ? (
        <div className="empty-state">Unable to load revenue report. Please verify permissions.</div>
      ) : (
        <>
          {/* KPI Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginTop: '20px' }}>
            <div className="pipeline-card" style={{ padding: '24px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Total Collections</span>
              <h3 style={{ fontSize: '32px', margin: '8px 0', fontWeight: 700, color: 'var(--color-primary)' }}>
                {data.totalRevenue.toLocaleString()} PKR
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--color-success)' }}>+12% month-over-month</p>
            </div>

            <div className="pipeline-card" style={{ padding: '24px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Transactions Captured</span>
              <h3 style={{ fontSize: '32px', margin: '8px 0', fontWeight: 700 }}>
                {data.recentPayments.length}
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Settled payments total</p>
            </div>

            <div className="pipeline-card" style={{ padding: '24px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Stripe Collections</span>
              <h3 style={{ fontSize: '32px', margin: '8px 0', fontWeight: 700, color: '#00D4B2' }}>
                {(data.breakdownByMethod['STRIPE'] || 0).toLocaleString()} PKR
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Credit card share</p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px', marginTop: '24px' }} className="revenue-grid-container">
            {/* Monthly Chart */}
            <div className="table-card" style={{ padding: '20px' }}>
              <h3 style={{ marginBottom: '16px' }}>Monthly Collections Chart</h3>
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(val) => `${(val / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(value) => [`${value.toLocaleString()} PKR`, 'Revenue']} />
                    <Bar dataKey="amount" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Methods Breakdown */}
            <div className="table-card" style={{ padding: '20px' }}>
              <h3 style={{ marginBottom: '16px' }}>Share by Method</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {paymentMethodsPie.length ? (
                  paymentMethodsPie.map((item) => {
                    const pct = Math.round((item.value / data.totalRevenue) * 100);
                    return (
                      <div key={item.name} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                          <span>{item.name}</span>
                          <strong>{item.value.toLocaleString()} PKR ({pct}%)</strong>
                        </div>
                        <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              backgroundColor:
                                item.name === 'STRIPE'
                                  ? '#00D4B2'
                                  : item.name === 'CASH'
                                  ? '#10B981'
                                  : '#3B82F6',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p>No distribution metrics available.</p>
                )}
              </div>
            </div>
          </div>

          {/* Recent Payments Table */}
          <div className="table-card" style={{ marginTop: '24px' }}>
            <div className="table-card-header">
              <div>
                <h2>Recent transactions</h2>
                <p>Latest cleared client invoices payments.</p>
              </div>
            </div>

            <div className="lead-table-wrapper">
              <table className="lead-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Payment ID</th>
                    <th>Method</th>
                    <th>Ref / Txn ID</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentPayments.map((payment) => (
                    <tr key={payment.id}>
                      <td>{new Date(payment.paidAt).toLocaleDateString()} {new Date(payment.paidAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                      <td>
                        <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{payment.id}</span>
                      </td>
                      <td>
                        <strong>{payment.method}</strong>
                      </td>
                      <td>
                        <span style={{ fontSize: '11px' }}>{payment.gatewayTransactionId || payment.referenceNumber || 'N/A'}</span>
                      </td>
                      <td>
                        <strong style={{ color: 'var(--color-success)' }}>+{payment.amount.toLocaleString()} {payment.currency}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
