import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { LeadStage, PIPELINE_STAGES } from '@visacrm/shared';
import { Link } from 'react-router-dom';

const PORTAL_STAGES = [
  { stage: LeadStage.DOCUMENTS_PENDING, label: 'Documents Pending', desc: 'Awaiting your document uploads' },
  { stage: LeadStage.DOCUMENTS_SUBMITTED, label: 'Submitted', desc: 'Checklist completed and submitted to staff' },
  { stage: LeadStage.UNDER_REVIEW, label: 'Under Review', desc: 'Being reviewed by the visa authority' },
  { stage: LeadStage.APPROVED, label: 'Final Outcome', desc: 'Approved, Rejected, or Withdrawn' },
];

export function CustomerPortalDashboard() {
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // Fetch customer's visa applications
  const { data: appsData, isLoading: appsLoading, error: appsError } = useQuery<{ data: any[] }>({
    queryKey: ['customerApplications'],
    queryFn: async () => {
      const response: any = await api.get('/applications');
      return response.data || response;
    }
  });

  const applications = appsData?.data || [];
  const selectedApp = applications.find((app: any) => app._id === selectedAppId) || applications[0];

  // Set selectedAppId once loaded
  if (applications.length > 0 && !selectedAppId) {
    setSelectedAppId(applications[0]._id);
  }

  // Fetch checklist progress for the selected application
  const { data: checklistData, isLoading: checklistLoading } = useQuery<any>({
    queryKey: ['checklist', selectedApp?._id],
    queryFn: async () => {
      if (!selectedApp?._id) return null;
      const response: any = await api.get(`/documents/checklist/${selectedApp._id}`);
      return response.data || response;
    },
    enabled: !!selectedApp?._id
  });

  // Fetch invoices for the selected application or all client invoices
  const { data: invoicesData, isLoading: invoicesLoading } = useQuery<any[]>({
    queryKey: ['customerInvoices'],
    queryFn: async () => {
      const response: any = await api.get('/invoices');
      return response.data || response;
    }
  });

  const invoices = invoicesData || [];
  const unpaidInvoices = invoices.filter((inv: any) => inv.status !== 'PAID');
  const totalDue = unpaidInvoices.reduce((sum: number, inv: any) => sum + (inv.totalAmount || 0), 0);

  if (appsLoading) {
    return <div className="empty-state">Loading your visa applications...</div>;
  }

  if (appsError || !applications || applications.length === 0) {
    return (
      <div className="animate-slide-up">
        <h1 style={{ fontFamily: 'var(--font-display)', marginBottom: '8px' }}>My Visa Applications</h1>
        <div className="empty-state" style={{ padding: '48px', textAlign: 'center' }}>
          <span style={{ fontSize: '48px', display: 'block', marginBottom: '16px' }}>✈️</span>
          <h3>No Active Applications</h3>
          <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>
            We couldn't find any visa applications under your account. Please contact your consultant to get started.
          </p>
        </div>
      </div>
    );
  }

  // Determine active step index for the stepper
  let activeStepIndex = 0;
  if (selectedApp) {
    if (selectedApp.stage === LeadStage.DOCUMENTS_PENDING) {
      activeStepIndex = 0;
    } else if (selectedApp.stage === LeadStage.DOCUMENTS_SUBMITTED) {
      activeStepIndex = 1;
    } else if (selectedApp.stage === LeadStage.UNDER_REVIEW) {
      activeStepIndex = 2;
    } else if (
      selectedApp.stage === LeadStage.APPROVED ||
      selectedApp.stage === LeadStage.REJECTED ||
      selectedApp.stage === LeadStage.WITHDRAWN
    ) {
      activeStepIndex = 3;
    }
  }

  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', margin: 0 }}>My Visa Journey</h1>
          <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0' }}>Track the progress of your visa applications in real-time.</p>
        </div>

        {applications.length > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)' }}>Select Application:</label>
            <select
              value={selectedAppId || ''}
              onChange={(e) => setSelectedAppId(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: 'var(--border-radius-sm)',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            >
              {applications.map((app: any) => (
                <option key={app._id} value={app._id}>
                  {app.destinationCountry} ({app.applicationNumber})
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      {/* Main Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '18px' }}>
        <div className="pipeline-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '24px' }}>📁</span>
          <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--text-secondary)' }}>Documents Status</h3>
          {checklistLoading ? (
            <p style={{ margin: 0, fontWeight: 700, fontSize: '24px' }}>Checking...</p>
          ) : (
            <>
              <p style={{ margin: 0, fontWeight: 700, fontSize: '24px' }}>
                {checklistData?.progress ?? 0}% Completed
              </p>
              <Link to="/portal/documents" style={{ fontSize: '13px', color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'none' }}>
                Upload documents &rarr;
              </Link>
            </>
          )}
        </div>

        <div className="pipeline-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '24px' }}>🧾</span>
          <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--text-secondary)' }}>Pending Invoices</h3>
          <p style={{ margin: 0, fontWeight: 700, fontSize: '24px', color: totalDue > 0 ? 'var(--color-warning)' : 'var(--color-success)' }}>
            {totalDue > 0 ? `${selectedApp?.currency || 'PKR'} ${totalDue.toLocaleString()}` : 'No Outstanding Dues'}
          </p>
          <Link to="/portal/invoices" style={{ fontSize: '13px', color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'none' }}>
            View invoices &rarr;
          </Link>
        </div>

        <div className="pipeline-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '24px' }}>📞</span>
          <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--text-secondary)' }}>Need Assistance?</h3>
          <p style={{ margin: 0, fontWeight: 600, fontSize: '16px' }}>Your Advisor is ready to help.</p>
          <Link to="/portal/chat" style={{ fontSize: '13px', color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'none' }}>
            Open support chat &rarr;
          </Link>
        </div>
      </div>

      {/* Stepper Card */}
      <div className="pipeline-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>Application Tracking</h3>
          <span style={{
            padding: '4px 10px',
            borderRadius: '20px',
            fontSize: '12px',
            fontWeight: 600,
            backgroundColor: 'var(--bg-tertiary)',
            color: 'var(--color-primary)'
          }}>
            Stage: {PIPELINE_STAGES[selectedApp?.stage as LeadStage]?.label || selectedApp?.stage}
          </span>
        </div>

        {/* Stepper Container */}
        <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', padding: '10px 0', overflowX: 'auto', gap: '16px' }}>
          {/* Connecting Line */}
          <div style={{
            position: 'absolute',
            top: '28px',
            left: '32px',
            right: '32px',
            height: '4px',
            backgroundColor: 'var(--border-color)',
            zIndex: 1
          }} />
          <div style={{
            position: 'absolute',
            top: '28px',
            left: '32px',
            width: `${(activeStepIndex / (PORTAL_STAGES.length - 1)) * 100}%`,
            height: '4px',
            backgroundColor: 'var(--color-primary)',
            zIndex: 1,
            transition: 'width 0.4s ease'
          }} />

          {PORTAL_STAGES.map((step, idx) => {
            const isCompleted = idx < activeStepIndex;
            const isActive = idx === activeStepIndex;
            const isFinalOutcome = idx === 3;
            let finalLabel = step.label;
            let finalDesc = step.desc;

            // Customize final outcome step based on actual status
            if (isFinalOutcome && selectedApp) {
              if (selectedApp.stage === LeadStage.APPROVED) {
                finalLabel = 'Approved 🎉';
                finalDesc = 'Your visa is ready!';
              } else if (selectedApp.stage === LeadStage.REJECTED) {
                finalLabel = 'Rejected ❌';
                finalDesc = selectedApp.rejectionReason || 'Visa application rejected';
              } else if (selectedApp.stage === LeadStage.WITHDRAWN) {
                finalLabel = 'Withdrawn 🛑';
                finalDesc = 'Visa application withdrawn';
              }
            }

            return (
              <div key={step.stage} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 2, flex: 1, minWidth: '120px', textAlign: 'center' }}>
                <div style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  backgroundColor: isCompleted || isActive ? 'var(--color-primary)' : 'var(--bg-secondary)',
                  color: isCompleted || isActive ? '#fff' : 'var(--text-secondary)',
                  border: `3px solid ${isActive ? 'var(--bg-primary)' : 'var(--border-color)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '14px',
                  boxShadow: isActive ? '0 0 0 3px var(--color-primary)' : 'none',
                  transition: 'all 0.3s ease'
                }}>
                  {isCompleted ? '✓' : idx + 1}
                </div>
                <h4 style={{ margin: '12px 0 4px', fontSize: '14px', fontWeight: isActive ? 700 : 600, color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                  {finalLabel}
                </h4>
                <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-tertiary)' }}>
                  {finalDesc}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Details Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' }}>
        {/* Visa details */}
        <div className="pipeline-card" style={{ padding: '20px' }}>
          <h3 style={{ margin: '0 0 16px', fontFamily: 'var(--font-display)', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
            Application Details
          </h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
            <tbody>
              <tr style={{ borderBottom: '1px solid var(--bg-tertiary)' }}>
                <td style={{ padding: '10px 0', color: 'var(--text-secondary)', fontWeight: 500 }}>Application No.</td>
                <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 600 }}>{selectedApp.applicationNumber}</td>
              </tr>
              <tr style={{ borderBottom: '1px solid var(--bg-tertiary)' }}>
                <td style={{ padding: '10px 0', color: 'var(--text-secondary)', fontWeight: 500 }}>Destination Country</td>
                <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 600 }}>{selectedApp.destinationCountry}</td>
              </tr>
              <tr style={{ borderBottom: '1px solid var(--bg-tertiary)' }}>
                <td style={{ padding: '10px 0', color: 'var(--text-secondary)', fontWeight: 500 }}>Purpose of Travel</td>
                <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 600 }}>{selectedApp.purpose || 'N/A'}</td>
              </tr>
              <tr style={{ borderBottom: '1px solid var(--bg-tertiary)' }}>
                <td style={{ padding: '10px 0', color: 'var(--text-secondary)', fontWeight: 500 }}>Planned Travel Date</td>
                <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 600 }}>
                  {selectedApp.plannedTravelDate ? new Date(selectedApp.plannedTravelDate).toLocaleDateString() : 'Pending Confirmation'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Timeline Log */}
        <div className="pipeline-card" style={{ padding: '20px' }}>
          <h3 style={{ margin: '0 0 16px', fontFamily: 'var(--font-display)', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px' }}>
            Activity Feed
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '250px', overflowY: 'auto', paddingRight: '8px' }}>
            {selectedApp.stageHistory && selectedApp.stageHistory.length > 0 ? (
              selectedApp.stageHistory.map((history: any, idx: number) => (
                <div key={idx} style={{ display: 'flex', gap: '12px' }}>
                  <div style={{ position: 'relative' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-primary)', marginTop: '6px' }} />
                    {idx < selectedApp.stageHistory.length - 1 && (
                      <div style={{ position: 'absolute', top: '14px', left: '3px', bottom: '-16px', width: '2px', backgroundColor: 'var(--border-color)' }} />
                    )}
                  </div>
                  <div>
                    <p style={{ margin: 0, fontSize: '13px', fontWeight: 600 }}>
                      Moved to {PIPELINE_STAGES[history.toStage as LeadStage]?.label || history.toStage}
                    </p>
                    {history.note && (
                      <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                        "{history.note}"
                      </p>
                    )}
                    <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                      {new Date(history.changedAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p style={{ color: 'var(--text-tertiary)', fontSize: '13px', margin: 0 }}>No history logs yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
