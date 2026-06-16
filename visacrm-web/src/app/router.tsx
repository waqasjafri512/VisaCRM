import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AuthLayout } from '../layouts/AuthLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../features/auth/hooks/useAuth';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { LeadsPage } from '../pages/leads/LeadsPage';
import { LeadDetailPage } from '../pages/leads/LeadDetailPage';
import { NewLeadPage } from '../pages/leads/NewLeadPage';
import { PipelinePage } from '../pages/pipeline/PipelinePage';
import { ApplicationsPage } from '../pages/applications/ApplicationsPage';
import { ApplicationDetailPage } from '../pages/applications/ApplicationDetailPage';
import { InvoicesPage } from '../pages/payments/InvoicesPage';
import { InvoiceDetailPage } from '../pages/payments/InvoiceDetailPage';
import { RevenuePage } from '../pages/payments/RevenuePage';
import { AnalyticsPage } from '../pages/analytics/AnalyticsPage';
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

import { DashboardPage } from '../pages/dashboard/DashboardPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Auth Routes */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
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
          <Route path="/analytics" element={<AnalyticsPage />} />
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

