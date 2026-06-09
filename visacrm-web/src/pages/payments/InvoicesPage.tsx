import { FormEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { InvoiceResponse, ApplicationResponse, PaymentStatus, PIPELINE_STAGES } from '@visacrm/shared';
import '../leads/LeadsPage.css';

export function InvoicesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form State
  const [selectedApplicationId, setSelectedApplicationId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [taxAmount, setTaxAmount] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [lineItems, setLineItems] = useState([{ description: '', quantity: 1, unitPrice: 0 }]);

  const { data: invoices, isLoading, isError } = useQuery<InvoiceResponse[]>({
    queryKey: ['invoices', { status: statusFilter }],
    queryFn: async () => {
      const params: any = {};
      if (statusFilter) params.status = statusFilter;
      const response = await api.get('/invoices', { params });
      return response.data;
    },
  });

  const { data: applications } = useQuery<{ data: ApplicationResponse[] }>({
    queryKey: ['applicationsList'],
    queryFn: async () => {
      const response = await api.get('/applications?limit=100');
      return response.data;
    },
  });

  const createInvoiceMutation = useMutation({
    mutationFn: async (payload: any) => {
      const response = await api.post('/invoices', payload);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      setShowCreateModal(false);
      // Reset form
      setSelectedApplicationId('');
      setDueDate('');
      setNotes('');
      setTaxAmount(0);
      setDiscountAmount(0);
      setLineItems([{ description: '', quantity: 1, unitPrice: 0 }]);
    },
  });

  const handleAddLineItem = () => {
    setLineItems([...lineItems, { description: '', quantity: 1, unitPrice: 0 }]);
  };

  const handleRemoveLineItem = (index: number) => {
    if (lineItems.length === 1) return;
    setLineItems(lineItems.filter((_, idx) => idx !== index));
  };

  const handleLineItemChange = (index: number, field: string, value: any) => {
    const updated = lineItems.map((item, idx) => {
      if (idx === index) {
        return { ...item, [field]: value };
      }
      return item;
    });
    setLineItems(updated);
  };

  const calculatedSubtotal = useMemo(() => {
    return lineItems.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  }, [lineItems]);

  const calculatedTotal = useMemo(() => {
    return calculatedSubtotal + taxAmount - discountAmount;
  }, [calculatedSubtotal, taxAmount, discountAmount]);

  const handleCreateInvoice = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedApplicationId || !dueDate) {
      alert('Please select an application and a due date');
      return;
    }

    const payload = {
      applicationId: selectedApplicationId,
      dueDate: new Date(dueDate).toISOString(),
      notes,
      taxAmount: Number(taxAmount),
      discountAmount: Number(discountAmount),
      lineItems: lineItems.map((item) => ({
        description: item.description,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
      })),
    };

    createInvoiceMutation.mutate(payload);
  };

  return (
    <div className="leads-page animate-slide-up">
      <div className="page-header">
        <div>
          <h1>Invoices & Billing</h1>
          <p>Create and oversee billing logs, payment plans, and receipts.</p>
        </div>
        <button className="primary-button" onClick={() => setShowCreateModal(true)}>
          + Create Invoice
        </button>
      </div>

      <div className="table-card">
        <div className="table-card-header">
          <div>
            <h2>Invoices log</h2>
            <p>A list of all client invoices and payments status.</p>
          </div>
          <div className="filter-row">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value={PaymentStatus.PENDING}>Pending</option>
              <option value={PaymentStatus.PAID}>Paid</option>
              <option value={PaymentStatus.PARTIALLY_PAID}>Partially Paid</option>
              <option value={PaymentStatus.OVERDUE}>Overdue</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="empty-state">Loading invoices...</div>
        ) : isError ? (
          <div className="empty-state">Unable to load invoices. Please refresh.</div>
        ) : !invoices?.length ? (
          <div className="empty-state">No invoices found.</div>
        ) : (
          <div className="lead-table-wrapper">
            <table className="lead-table">
              <thead>
                <tr>
                  <th>Invoice No</th>
                  <th>Application Number</th>
                  <th>Amount</th>
                  <th>Paid</th>
                  <th>Status</th>
                  <th>Due Date</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv._id}>
                    <td>
                      <strong>{inv.invoiceNumber}</strong>
                    </td>
                    <td>{inv.applicationId}</td>
                    <td>
                      {inv.totalAmount.toLocaleString()} {inv.currency}
                    </td>
                    <td>
                      {inv.paidAmount.toLocaleString()} {inv.currency}
                    </td>
                    <td>
                      <span
                        className="stage-badge"
                        style={{
                          backgroundColor:
                            inv.status === PaymentStatus.PAID
                              ? 'var(--color-success-bg, #DEF7EC)'
                              : inv.status === PaymentStatus.PENDING
                              ? 'var(--color-warning-bg, #FEF3C7)'
                              : 'var(--color-info-bg, #E1EFFE)',
                          color:
                            inv.status === PaymentStatus.PAID
                              ? 'var(--color-success, #0E9F6E)'
                              : inv.status === PaymentStatus.PENDING
                              ? 'var(--color-warning, #D03801)'
                              : 'var(--color-primary, #3B82F6)',
                        }}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td>{new Date(inv.dueDate).toLocaleDateString()}</td>
                    <td>
                      <button className="link-button" onClick={() => navigate(`/invoices/${inv._id}`)}>
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '650px', padding: '24px' }}>
            <h3>Create Invoice</h3>
            <form onSubmit={handleCreateInvoice} className="note-form" style={{ marginTop: '16px' }}>
              <label>
                Select Client Application
                <select
                  value={selectedApplicationId}
                  onChange={(e) => setSelectedApplicationId(e.target.value)}
                  required
                >
                  <option value="">Choose application...</option>
                  {applications?.data.map((app) => (
                    <option key={app._id} value={app._id}>
                      {app.applicationNumber} - {app.purpose || 'Visa Application'}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Due Date
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </label>

              <div style={{ marginTop: '16px' }}>
                <strong>Line Items</strong>
                {lineItems.map((item, index) => (
                  <div
                    key={index}
                    style={{
                      display: 'flex',
                      gap: '8px',
                      alignItems: 'center',
                      marginTop: '8px',
                    }}
                  >
                    <input
                      type="text"
                      placeholder="Item description"
                      value={item.description}
                      onChange={(e) => handleLineItemChange(index, 'description', e.target.value)}
                      required
                      style={{ flex: 2 }}
                    />
                    <input
                      type="number"
                      placeholder="Qty"
                      min={1}
                      value={item.quantity}
                      onChange={(e) => handleLineItemChange(index, 'quantity', Number(e.target.value))}
                      required
                      style={{ flex: 0.5 }}
                    />
                    <input
                      type="number"
                      placeholder="Price"
                      min={0}
                      value={item.unitPrice}
                      onChange={(e) => handleLineItemChange(index, 'unitPrice', Number(e.target.value))}
                      required
                      style={{ flex: 1 }}
                    />
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => handleRemoveLineItem(index)}
                      style={{ padding: '6px 10px', color: 'var(--color-error)' }}
                    >
                      Delete
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="secondary-button"
                  onClick={handleAddLineItem}
                  style={{ marginTop: '12px' }}
                >
                  + Add Line Item
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px' }}>
                <label>
                  Tax Amount (PKR)
                  <input
                    type="number"
                    min={0}
                    value={taxAmount}
                    onChange={(e) => setTaxAmount(Number(e.target.value))}
                  />
                </label>
                <label>
                  Discount Amount (PKR)
                  <input
                    type="number"
                    min={0}
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(Number(e.target.value))}
                  />
                </label>
              </div>

              <div style={{ marginTop: '16px', borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                <p><strong>Subtotal:</strong> {calculatedSubtotal.toLocaleString()} PKR</p>
                <p><strong>Total Amount:</strong> {calculatedTotal.toLocaleString()} PKR</p>
              </div>

              <label style={{ marginTop: '12px' }}>
                Notes / Terms
                <textarea
                  placeholder="Optional payment notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                />
              </label>

              <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
                <button type="submit" className="primary-button" disabled={createInvoiceMutation.isPending}>
                  {createInvoiceMutation.isPending ? 'Creating...' : 'Save & Publish'}
                </button>
                <button type="button" className="secondary-button" onClick={() => setShowCreateModal(false)}>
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
