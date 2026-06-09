import { FormEvent, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { ALLOWED_STAGE_TRANSITIONS, ILead, LeadNote, LeadStage, PIPELINE_STAGES, UserResponse } from '@visacrm/shared';
import './LeadsPage.css';

export function LeadDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [content, setContent] = useState('');
  const [selectedStage, setSelectedStage] = useState<LeadStage | ''>('');
  const [stageNote, setStageNote] = useState('');

  const {
    data: lead,
    isLoading: leadLoading,
    isError: leadError,
  } = useQuery<ILead>({
    queryKey: ['lead', id],
    queryFn: async () => {
      if (!id) throw new Error('Lead ID is missing');
      const response = await api.get(`/leads/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

  const {
    data: notes,
    isLoading: notesLoading,
    isError: notesError,
  } = useQuery<LeadNote[]>({
    queryKey: ['leadNotes', id],
    queryFn: async () => {
      if (!id) throw new Error('Lead ID is missing');
      const response = await api.get(`/leads/${id}/notes`);
      return response.data;
    },
    enabled: Boolean(id),
  });

  const createNoteMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post(`/leads/${id}/notes`, { content, isPinned: false });
      return response.data;
    },
    onSuccess: () => {
      setContent('');
      queryClient.invalidateQueries({ queryKey: ['leadNotes', id] });
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: async (noteId: string) => {
      const response = await api.delete(`/leads/${id}/notes/${noteId}`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leadNotes', id] });
    },
  });

  const updateStageMutation = useMutation({
    mutationFn: async () => {
      const response = await api.patch(`/leads/${id}/stage`, { stage: selectedStage, note: stageNote });
      return response.data;
    },
    onSuccess: (updatedLead: ILead) => {
      setSelectedStage('');
      setStageNote('');
      queryClient.setQueryData(['lead', id], updatedLead);
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['pipelineSummary'] });
    },
  });

  const {
    data: consultants,
  } = useQuery<UserResponse[]>({
    queryKey: ['consultants'],
    queryFn: async () => {
      const response = await api.get('/leads/consultants');
      return response.data;
    }
  });

  const assignedConsultantName = useMemo(() => {
    if (!lead || !lead.consultantId) {
      return 'Unassigned';
    }
    const consultant = consultants?.find((item) => item._id === lead.consultantId);
    return consultant ? `${consultant.firstName} ${consultant.lastName}` : lead.consultantId;
  }, [lead, consultants]);

  const [selectedConsultant, setSelectedConsultant] = useState('');
  const [applicationPurpose, setApplicationPurpose] = useState('');
  const [applicationFee, setApplicationFee] = useState(0);
  const applicationCurrency = 'PKR';

  const assignConsultantMutation = useMutation({
    mutationFn: async () => {
      const response = await api.patch(`/leads/${id}/consultant`, { consultantId: selectedConsultant });
      return response.data;
    },
    onSuccess: (updatedLead: ILead) => {
      setSelectedConsultant('');
      queryClient.setQueryData(['lead', id], updatedLead);
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
  });

  const convertLeadMutation = useMutation({
    mutationFn: async () => {
      const response = await api.post(`/leads/${id}/convert`, {
        consultantId: selectedConsultant || undefined,
        visaTypeId: lead?.visaTypeId || undefined,
        purpose: applicationPurpose,
        serviceFee: applicationFee,
        currency: applicationCurrency,
        notes: stageNote || undefined,
      });
      return response.data;
    },
    onSuccess: () => {
      setApplicationPurpose('');
      setApplicationFee(0);
      setStageNote('');
      queryClient.invalidateQueries({ queryKey: ['lead', id] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['pipelineSummary'] });
    },
  });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!content.trim()) return;
    createNoteMutation.mutate();
  };

  const handleStageUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedStage) return;
    updateStageMutation.mutate();
  };

  const allowedStageOptions = lead
    ? ALLOWED_STAGE_TRANSITIONS[lead.stage] || []
    : [];

  return (
    <div className="lead-detail-page animate-slide-up">
      <div className="page-header">
        <div>
          <h1>Lead details</h1>
          <p>Review contact info, pipeline stage, and recent lead notes.</p>
        </div>
        <button className="primary-button" onClick={() => navigate('/leads')}>
          Back to leads
        </button>
      </div>

      {leadLoading ? (
        <div className="empty-state">Loading lead details…</div>
      ) : leadError ? (
        <div className="empty-state">Unable to load lead details. Please try again.</div>
      ) : !lead ? (
        <div className="empty-state">Lead not found.</div>
      ) : (
        <div className="detail-card">
          <div className="detail-grid">
            <div>
              <h3>{lead.firstName} {lead.lastName}</h3>
              <p><strong>Phone:</strong> {lead.phone}</p>
              <p><strong>Email:</strong> {lead.email || 'N/A'}</p>
              <p><strong>WhatsApp:</strong> {lead.whatsappNumber || 'N/A'}</p>
            </div>

            <div>
              <p>
                <strong>Stage:</strong>{' '}
                <span
                  className="stage-badge"
                  style={{
                    backgroundColor: `${PIPELINE_STAGES[lead.stage].color}22`,
                    color: PIPELINE_STAGES[lead.stage].color,
                  }}
                >
                  {PIPELINE_STAGES[lead.stage].label}
                </span>
              </p>
              <p><strong>Source:</strong> {lead.source}</p>
              <p><strong>Consultant:</strong> {assignedConsultantName}</p>
              <p><strong>Priority:</strong> {lead.priority === 2 ? 'Urgent' : lead.priority === 1 ? 'High' : 'Normal'}</p>
              <p><strong>Created:</strong> {new Date(lead.createdAt).toLocaleDateString()}</p>
              <p><strong>Converted:</strong> {lead.isConverted ? 'Yes' : 'No'}</p>
              {lead.isConverted && lead.convertedToApplicationId && (
                <button
                  className="link-button"
                  onClick={() => navigate(`/applications/${lead.convertedToApplicationId}`)}
                  style={{ marginTop: '8px' }}
                >
                  View application
                </button>
              )}
            </div>
          </div>

          <div className="detail-section">
            <h4>Update stage</h4>
            <form className="note-form" onSubmit={handleStageUpdate}>
              <select
                value={selectedStage}
                onChange={(event) => setSelectedStage(event.target.value as LeadStage | '')}
              >
                <option value="">Select a new stage</option>
                {allowedStageOptions.length > 0 ? (
                  allowedStageOptions.map((stage) => (
                    <option key={stage} value={stage}>
                      {PIPELINE_STAGES[stage].label}
                    </option>
                  ))
                ) : (
                  <option value="" disabled>No further stage transitions available</option>
                )}
              </select>
              <textarea
                value={stageNote}
                onChange={(event) => setStageNote(event.target.value)}
                placeholder="Optional note for this stage change"
                rows={3}
              />
              <button
                type="submit"
                className="primary-button"
                disabled={!selectedStage || updateStageMutation.isPending}
              >
                {updateStageMutation.isPending ? 'Updating…' : 'Update stage'}
              </button>
              {updateStageMutation.isError && (
                <p style={{ color: 'var(--color-error)', marginTop: '10px' }}>
                  Failed to update stage. Please try again.
                </p>
              )}
            </form>
          </div>

          <div className="detail-section">
            <h4>Assign consultant</h4>
            <form className="note-form" onSubmit={(event) => {
              event.preventDefault();
              assignConsultantMutation.mutate();
            }}>
              <select
                value={selectedConsultant}
                onChange={(event) => setSelectedConsultant(event.target.value)}
              >
                <option value="">Choose consultant</option>
                {consultants?.map((consultant) => (
                  <option key={consultant._id} value={consultant._id}>
                    {consultant.firstName} {consultant.lastName}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="primary-button"
                disabled={!selectedConsultant || assignConsultantMutation.isPending}
              >
                {assignConsultantMutation.isPending ? 'Assigning…' : 'Assign consultant'}
              </button>
              {assignConsultantMutation.isError && (
                <p style={{ color: 'var(--color-error)', marginTop: '10px' }}>
                  Failed to assign consultant. Please try again.
                </p>
              )}
            </form>
          </div>

          <div className="detail-section">
            <h4>Convert to application</h4>
            {lead.isConverted ? (
              <p>This lead has already been converted to an application.</p>
            ) : (
              <form className="note-form" onSubmit={(event) => {
                event.preventDefault();
                convertLeadMutation.mutate();
              }}>
                <select
                  value={selectedConsultant}
                  onChange={(event) => setSelectedConsultant(event.target.value)}
                >
                  <option value="">Choose consultant</option>
                  {consultants?.map((consultant) => (
                    <option key={consultant._id} value={consultant._id}>
                      {consultant.firstName} {consultant.lastName}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  value={applicationFee}
                  onChange={(event) => setApplicationFee(Number(event.target.value))}
                  placeholder="Service fee"
                />
                <input
                  type="text"
                  value={applicationPurpose}
                  onChange={(event) => setApplicationPurpose(event.target.value)}
                  placeholder="Application purpose"
                />
                <button
                  type="submit"
                  className="primary-button"
                  disabled={convertLeadMutation.isPending}
                >
                  {convertLeadMutation.isPending ? 'Converting…' : 'Convert to application'}
                </button>
                {convertLeadMutation.isError && (
                  <p style={{ color: 'var(--color-error)', marginTop: '10px' }}>
                    Failed to convert lead. Please try again.
                  </p>
                )}
                {convertLeadMutation.isSuccess && (
                  <p style={{ color: 'var(--color-success)', marginTop: '10px' }}>
                    Lead converted to an application successfully.
                  </p>
                )}
              </form>
            )}
          </div>

          <div className="detail-section">
            <h4>Lead notes</h4>
            <form className="note-form" onSubmit={handleSubmit}>
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="Add a new note to this lead..."
                rows={4}
              />
              <button type="submit" className="primary-button" disabled={createNoteMutation.isPending || !content.trim()}>
                {createNoteMutation.isPending ? 'Saving…' : 'Save note'}
              </button>
            </form>

            {notesLoading ? (
              <div className="empty-state">Loading notes…</div>
            ) : notesError ? (
              <div className="empty-state">Unable to load lead notes.</div>
            ) : !notes?.length ? (
              <p>No notes yet. Add the first note to capture key context.</p>
            ) : (
              <div className="notes-list">
                {notes.map((note) => (
                  <div key={note._id} className="note-card">
                    <div className="note-card-header">
                      <span>{note.authorName}</span>
                      <span>{new Date(note.createdAt).toLocaleString()}</span>
                    </div>
                    <p>{note.content}</p>
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => deleteNoteMutation.mutate(note._id)}
                      disabled={deleteNoteMutation.isPending}
                      style={{ marginTop: '8px' }}
                    >
                      Delete note
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="detail-section">
            <h4>Stage history</h4>
            {lead.stageHistory.length ? (
              <div className="history-list">
                {lead.stageHistory.map((entry) => (
                  <div key={entry.changedAt.toString()} className="history-item">
                    <span>{new Date(entry.changedAt).toLocaleString()}</span>
                    <strong>
                      {PIPELINE_STAGES[entry.fromStage].label} → {PIPELINE_STAGES[entry.toStage].label}
                    </strong>
                    <p>{entry.note || 'No note provided'}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p>No stage transitions have been recorded yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
