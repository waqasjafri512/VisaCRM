import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { PIPELINE_STAGES, LeadStage } from '@visacrm/shared';
import '../leads/LeadsPage.css';

interface DashboardAnalytics {
  totalLeads: number;
  activeApplications: number;
  monthRevenue: number;
  outstandingAmount: number;
  pipeline: Array<{ stage: string; count: number }>;
}

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#14B8A6'];

export function AnalyticsPage() {
  // Fetch high-level stats
  const { data: dashboard, isLoading: dashLoading } = useQuery<DashboardAnalytics>({
    queryKey: ['analyticsDashboard'],
    queryFn: async () => {
      const resp = await api.get('/analytics/dashboard');
      return resp.data || resp;
    }
  });

  // Fetch consultants list
  const { data: consultants, isLoading: consultantsLoading } = useQuery<any[]>({
    queryKey: ['consultants'],
    queryFn: async () => {
      const resp = await api.get('/leads/consultants');
      return resp.data || resp;
    }
  });

  // Fetch all leads (for consultant details and destination countries)
  const { data: leadsData, isLoading: leadsLoading } = useQuery<{ data: any[] }>({
    queryKey: ['allLeadsAnalytics'],
    queryFn: async () => {
      // Fetch a larger page size of leads to calculate stats
      const resp = await api.get('/leads', { params: { limit: 200 } });
      return resp.data || resp;
    }
  });

  // Fetch applications (for country stats and conversion)
  const { data: appsData, isLoading: appsLoading } = useQuery<{ data: any[] }>({
    queryKey: ['allAppsAnalytics'],
    queryFn: async () => {
      const resp = await api.get('/applications', { params: { limit: 200 } });
      return resp.data || resp;
    }
  });

  const leads = leadsData?.data || [];
  const applications = appsData?.data || [];

  // 1. Pipeline chart data
  const pipelineChartData = useMemo(() => {
    if (!dashboard?.pipeline) return [];
    return dashboard.pipeline.map(item => {
      const stageMeta = PIPELINE_STAGES[item.stage as LeadStage];
      return {
        name: stageMeta?.label || item.stage,
        count: item.count,
        color: stageMeta?.color || '#3B82F6',
      };
    });
  }, [dashboard]);

  // 2. Country popularity statistics
  const countryChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    
    // Add countries from applications
    applications.forEach((app: any) => {
      const country = app.destinationCountry || 'N/A';
      counts[country] = (counts[country] || 0) + 1;
    });

    // Add countries from leads (if not already converted to application)
    leads.forEach((lead: any) => {
      if (lead.stage !== 'CONVERTED') {
        const country = lead.destinationCountry || 'N/A';
        counts[country] = (counts[country] || 0) + 1;
      }
    });

    const countryLabels: Record<string, string> = {
      CA: 'Canada',
      AU: 'Australia',
      GB: 'United Kingdom',
      US: 'United States',
      DE: 'Germany',
      FR: 'France',
      IT: 'Italy',
      ES: 'Spain',
      'N/A': 'Others / N/A'
    };

    return Object.entries(counts)
      .map(([code, value]) => ({
        name: countryLabels[code] || code,
        value,
      }))
      .sort((a, b) => b.value - a.value);
  }, [leads, applications]);

  // 3. Consultant productivity stats
  const consultantPerformance = useMemo(() => {
    if (!consultants) return [];

    return consultants.map((c: any) => {
      const assignedLeads = leads.filter((l: any) => l.consultantId === c._id);
      const activeApps = applications.filter((a: any) => a.consultantId === c._id);
      const convertedLeadsCount = assignedLeads.filter((l: any) => l.stage === 'CONVERTED').length;
      
      const totalCount = assignedLeads.length;
      const conversionRate = totalCount > 0 ? Math.round((convertedLeadsCount / totalCount) * 100) : 0;

      return {
        id: c._id,
        name: `${c.firstName} ${c.lastName}`,
        leadsCount: totalCount,
        applicationsCount: activeApps.length,
        conversionRate,
      };
    });
  }, [consultants, leads, applications]);

  const isLoading = dashLoading || consultantsLoading || leadsLoading || appsLoading;

  return (
    <div className="leads-page animate-slide-up">
      <div className="page-header">
        <div>
          <h1>Analytics & Insights</h1>
          <p>Real-time platform metrics, sales funnel, and team performance dashboard.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="empty-state">Loading analytical metrics...</div>
      ) : (
        <>
          {/* KPI Widget Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px', marginTop: '20px' }}>
            <div className="pipeline-card" style={{ padding: '20px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Active Pipeline Leads</span>
              <h3 style={{ fontSize: '30px', margin: '8px 0', fontWeight: 700, color: 'var(--color-primary)' }}>
                {dashboard?.totalLeads ?? 0}
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Total registered leads</p>
            </div>

            <div className="pipeline-card" style={{ padding: '20px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Visa Applications</span>
              <h3 style={{ fontSize: '30px', margin: '8px 0', fontWeight: 700, color: 'var(--color-success)' }}>
                {dashboard?.activeApplications ?? 0}
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Active visa processes</p>
            </div>

            <div className="pipeline-card" style={{ padding: '20px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Revenue (This Month)</span>
              <h3 style={{ fontSize: '30px', margin: '8px 0', fontWeight: 700, color: 'var(--color-warning)' }}>
                {(dashboard?.monthRevenue ?? 0).toLocaleString()} PKR
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--color-success)' }}>Cleared invoice collections</p>
            </div>

            <div className="pipeline-card" style={{ padding: '20px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase' }}>Outstanding Receivables</span>
              <h3 style={{ fontSize: '30px', margin: '8px 0', fontWeight: 700, color: 'var(--color-error)' }}>
                {(dashboard?.outstandingAmount ?? 0).toLocaleString()} PKR
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Unpaid invoices total</p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '20px', marginTop: '24px' }}>
            {/* Pipeline Stage Distribution */}
            <div className="table-card" style={{ padding: '20px' }}>
              <h3 style={{ marginBottom: '16px', fontFamily: 'var(--font-display)', fontSize: '16px' }}>Lead Funnel Stage Distribution</h3>
              <div style={{ width: '100%', height: 300 }}>
                {pipelineChartData.length ? (
                  <ResponsiveContainer>
                    <BarChart data={pipelineChartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                      <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} />
                      <Tooltip
                        contentStyle={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', borderRadius: '6px' }}
                        labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
                        itemStyle={{ color: 'var(--color-primary)' }}
                      />
                      <Bar dataKey="count" fill="var(--color-primary)" radius={[4, 4, 0, 0]}>
                        {pipelineChartData.map((entry: any, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)' }}>
                    No pipeline data available.
                  </div>
                )}
              </div>
            </div>

            {/* Visa Category / Country Popularity */}
            <div className="table-card" style={{ padding: '20px' }}>
              <h3 style={{ marginBottom: '16px', fontFamily: 'var(--font-display)', fontSize: '16px' }}>Popular Destination Countries</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '16px', height: 300, alignItems: 'center' }}>
                {countryChartData.length ? (
                  <>
                    <div style={{ width: '100%', height: '100%' }}>
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie
                            data={countryChartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {countryChartData.map((_entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)', borderRadius: '6px' }}
                            itemStyle={{ color: 'var(--text-primary)' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', maxHeight: '260px' }}>
                      {countryChartData.map((item, index) => (
                        <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                          <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: COLORS[index % COLORS.length], display: 'inline-block' }} />
                          <span style={{ color: 'var(--text-secondary)', flex: 1 }}>{item.name}</span>
                          <strong style={{ color: 'var(--text-primary)' }}>{item.value}</strong>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div style={{ gridColumn: 'span 2', display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)' }}>
                    No destination country details.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Consultant Performance Table */}
          <div className="table-card" style={{ marginTop: '24px' }}>
            <div className="table-card-header">
              <div>
                <h2>Consultant Performance & Conversions</h2>
                <p>Track leads assigned, conversions, and productivity stats for each consultant.</p>
              </div>
            </div>

            <div className="lead-table-wrapper">
              <table className="lead-table">
                <thead>
                  <tr>
                    <th>Consultant Name</th>
                    <th>Assigned Leads</th>
                    <th>Active Visa Applications</th>
                    <th>Lead Conversion Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {consultantPerformance.map((c) => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600 }}>{c.name}</td>
                      <td>{c.leadsCount}</td>
                      <td>
                        <span style={{ fontWeight: 600, color: 'var(--color-success)' }}>{c.applicationsCount}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: 700, minWidth: '40px' }}>{c.conversionRate}%</span>
                          <div style={{ flex: 1, maxWidth: '120px', height: '8px', backgroundColor: 'var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${c.conversionRate}%`,
                                height: '100%',
                                backgroundColor: c.conversionRate > 50 ? 'var(--color-success)' : c.conversionRate > 25 ? 'var(--color-warning)' : 'var(--color-primary)',
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {consultantPerformance.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', padding: 24, color: 'var(--text-tertiary)' }}>
                        No consultant performance details found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default AnalyticsPage;
