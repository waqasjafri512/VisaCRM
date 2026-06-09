import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { toast } from 'react-hot-toast';
import { PaymentMethod, PaymentStatus } from '@visacrm/shared';

export function CustomerInvoices() {
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);

  // Fetch invoices
  const { data: invoicesData, isLoading: invoicesLoading } = useQuery<any[]>({
    queryKey: ['customerInvoices'],
    queryFn: async () => {
      const response: any = await api.get('/invoices');
      return response.data || response;
    }
  });

  const invoices = invoicesData || [];
  const selectedInvoice = invoices.find((inv: any) => inv._id === selectedInvoiceId) || invoices[0];

  if (invoices.length > 0 && !selectedInvoiceId) {
    setSelectedInvoiceId(invoices[0]._id);
  }

  // Payment Initiation Mutation
  const paymentMutation = useMutation({
    mutationFn: async (method: PaymentMethod) => {
      if (!selectedInvoice) throw new Error('No invoice selected');
      
      const response: any = await api.post('/payments/initiate', {
        invoiceId: selectedInvoice._id,
        method,
      });
      return response.data || response;
    },
    onSuccess: (data) => {
      if (data.url) {
        toast.success('Redirecting to payment gateway...');
        window.location.href = data.url;
      } else {
        toast.error('Failed to resolve payment redirect URL');
      }
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to initiate payment');
    },
  });

  const getStatusColor = (status: PaymentStatus) => {
    switch (status) {
      case PaymentStatus.PAID:
        return 'var(--color-success)';
      case PaymentStatus.PARTIALLY_PAID:
        return 'var(--color-warning)';
      default:
        return 'var(--color-error)';
    }
  };

  if (invoicesLoading) {
    return <div className="empty-state">Loading your invoices...</div>;
  }

  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header>
        <h1 style={{ fontFamily: 'var(--font-display)', margin: 0 }}>My Invoices & Payments</h1>
        <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0' }}>Review and settle outstanding dues securely.</p>
      </header>

      {invoices.length === 0 ? (
        <div className="empty-state" style={{ padding: '48px', textAlign: 'center' }}>
          <span style={{ fontSize: '48px', display: 'block', marginBottom: '16px' }}>🧾</span>
          <h3>No Invoices Found</h3>
          <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>
            There are no billing records or outstanding invoices linked to your account.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
          {/* Left: Invoice List */}
          <div className="pipeline-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>Invoice History</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '450px', overflowY: 'auto' }}>
              {invoices.map((invoice: any) => {
                const isSelected = selectedInvoice?._id === invoice._id;
                return (
                  <div
                    key={invoice._id}
                    onClick={() => setSelectedInvoiceId(invoice._id)}
                    style={{
                      padding: '16px',
                      borderRadius: 'var(--border-radius-sm)',
                      backgroundColor: isSelected ? 'var(--bg-accent-trans)' : 'var(--bg-tertiary)',
                      border: isSelected ? '1px solid var(--color-primary)' : '1px solid var(--border-color)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      transition: 'all var(--transition-fast)'
                    }}
                  >
                    <div>
                      <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: isSelected ? 'var(--color-primary)' : 'var(--text-primary)' }}>
                        {invoice.invoiceNumber}
                      </h4>
                      <p style={{ margin: '4px 0 0', fontSize: '11px', color: 'var(--text-secondary)' }}>
                        Due: {new Date(invoice.dueDate).toLocaleDateString()}
                      </p>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 700 }}>
                        {invoice.currency} {invoice.totalAmount.toLocaleString()}
                      </span>
                      <span style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        padding: '2px 8px',
                        borderRadius: '12px',
                        backgroundColor: `${getStatusColor(invoice.status)}15`,
                        color: getStatusColor(invoice.status)
                      }}>
                        {invoice.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Invoice Details */}
          {selectedInvoice && (
            <div className="pipeline-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
                <div>
                  <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>{selectedInvoice.invoiceNumber}</h3>
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Created: {new Date(selectedInvoice.createdAt || Date.now()).toLocaleDateString()}
                  </p>
                </div>
                <span style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  padding: '4px 10px',
                  borderRadius: '16px',
                  backgroundColor: `${getStatusColor(selectedInvoice.status)}15`,
                  color: getStatusColor(selectedInvoice.status)
                }}>
                  {selectedInvoice.status}
                </span>
              </div>

              {/* Line Items */}
              <div>
                <h4 style={{ margin: '0 0 12px', fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Line Items</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {selectedInvoice.lineItems?.map((item: any, idx: number) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                      <div>
                        <span style={{ fontWeight: 600 }}>{item.description}</span>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)', marginLeft: '8px' }}>
                          x{item.quantity}
                        </span>
                      </div>
                      <span style={{ fontWeight: 500 }}>
                        {selectedInvoice.currency} {item.totalPrice.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pricing breakdown */}
              <div style={{ borderTop: '1px solid var(--bg-tertiary)', borderBottom: '1px solid var(--bg-tertiary)', padding: '16px 0', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                  <span>Subtotal</span>
                  <span>{selectedInvoice.currency} {selectedInvoice.subtotal.toLocaleString()}</span>
                </div>
                {selectedInvoice.taxAmount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                    <span>Tax</span>
                    <span>{selectedInvoice.currency} {selectedInvoice.taxAmount.toLocaleString()}</span>
                  </div>
                )}
                {selectedInvoice.discountAmount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                    <span>Discount</span>
                    <span>-{selectedInvoice.currency} {selectedInvoice.discountAmount.toLocaleString()}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '16px', marginTop: '4px', color: 'var(--text-primary)' }}>
                  <span>Total</span>
                  <span>{selectedInvoice.currency} {selectedInvoice.totalAmount.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-success)', fontWeight: 600, fontSize: '13px' }}>
                  <span>Paid Amount</span>
                  <span>{selectedInvoice.currency} {selectedInvoice.paidAmount.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-error)', fontWeight: 600, fontSize: '13px' }}>
                  <span>Remaining Balance</span>
                  <span>{selectedInvoice.currency} {(selectedInvoice.totalAmount - selectedInvoice.paidAmount).toLocaleString()}</span>
                </div>
              </div>

              {/* Payment Actions */}
              {selectedInvoice.status !== PaymentStatus.PAID ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <h4 style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Settle Payment</h4>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
                    <button
                      onClick={() => paymentMutation.mutate(PaymentMethod.STRIPE)}
                      disabled={paymentMutation.isPending}
                      className="primary-button"
                      style={{
                        padding: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        fontWeight: 600
                      }}
                    >
                      💳 Pay with Card (Stripe)
                    </button>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <button
                        onClick={() => paymentMutation.mutate(PaymentMethod.JAZZCASH)}
                        disabled={paymentMutation.isPending}
                        className="secondary-button"
                        style={{ padding: '12px', fontWeight: 600 }}
                      >
                        📱 JazzCash
                      </button>
                      <button
                        onClick={() => paymentMutation.mutate(PaymentMethod.EASYPAISA)}
                        disabled={paymentMutation.isPending}
                        className="secondary-button"
                        style={{ padding: '12px', fontWeight: 600 }}
                      >
                        📱 EasyPaisa
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ padding: '16px', borderRadius: 'var(--border-radius-sm)', backgroundColor: 'var(--bg-tertiary)', border: '1px dashed var(--color-success)', textAlign: 'center' }}>
                  <p style={{ margin: 0, color: 'var(--color-success)', fontWeight: 600, fontSize: '14px' }}>
                    ✓ Invoice Fully Paid
                  </p>
                  {selectedInvoice.pdfFileKey && (
                    <a
                      href={selectedInvoice.pdfFileKey}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: 'inline-block',
                        marginTop: '8px',
                        fontSize: '13px',
                        color: 'var(--color-primary)',
                        fontWeight: 600,
                        textDecoration: 'none'
                      }}
                    >
                      Download PDF Receipt &rarr;
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
