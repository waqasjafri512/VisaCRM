import { FormEvent, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { ALLOWED_STAGE_TRANSITIONS, ApplicationResponse, DocumentResponse, DocumentStatus, LeadStage, PIPELINE_STAGES, UserResponse } from '@visacrm/shared';
import { useAuth } from '../../features/auth/hooks/useAuth';
import '../leads/LeadsPage.css';

export function ApplicationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const queryClient = useQueryClient();

  const { data: application, isLoading, isError } = useQuery<ApplicationResponse>({
    queryKey: ['application', id],
    queryFn: async () => {
      if (!id) throw new Error('Application ID is missing');
      const response = await api.get(`/applications/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

  const { data: consultants } = useQuery<UserResponse[]>({
    queryKey: ['consultants'],
    queryFn: async () => {
      const response = await api.get('/leads/consultants');
      return response.data;
    }
  });

  const { data: checklist, isLoading: checklistLoading } = useQuery<{
    progress: number;
    totalDocuments: number;
    checklist: Array<{
      documentName: string;
      description?: string;
      uploaded: boolean;
      status?: string;
    }>;
  }>({
    queryKey: ['documentChecklist', id],
    queryFn: async () => {
      if (!id) throw new Error('Application ID is missing');
      const response = await api.get(`/documents/checklist/${id}`);
      return response.data;
    },
    enabled: Boolean(id),
  });

  const { data: documents, isLoading: documentsLoading } = useQuery<DocumentResponse[]>({
    queryKey: ['documents', id],
    queryFn: async () => {
      if (!id) throw new Error('Application ID is missing');
      const response = await api.get('/documents', { params: { applicationId: id } });
      return response.data;
    },
    enabled: Boolean(id),
  });

  const { user } = useAuth();
  const isStaff = user?.role !== 'CUSTOMER';

  const [selectedStage, setSelectedStage] = useState<LeadStage | ''>('');
  const [stageNote, setStageNote] = useState('');
  const [selectedDocumentType, setSelectedDocumentType] = useState('');
  const [documentLabel, setDocumentLabel] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [reviewDocumentId, setReviewDocumentId] = useState<string | null>(null);
  const [reviewStatus, setReviewStatus] = useState<DocumentStatus | ''>('');
  const [reviewComment, setReviewComment] = useState('');

  const { mutate: updateStage, isPending: isUpdatingStage, isError: stageUpdateError, isSuccess: stageUpdateSuccess } = useMutation({
    mutationFn: async () => {
      const response = await api.patch(`/applications/${id}/stage`, { stage: selectedStage, note: stageNote });
      return response.data;
    },
    onSuccess: () => {
      setSelectedStage('');
      setStageNote('');
      queryClient.invalidateQueries({ queryKey: ['application', id] });
      queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
  });

  const consultantName = useMemo(() => {
    if (!application?.consultantId) return 'Unassigned';
    return consultants?.find((consultant) => consultant._id === application.consultantId)
      ? `${consultants.find((consultant) => consultant._id === application.consultantId)!.firstName} ${consultants.find((consultant) => consultant._id === application.consultantId)!.lastName}`
      : application.consultantId;
  }, [application, consultants]);

  const allowedStageOptions = application ? ALLOWED_STAGE_TRANSITIONS[application.stage] || [] : [];

  const { mutate: uploadDocument, isPending: isUploadingDocument, isError: uploadDocumentError, isSuccess: uploadDocumentSuccess } = useMutation({
    mutationFn: async () => {
      if (!id || !selectedFile) throw new Error('Application ID or file is missing');

      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('applicationId', id);
      formData.append('fileName', selectedFile.name);
      formData.append('fileSize', String(selectedFile.size));
      formData.append('mimeType', selectedFile.type);
      formData.append('documentType', selectedDocumentType || selectedFile.name);
      formData.append('documentLabel', documentLabel || selectedFile.name);
      formData.append('expiryDate', expiryDate || '');

      const response = await api.post('/documents/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    },
    onSuccess: () => {
      setSelectedDocumentType('');
      setDocumentLabel('');
      setExpiryDate('');
      setSelectedFile(null);
      queryClient.invalidateQueries({ queryKey: ['documents', id] });
      queryClient.invalidateQueries({ queryKey: ['documentChecklist', id] });
    },
  });

  const { mutate: reviewDocument, isPending: isReviewingDocument, isError: reviewDocumentError, isSuccess: reviewDocumentSuccess } = useMutation({
    mutationFn: async () => {
      if (!reviewDocumentId || !reviewStatus) {
        throw new Error('Review target or status is missing');
      }

      const response = await api.patch(`/documents/${reviewDocumentId}/review`, {
        status: reviewStatus,
        comments: reviewComment,
      });
      return response.data;
    },
    onSuccess: () => {
      setReviewDocumentId(null);
      setReviewStatus('');
      setReviewComment('');
      queryClient.invalidateQueries({ queryKey: ['documents', id] });
      queryClient.invalidateQueries({ queryKey: ['documentChecklist', id] });
    },
  });

  const expiringDocuments = (documents || []).filter((doc) => {
    if (!doc.expiryDate) return false;
    const expiry = new Date(doc.expiryDate).getTime();
    const diffDays = Math.ceil((expiry - Date.now()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 30;
  });

  const selectedReviewDocument = documents?.find((doc) => doc._id === reviewDocumentId) ?? null;

  return (
    <div className="lead-detail-page animate-slide-up">
      <div className="page-header">
        <div>
          <h1>Application details</h1>
          <p>Review converted application status and key fulfillment data.</p>
        </div>
        <button className="primary-button" onClick={() => navigate('/applications')}>
          Back to applications
        </button>
      </div>

      {isLoading ? (
        <div className="empty-state">Loading application details…</div>
      ) : isError ? (
        <div className="empty-state">Unable to load application details. Please try again.</div>
      ) : !application ? (
        <div className="empty-state">Application not found.</div>
      ) : (
        <div className="detail-card">
          <div className="detail-grid">
            <div>
              <h3>{application.applicationNumber}</h3>
              <p><strong>Applicant ID:</strong> {application.applicantId}</p>
              <p><strong>Destination:</strong> {application.destinationCountry || 'N/A'}</p>
              <p><strong>Purpose:</strong> {application.purpose || 'N/A'}</p>
            </div>
            <div>
              <p>
                <strong>Stage:</strong>{' '}
                <span
                  className="stage-badge"
                  style={{
                    backgroundColor: `${PIPELINE_STAGES[application.stage].color}22`,
                    color: PIPELINE_STAGES[application.stage].color,
                  }}
                >
                  {PIPELINE_STAGES[application.stage].label}
                </span>
              </p>
              <p><strong>Consultant:</strong> {consultantName}</p>
              <p><strong>Fee:</strong> {application.serviceFee.toLocaleString()} {application.currency}</p>
              <p><strong>Created:</strong> {new Date(application.createdAt).toLocaleString()}</p>
              {application.leadId && (
                <button className="link-button" onClick={() => navigate(`/leads/${application.leadId}`)}>
                  View original lead
                </button>
              )}
            </div>
          </div>

          <div className="detail-section">
            <h4>Update application stage</h4>
            <form
              className="note-form"
              onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                if (!selectedStage) return;
                updateStage();
              }}
            >
              <select
                value={selectedStage}
                onChange={(event) => setSelectedStage(event.target.value as LeadStage | '')}
              >
                <option value="">Select next stage</option>
                {allowedStageOptions.length > 0 ? (
                  allowedStageOptions.map((stage) => (
                    <option key={stage} value={stage}>
                      {PIPELINE_STAGES[stage].label}
                    </option>
                  ))
                ) : (
                  <option value="" disabled>No valid stage transitions available</option>
                )}
              </select>
              <textarea
                value={stageNote}
                onChange={(event) => setStageNote(event.target.value)}
                placeholder="Optional note for this stage update"
                rows={3}
              />
              <button
                type="submit"
                className="primary-button"
                disabled={!selectedStage || isUpdatingStage}
              >
                {isUpdatingStage ? 'Updating…' : 'Update stage'}
              </button>
              {stageUpdateError && (
                <p style={{ color: 'var(--color-error)', marginTop: '10px' }}>
                  Failed to update application stage. Please try again.
                </p>
              )}
              {stageUpdateSuccess && (
                <p style={{ color: 'var(--color-success)', marginTop: '10px' }}>
                  Application stage updated successfully.
                </p>
              )}
            </form>
          </div>

          <div className="detail-section">
            <h4>Application notes</h4>
            <p>{application.notes || 'No notes provided.'}</p>
          </div>

          <div className="detail-section">
            <h4>Stage history</h4>
            {application.stageHistory.length ? (
              <div className="history-list">
                {application.stageHistory.map((entry) => (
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
              <p>No application stage transitions have been recorded yet.</p>
            )}
          </div>

          <div className="detail-section">
            <h4>Document checklist</h4>
            {checklistLoading ? (
              <div className="empty-state">Loading document checklist…</div>
            ) : !checklist ? (
              <div className="empty-state">No document checklist available.</div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                  <p><strong>Progress:</strong> {checklist.progress}%</p>
                  <p><strong>Total documents:</strong> {checklist.totalDocuments}</p>
                </div>
                <div className="history-list">
                  {checklist.checklist.map((item) => (
                    <div key={item.documentName} className="history-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                        <span>{item.documentName}</span>
                        <span style={{ color: item.uploaded ? 'var(--color-success)' : 'var(--color-error)' }}>
                          {item.uploaded ? item.status || 'Uploaded' : 'Pending'}
                        </span>
                      </div>
                      <p>{item.description || 'No description available.'}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="detail-section">
            <h4>Expiry alerts</h4>
            {expiringDocuments.length ? (
              <div className="history-list">
                {expiringDocuments.map((document) => {
                  const expiryDays = Math.ceil((new Date(document.expiryDate!).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                  return (
                    <div key={document._id} className="history-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                        <span>{document.fileName}</span>
                        <span style={{ color: expiryDays <= 7 ? 'var(--color-error)' : 'var(--color-warning)' }}>
                          Expires in {expiryDays} day{expiryDays === 1 ? '' : 's'}
                        </span>
                      </div>
                      <p>{document.documentLabel}</p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p>No documents expiring in the next 30 days.</p>
            )}
          </div>

          <div className="detail-section">
            <h4>Upload new document</h4>
            <form
              className="note-form"
              onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                if (!selectedFile) return;
                uploadDocument();
              }}
            >
              <label>
                Document checklist item
                <select
                  value={selectedDocumentType}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSelectedDocumentType(value);
                    if (!documentLabel || documentLabel === selectedFile?.name) {
                      setDocumentLabel(value);
                    }
                  }}
                >
                  <option value="">Select a document type</option>
                  {checklist?.checklist.map((item: any) => (
                    <option key={item.documentName} value={item.documentName}>
                      {item.documentName}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Document label
                <input
                  type="text"
                  value={documentLabel}
                  onChange={(event) => setDocumentLabel(event.target.value)}
                  placeholder="Document label"
                />
              </label>

              <label>
                Expiry date (optional)
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(event) => setExpiryDate(event.target.value)}
                />
              </label>

              <label>
                File upload
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                />
              </label>

              <button
                type="submit"
                className="primary-button"
                disabled={!selectedFile || isUploadingDocument}
              >
                {isUploadingDocument ? 'Uploading…' : 'Upload document'}
              </button>

              {uploadDocumentError && (
                <p style={{ color: 'var(--color-error)', marginTop: '10px' }}>
                  Unable to upload document. Please try again.
                </p>
              )}
              {uploadDocumentSuccess && (
                <p style={{ color: 'var(--color-success)', marginTop: '10px' }}>
                  Document uploaded successfully.
                </p>
              )}
            </form>
          </div>

          <div className="detail-section">
            <h4>Uploaded documents</h4>
            {documentsLoading ? (
              <div className="empty-state">Loading uploaded documents…</div>
            ) : documents && documents.length ? (
              <div className="history-list">
                {documents.map((document) => (
                  <div key={document._id} className="history-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center' }}>
                      <span>{document.fileName}</span>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span style={{ color: document.status === DocumentStatus.APPROVED ? 'var(--color-success)' : document.status === DocumentStatus.REJECTED ? 'var(--color-error)' : 'var(--color-primary)' }}>
                          {document.status}
                        </span>
                        <a href={`${((import.meta as any).env?.VITE_API_URL || 'http://localhost:3000/api')}/documents/${document._id}/download`} target="_blank" rel="noreferrer" className="link-button">
                          Open
                        </a>
                      </div>
                    </div>
                    <p>
                      {document.documentLabel} · uploaded {new Date(document.uploadedAt).toLocaleDateString()}
                      {document.uploadedByName ? ` · by ${document.uploadedByName}` : ''}
                    </p>
                    {isStaff && document.status !== DocumentStatus.APPROVED && (
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setReviewDocumentId(document._id)}
                        style={{ marginTop: '8px' }}
                      >
                        Review document
                      </button>
                    )}
                  </div>
                ))}
                {isStaff && (
                  <div style={{ marginTop: 12 }}>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        api.post('/documents/expiry/trigger').then(() => {
                          alert('Expiry check triggered');
                        }).catch(() => {
                          alert('Failed to trigger expiry check');
                        });
                      }}
                    >
                      Run expiry check
                    </button>
                  </div>
                )}

                {isStaff && selectedReviewDocument && (
                  <div className="review-panel" style={{ marginTop: '16px', padding: '16px', border: '1px solid var(--color-border)', borderRadius: '8px' }}>
                    <h5>Review document: {selectedReviewDocument.fileName}</h5>
                    <p style={{ marginBottom: '12px' }}>{selectedReviewDocument.documentLabel}</p>

                    {/* Inline Document Preview */}
                    <div className="document-preview-container" style={{ margin: '16px 0', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius-sm)', overflow: 'hidden', backgroundColor: 'var(--bg-secondary)', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '200px' }}>
                      {selectedReviewDocument.mimeType?.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(selectedReviewDocument.fileName) ? (
                        <img
                          src={selectedReviewDocument.fileKey}
                          alt={selectedReviewDocument.documentLabel || 'Document preview'}
                          style={{ maxWidth: '100%', maxHeight: '500px', objectFit: 'contain' }}
                        />
                      ) : selectedReviewDocument.mimeType === 'application/pdf' || /\.pdf$/i.test(selectedReviewDocument.fileName) ? (
                        <iframe
                          src={`${selectedReviewDocument.fileKey}#toolbar=0`}
                          title={selectedReviewDocument.documentLabel || 'Document preview'}
                          width="100%"
                          height="500px"
                          style={{ border: 'none' }}
                        />
                      ) : (
                        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                          <span style={{ fontSize: '32px', display: 'block', marginBottom: '8px' }}>📄</span>
                          No inline preview available for this file type.
                          <a href={selectedReviewDocument.fileKey} target="_blank" rel="noreferrer" className="link-button" style={{ display: 'block', marginTop: '8px' }}>
                            Open file in new tab
                          </a>
                        </div>
                      )}
                    </div>

                    <label>
                      Review status
                      <select
                        value={reviewStatus}
                        onChange={(event) => setReviewStatus(event.target.value as DocumentStatus | '')}
                      >
                        <option value="">Select status</option>
                        <option value={DocumentStatus.APPROVED}>Approve</option>
                        <option value={DocumentStatus.REJECTED}>Reject</option>
                      </select>
                    </label>
                    <label>
                      Comments
                      <textarea
                        value={reviewComment}
                        onChange={(event) => setReviewComment(event.target.value)}
                        placeholder="Optional review notes"
                        rows={3}
                      />
                    </label>
                    <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => reviewDocument()}
                        disabled={isReviewingDocument || !reviewStatus}
                      >
                        {isReviewingDocument ? 'Saving…' : 'Submit review'}
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => {
                          setReviewDocumentId(null);
                          setReviewStatus('');
                          setReviewComment('');
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                    {reviewDocumentError && (
                      <p style={{ color: 'var(--color-error)', marginTop: '10px' }}>
                        Unable to submit review. Please try again.
                      </p>
                    )}
                    {reviewDocumentSuccess && (
                      <p style={{ color: 'var(--color-success)', marginTop: '10px' }}>
                        Document review saved successfully.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p>No uploaded documents yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
