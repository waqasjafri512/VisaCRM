import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../../lib/axios';
import { LeadStage, PIPELINE_STAGES } from '@visacrm/shared';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from 'recharts';
import './DashboardPage.css';

interface DashboardStats {
  totalLeads: number;
  activeApplications: number;
  monthRevenue: number;
  outstandingAmount: number;
  pipeline: Array<{ stage: LeadStage; count: number }>;
}

interface Lead {
  _id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone: string;
  stage: LeadStage;
  destinationCountry?: string;
  createdAt: string;
}

export const DashboardPage: React.FC = () => {
  // 1. Fetch dashboard metrics
  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery<DashboardStats>({
    queryKey: ['dashboardStats'],
    queryFn: async () => {
      const response: any = await api.get('/analytics/dashboard');
      return response.data || response;
    }
  });

  // 2. Fetch recent leads
  const { data: recentLeadsData, isLoading: leadsLoading } = useQuery<{ data: Lead[] }>({
    queryKey: ['recentLeads'],
    queryFn: async () => {
      const response: any = await api.get('/leads?limit=5');
      return response.data || response;
    }
  });

  const recentLeads = recentLeadsData?.data || [];

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PK', {
      style: 'currency',
      currency: 'PKR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  if (statsLoading || leadsLoading) {
    return (
      <div className="loading-container">
        <div className="spinner" />
        <p>Loading dashboard analytics...</p>
      </div>
    );
  }

  if (statsError || !stats) {
    return (
      <div className="empty-state animate-slide-up">
        <h3>Error loading dashboard</h3>
        <p>There was a problem fetching the dashboard summary statistics. Please check your connection or try again.</p>
      </div>
    );
  }

  // Map backend pipeline array to complete list of stages for the chart
  const chartData = Object.values(PIPELINE_STAGES).map((stageInfo) => {
    const matched = stats.pipeline.find((p) => p.stage === stageInfo.stage);
    return {
      name: stageInfo.label,
      count: matched ? matched.count : 0,
      color: stageInfo.color,
      stage: stageInfo.stage
    };
  });

  return (
    <div className="dashboard-wrapper animate-slide-up">
      {/* Welcome Header */}
      <header className="dashboard-header">
        <div>
          <h1 className="dashboard-title">Overview Dashboard</h1>
          <p className="dashboard-subtitle">Real-time performance indicators and operational visa pipeline details.</p>
        </div>
      </header>

      {/* KPI Cards Grid */}
      <section className="kpi-grid">
        <div className="kpi-card glassmorphism">
          <div className="kpi-icon-wrapper blue">👥</div>
          <div className="kpi-info">
            <span className="kpi-label">Total Leads</span>
            <span className="kpi-value">{stats.totalLeads.toLocaleString()}</span>
          </div>
        </div>

        <div className="kpi-card glassmorphism">
          <div className="kpi-icon-wrapper purple">🗂️</div>
          <div className="kpi-info">
            <span className="kpi-label">Active Applications</span>
            <span className="kpi-value">{stats.activeApplications.toLocaleString()}</span>
          </div>
        </div>

        <div className="kpi-card glassmorphism">
          <div className="kpi-icon-wrapper green">💰</div>
          <div className="kpi-info">
            <span className="kpi-label">Revenue (Month)</span>
            <span className="kpi-value text-green">{formatCurrency(stats.monthRevenue)}</span>
          </div>
        </div>

        <div className="kpi-card glassmorphism">
          <div className="kpi-icon-wrapper orange">🧾</div>
          <div className="kpi-info">
            <span className="kpi-label">Outstanding Invoice Dues</span>
            <span className="kpi-value text-orange">{formatCurrency(stats.outstandingAmount)}</span>
          </div>
        </div>
      </section>

      {/* Data Visualization & Recent Activities */}
      <div className="dashboard-content-layout">
        {/* Recharts Pipeline Stage Distribution */}
        <section className="dashboard-section chart-section glassmorphism">
          <h3 className="section-title">Visa Pipeline Funnel</h3>
          <p className="section-desc">Distribution of leads across the pipeline stages.</p>
          <div className="chart-container" style={{ width: '100%', height: 300, marginTop: 16 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                <XAxis 
                  dataKey="name" 
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--border-color)' }}
                  tickLine={false}
                />
                <YAxis 
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--border-color)' }}
                  tickLine={false}
                />
                <Tooltip 
                  cursor={{ fill: 'var(--bg-accent-trans)' }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--border-radius-sm)',
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-sans)',
                    fontSize: 12
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color || 'var(--color-primary)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Recent Leads */}
        <section className="dashboard-section recent-leads-section glassmorphism">
          <div className="section-header-flex">
            <div>
              <h3 className="section-title">Recent Leads</h3>
              <p className="section-desc">Latest prospects created in the CRM.</p>
            </div>
            <Link to="/leads" className="view-all-link">View All &rarr;</Link>
          </div>

          <div className="leads-list-wrapper">
            {recentLeads.length > 0 ? (
              <div className="leads-table-container">
                <table className="recent-leads-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Country</th>
                      <th>Stage</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentLeads.map((lead) => {
                      const stageConfig = PIPELINE_STAGES[lead.stage];
                      return (
                        <tr key={lead._id}>
                          <td>
                            <Link to={`/leads/${lead._id}`} className="lead-name-link">
                              {lead.firstName} {lead.lastName}
                            </Link>
                          </td>
                          <td>
                            <span className="destination-flag">
                              {lead.destinationCountry || 'N/A'}
                            </span>
                          </td>
                          <td>
                            <span 
                              className="stage-badge" 
                              style={{ 
                                backgroundColor: stageConfig?.color + '22' || 'var(--bg-tertiary)',
                                color: stageConfig?.color || 'var(--text-secondary)',
                                border: `1px solid ${stageConfig?.color + '44' || 'var(--border-color)'}`
                              }}
                            >
                              {stageConfig?.label || lead.stage}
                            </span>
                          </td>
                          <td style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>
                            {new Date(lead.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="no-leads-placeholder">
                <span style={{ fontSize: '32px' }}>👥</span>
                <p>No leads created yet.</p>
                <Link to="/leads/new" className="create-lead-btn-link">Add New Lead</Link>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default DashboardPage;
