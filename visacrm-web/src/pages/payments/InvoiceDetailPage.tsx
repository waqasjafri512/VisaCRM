import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { InvoiceResponse, PaymentStatus, PaymentMethod } from '@visacrm/shared';
import { useAuth } from '../../features/auth/hooks/useAuth';
import '../leads/LeadsPage.css';

export function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isStaff = user?.role !== 'CUSTOMER';

  const [showManualPayModal, setShowManualPayModal] = useState(false);
  const [manualAmount, setManualAmount] = useState(0);
  const [manualMethod, setManualMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [manualRef, setManualRef] = useState('');
  const [manualNotes, setManualNotes] = useState('');

  const [selectedOnlineMethod, setSelectedOnlineMethod] = useState<PaymentMethod | ''>('');

  const { data: invoice, isLoading, isError } = useQuery<InvoiceResponse>({
    queryKey: ['invoice', id],
    queryFn: async () => {
      if (!id) throw new Error('Invoice ID is missing');
      const response = await api.get(`/invoices/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

  const sendReminderMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post(`/invoices/${id}/send-reminder`);
      return response.data;
    },
    onSuccess: () => {
      alert('Reminder sent successfully!');
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
    },
    onError: (err: any) => {
      alert(`Failed to send reminder: ${err.message || 'Unknown error'}`);
    },
  });

  const manualPaymentMutation = useMutation({
    mutationFn: async (payload: any) => {
      const response = await api.post('/payments/manual', payload);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoice', id] });
      setShowManualPayModal(false);
      setManualAmount(0);
      setManualRef('');
      setManualNotes('');
      alert('Manual payment logged successfully!');
    },
    onError: (err: any) => {
      alert(`Failed to record payment: ${err.message || 'Unknown error'}`);
    },
  });

  const onlinePaymentMutation = useMutation({
    mutationFn: async (method: PaymentMethod) => {
      const response = await api.post('/payments/initiate', {
        invoiceId: id,
        method,
      });
      return response.data;
    },
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert('Failed to obtain payment gateway URL.');
      }
    },
    onError: (err: any) => {
      alert(`Failed to initiate online payment: ${err.message || 'Unknown error'}`);
    },
  });

  const handleManualPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualAmount <= 0) {
      alert('Amount must be positive');
      return;
    }
    manualPaymentMutation.mutate({
      invoiceId: id,
      amount: Number(manualAmount),
      method: manualMethod,
      referenceNumber: manualRef,
      notes: manualNotes,
    });
  };

  const handleOnlinePayment = () => {
    if (!selectedOnlineMethod) {
      alert('Please select a payment method');
      return;
    }
    onlinePaymentMutation.mutate(selectedOnlineMethod as PaymentMethod);
  };

  const remainingBalance = invoice ? invoice.totalAmount - invoice.paidAmount : 0;

  return (
    <div className="lead-detail-page animate-slide-up">
      <div className="page-header">
        <div>
          <h1>Invoice Details</h1>
          <p>Inspect invoice balance, due logs, and trigger transactions.</p>
        </div>
        <button className="secondary-button" onClick={() => navigate('/invoices')}>
          Back to invoices
        </button>
      </div>

      {isLoading ? (
        <div className="empty-state">Loading invoice...</div>
      ) : isError ? (
        <div className="empty-state">Unable to load invoice. Please refresh.</div>
      ) : !invoice ? (
        <div className="empty-state">Invoice not found.</div>
      ) : (
        <div className="detail-card">
          <div className="detail-grid">
            <div>
              <h3>Invoice #{invoice.invoiceNumber}</h3>
              <p><strong>Application Reference:</strong> {invoice.applicationId}</p>
              <p><strong>Due Date:</strong> {new Date(invoice.dueDate).toLocaleDateString()}</p>
              <p>
                <strong>Status:</strong>{' '}
                <span
                  className="stage-badge"
                  style={{
                    backgroundColor:
                      invoice.status === PaymentStatus.PAID
                        ? '#DEF7EC'
                        : invoice.status === PaymentStatus.PENDING
                        ? '#FEF3C7'
                        : '#E1EFFE',
                    color:
                      invoice.status === PaymentStatus.PAID
                        ? '#0E9F6E'
                        : invoice.status === PaymentStatus.PENDING
                        ? '#D03801'
                        : '#3B82F6',
                  }}
                >
                  {invoice.status}
                </span>
              </p>
              {invoice.pdfFileKey && (
                <div style={{ marginTop: '12px' }}>
                  <a
                    href={invoice.pdfFileKey}
                    target="_blank"
                    rel="noreferrer"
                    className="primary-button"
                    style={{ textDecoration: 'none', display: 'inline-block' }}
                  >
                    📄 Open / Download PDF
                  </a>
                </div>
              )}
            </div>

            <div>
              <p><strong>Subtotal:</strong> {invoice.subtotal.toLocaleString()} {invoice.currency}</p>
              <p><strong>Tax:</strong> {invoice.taxAmount.toLocaleString()} {invoice.currency}</p>
              <p><strong>Discount:</strong> -{invoice.discountAmount.toLocaleString()} {invoice.currency}</p>
              <p><strong>Total Amount:</strong> {invoice.totalAmount.toLocaleString()} {invoice.currency}</p>
              <p style={{ color: '#0E9F6E' }}><strong>Paid Amount:</strong> {invoice.paidAmount.toLocaleString()} {invoice.currency}</p>
              <p style={{ color: '#E53E3E' }}><strong>Remaining Balance:</strong> {remainingBalance.toLocaleString()} {invoice.currency}</p>
            </div>
          </div>

          <div className="detail-section" style={{ marginTop: '24px' }}>
            <h4>Line Items</h4>
            <div className="lead-table-wrapper" style={{ marginTop: '8px' }}>
              <table className="lead-table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Total Price</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.lineItems.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.description}</td>
                      <td>{item.quantity}</td>
                      <td>{item.unitPrice.toLocaleString()} {invoice.currency}</td>
                      <td>{item.totalPrice.toLocaleString()} {invoice.currency}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {invoice.notes && (
            <div className="detail-section">
              <h4>Invoice Notes / terms</h4>
              <p>{invoice.notes}</p>
            </div>
          )}

          {invoice.status !== PaymentStatus.PAID && (
            <div className="detail-section" style={{ borderTop: '1px solid var(--border-color)', paddingTop: '20px', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              {isStaff ? (
                <>
                  <button className="primary-button" onClick={() => {
                    setManualAmount(remainingBalance);
                    setShowManualPayModal(true);
                  }}>
                    💰 Log Manual Payment
                  </button>
                  <button
                    className="secondary-button"
                    onClick={() => sendReminderMutation.mutate()}
                    disabled={sendReminderMutation.isPending}
                  >
                    ✉️ {sendReminderMutation.isPending ? 'Sending...' : 'Send Email Reminder'}
                  </button>
                </>
              ) : (
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <select
                    value={selectedOnlineMethod}
                    onChange={(e) => setSelectedOnlineMethod(e.target.value as PaymentMethod)}
                    style={{ padding: '8px 12px', borderRadius: '6px' }}
                  >
                    <option value="">Select payment gateway...</option>
                    <option value={PaymentMethod.STRIPE}>Stripe (Card / Apple Pay)</option>
                    <option value={PaymentMethod.JAZZCASH}>JazzCash (Mobile Wallet)</option>
                    <option value={PaymentMethod.EASYPAISA}>EasyPaisa (Mobile Wallet)</option>
                  </select>
                  <button
                    className="primary-button"
                    onClick={handleOnlinePayment}
                    disabled={!selectedOnlineMethod || onlinePaymentMutation.isPending}
                  >
                    {onlinePaymentMutation.isPending ? 'Processing...' : 'Pay Online Now'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {showManualPayModal && (
        <div className="modal-backdrop" onClick={() => setShowManualPayModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '450px' }}>
            <h3>Log Manual Payment</h3>
            <form onSubmit={handleManualPayment} className="note-form" style={{ marginTop: '16px' }}>
              <label>
                Amount ({invoice?.currency})
                <input
                  type="number"
                  min={1}
                  max={remainingBalance}
                  value={manualAmount}
                  onChange={(e) => setManualAmount(Number(e.target.value))}
                  required
                />
              </label>

              <label>
                Payment Method
                <select
                  value={manualMethod}
                  onChange={(e) => setManualMethod(e.target.value as PaymentMethod)}
                  required
                >
                  <option value={PaymentMethod.CASH}>Cash</option>
                  <option value={PaymentMethod.BANK_TRANSFER}>Bank Transfer</option>
                </select>
              </label>

              <label>
                Reference Number (Optional)
                <input
                  type="text"
                  placeholder="e.g. Txn ID / Receipt #"
                  value={manualRef}
                  onChange={(e) => setManualRef(e.target.value)}
                />
              </label>

              <label>
                Notes
                <textarea
                  placeholder="Payment remarks..."
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  rows={2}
                />
              </label>

              <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
                <button type="submit" className="primary-button" disabled={manualPaymentMutation.isPending}>
                  Confirm Payment
                </button>
                <button type="button" className="secondary-button" onClick={() => setShowManualPayModal(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
