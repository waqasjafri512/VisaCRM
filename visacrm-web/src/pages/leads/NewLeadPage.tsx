import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { LeadSource } from '@visacrm/shared';
import './LeadsPage.css';

const sourceOptions = Object.values(LeadSource);

export function NewLeadPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    whatsappNumber: '',
    email: '',
    source: LeadSource.OTHER,
    sourceDetails: '',
    destinationCountry: '',
    city: '',
    nationality: '',
    notes: '',
    priority: 0,
  });

  const mutation = useMutation({
    mutationFn: async () => {
      return api.post('/leads', form);
    },
    onSuccess: () => {
      navigate('/leads');
    },
  });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <div className="leads-page animate-slide-up">
      <div className="page-header">
        <div>
          <h1>New lead</h1>
          <p>Create a new lead record and assign it to your pipeline.</p>
        </div>
        <button className="primary-button" onClick={() => navigate('/leads')}>
          Back to leads
        </button>
      </div>

      <form className="table-card" onSubmit={handleSubmit}>
        <div className="detail-grid">
          <label>
            First name
            <input
              type="text"
              value={form.firstName}
              onChange={(event) => setForm({ ...form, firstName: event.target.value })}
              required
            />
          </label>

          <label>
            Last name
            <input
              type="text"
              value={form.lastName}
              onChange={(event) => setForm({ ...form, lastName: event.target.value })}
              required
            />
          </label>

          <label>
            Phone
            <input
              type="tel"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              required
            />
          </label>

          <label>
            WhatsApp
            <input
              type="tel"
              value={form.whatsappNumber}
              onChange={(event) => setForm({ ...form, whatsappNumber: event.target.value })}
            />
          </label>

          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </label>

          <label>
            Source
            <select
              value={form.source}
              onChange={(event) => setForm({ ...form, source: event.target.value as LeadSource })}
            >
              {sourceOptions.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </select>
          </label>

          <label>
            Source details
            <input
              type="text"
              value={form.sourceDetails}
              onChange={(event) => setForm({ ...form, sourceDetails: event.target.value })}
            />
          </label>

          <label>
            Destination country
            <input
              type="text"
              value={form.destinationCountry}
              onChange={(event) => setForm({ ...form, destinationCountry: event.target.value })}
            />
          </label>

          <label>
            City
            <input
              type="text"
              value={form.city}
              onChange={(event) => setForm({ ...form, city: event.target.value })}
            />
          </label>

          <label>
            Nationality
            <input
              type="text"
              value={form.nationality}
              onChange={(event) => setForm({ ...form, nationality: event.target.value })}
            />
          </label>

          <label>
            Priority
            <select
              value={form.priority}
              onChange={(event) => setForm({ ...form, priority: Number(event.target.value) })}
            >
              <option value={0}>Normal</option>
              <option value={1}>High</option>
              <option value={2}>Urgent</option>
            </select>
          </label>
        </div>

        <div className="detail-section" style={{ marginTop: '16px' }}>
          <label>
            Notes
            <textarea
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
              rows={4}
              placeholder="Internal notes about the lead"
            />
          </label>
        </div>

        <div className="detail-section" style={{ marginTop: '16px' }}>
          <button type="submit" className="primary-button" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating...' : 'Create lead'}
          </button>
          {mutation.isError && (
            <p style={{ color: 'var(--color-error)', marginTop: '12px' }}>
              Failed to create lead. Please check the values and try again.
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
