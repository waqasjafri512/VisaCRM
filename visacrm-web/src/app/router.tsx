import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AuthLayout } from '../layouts/AuthLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../features/auth/hooks/useAuth';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { LeadsPage } from '../pages/leads/LeadsPage';
import { LeadDetailPage } from '../pages/leads/LeadDetailPage';
import { NewLeadPage } from '../pages/leads/NewLeadPage';
import { PipelinePage } from '../pages/pipeline/PipelinePage';
import { ApplicationsPage } from '../pages/applications/ApplicationsPage';
import { ApplicationDetailPage } from '../pages/applications/ApplicationDetailPage';
import { InvoicesPage } from '../pages/payments/InvoicesPage';
import { InvoiceDetailPage } from '../pages/payments/InvoiceDetailPage';
import { RevenuePage } from '../pages/payments/RevenuePage';
import { TenantSettingsPage } from '../pages/settings/TenantSettingsPage';
import { TenantsAdminPage } from '../pages/admin/TenantsAdminPage';
import { CustomerLayout } from '../layouts/CustomerLayout';
import { CustomerPortalDashboard } from '../pages/portal/CustomerPortalDashboard';
import { CustomerDocuments } from '../pages/portal/CustomerDocuments';
import { CustomerBookings } from '../pages/portal/CustomerBookings';
import { CustomerInvoices } from '../pages/portal/CustomerInvoices';
import { CustomerChat } from '../pages/portal/CustomerChat';
import { api } from '../lib/axios';
import { PIPELINE_STAGES } from '@visacrm/shared';

const DashboardPage = () => {
  const { data, isLoading, isError } = useQuery<Array<{ stage: string; count: number }>>({
    queryKey: ['pipelineSummary'],
    queryFn: async () => {
      const response = await api.get('/leads/pipeline');
      return response.data;
    }
  });

  const totals = data?.reduce((acc: number, item) => acc + item.count, 0) ?? 0;

  return (
    <div className="animate-slide-up">
      <h1 style={{ fontFamily: 'var(--font-display)', marginBottom: '8px' }}>Dashboard</h1>
      <p style={{ color: 'var(--text-secondary)' }}>Welcome to the VisaCRM portal. Here is your overview.</p>

      {isLoading ? (
        <div className="empty-state">Loading dashboard summary…</div>
      ) : isError ? (
        <div className="empty-state">Unable to load dashboard data.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '18px', marginTop: '20px' }}>
          <div className="pipeline-card" style={{ padding: '18px' }}>
            <h3>Total leads</h3>
            <p style={{ fontSize: '36px', margin: '14px 0', fontWeight: 700 }}>{totals}</p>
          </div>
          {Object.values(PIPELINE_STAGES).map((stage) => {
            const stageCount = data?.find((item: any) => item.stage === stage.stage)?.count ?? 0;
            return (
              <div key={stage.stage} className="pipeline-card" style={{ padding: '18px', borderColor: stage.color }}>
                <h3>{stage.label}</h3>
                <p style={{ fontSize: '28px', margin: '14px 0', fontWeight: 700 }}>{stageCount}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Auth Routes */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* Dashboard Layout Routes */}
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/leads" element={<LeadsPage />} />
          <Route path="/leads/new" element={<NewLeadPage />} />
          <Route path="/leads/:id" element={<LeadDetailPage />} />
          <Route path="/pipeline" element={<PipelinePage />} />
          <Route path="/applications" element={<ApplicationsPage />} />
          <Route path="/applications/:id" element={<ApplicationDetailPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
          <Route path="/revenue" element={<RevenuePage />} />
          <Route path="/settings" element={<TenantSettingsPage />} />
          <Route path="/admin/tenants" element={<TenantsAdminPage />} />
        </Route>

        {/* Customer Portal Layout Routes */}
        <Route element={<CustomerLayout />}>
          <Route path="/portal/dashboard" element={<CustomerPortalDashboard />} />
          <Route path="/portal/documents" element={<CustomerDocuments />} />
          <Route path="/portal/bookings" element={<CustomerBookings />} />
          <Route path="/portal/invoices" element={<CustomerInvoices />} />
          <Route path="/portal/chat" element={<CustomerChat />} />
        </Route>

        {/* Redirect Fallbacks */}
        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<HomeRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}

function HomeRedirect() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === 'CUSTOMER') {
    return <Navigate to="/portal/dashboard" replace />;
  }

  return <Navigate to="/dashboard" replace />;
}

