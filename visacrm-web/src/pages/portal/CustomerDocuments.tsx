import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { toast } from 'react-hot-toast';
import { DocumentStatus } from '@visacrm/shared';

export function CustomerDocuments() {
  const queryClient = useQueryClient();
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // Upload States
  const [selectedDocType, setSelectedDocType] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [expiryDate, setExpiryDate] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Fetch applications
  const { data: appsData, isLoading: appsLoading } = useQuery<{ data: any[] }>({
    queryKey: ['customerApplications'],
    queryFn: async () => {
      const response: any = await api.get('/applications');
      return response.data || response;
    }
  });

  const applications = appsData?.data || [];
  const selectedApp = applications.find((app: any) => app._id === selectedAppId) || applications[0];

  if (applications.length > 0 && !selectedAppId) {
    setSelectedAppId(applications[0]._id);
  }

  // Fetch checklist progress
  const { data: checklistData, isLoading: checklistLoading } = useQuery<{ progress: number; checklist: any[] } | null>({
    queryKey: ['checklist', selectedApp?._id],
    queryFn: async () => {
      if (!selectedApp?._id) return null;
      const response: any = await api.get(`/documents/checklist/${selectedApp._id}`);
      return response.data || response;
    },
    enabled: !!selectedApp?._id
  });

  // Fetch uploaded documents
  const { data: documentsData, isLoading: documentsLoading } = useQuery<any[]>({
    queryKey: ['documents', selectedApp?._id],
    queryFn: async () => {
      if (!selectedApp?._id) return [];
      const response: any = await api.get('/documents', { params: { applicationId: selectedApp._id } });
      return response.data || response;
    },
    enabled: !!selectedApp?._id
  });

  const uploadedDocs = documentsData || [];

  // Upload Document Mutation
  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedApp?._id || !selectedFile || !selectedDocType) {
        throw new Error('Please select a file and document type');
      }

      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('applicationId', selectedApp._id);
      formData.append('fileName', selectedFile.name);
      formData.append('fileSize', String(selectedFile.size));
      formData.append('mimeType', selectedFile.type);
      formData.append('documentType', selectedDocType);
      formData.append('documentLabel', selectedDocType);
      if (expiryDate) formData.append('expiryDate', expiryDate);

      const response = await api.post('/documents/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data || response;
    },
    onMutate: () => {
      setIsUploading(true);
    },
    onSuccess: () => {
      toast.success('Document uploaded successfully!');
      setSelectedFile(null);
      setSelectedDocType('');
      setExpiryDate('');
      queryClient.invalidateQueries({ queryKey: ['checklist', selectedApp?._id] });
      queryClient.invalidateQueries({ queryKey: ['documents', selectedApp?._id] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to upload document');
    },
    onSettled: () => {
      setIsUploading(false);
    },
  });

  // Delete Document Mutation
  const deleteMutation = useMutation({
    mutationFn: async (docId: string) => {
      await api.delete(`/documents/${docId}`);
    },
    onSuccess: () => {
      toast.success('Document removed successfully!');
      queryClient.invalidateQueries({ queryKey: ['checklist', selectedApp?._id] });
      queryClient.invalidateQueries({ queryKey: ['documents', selectedApp?._id] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete document');
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    uploadMutation.mutate();
  };

  const getStatusColor = (status: DocumentStatus) => {
    switch (status) {
      case DocumentStatus.APPROVED:
        return 'var(--color-success)';
      case DocumentStatus.REJECTED:
        return 'var(--color-error)';
      case DocumentStatus.UPLOADED:
        return 'var(--color-warning)';
      default:
        return 'var(--color-primary)';
    }
  };

  if (appsLoading) {
    return <div className="empty-state">Loading documents portal...</div>;
  }

  if (!selectedApp) {
    return (
      <div className="empty-state">
        <h3>No applications found</h3>
        <p>You cannot manage documents without an active visa application.</p>
      </div>
    );
  }

  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', margin: 0 }}>Documents & Checklist</h1>
          <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0' }}>Upload documents required for your visa application.</p>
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

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
        {/* Left: Checklist Status */}
        <div className="pipeline-card" style={{ padding: '20px' }}>
          <h3 style={{ margin: '0 0 16px', fontFamily: 'var(--font-display)' }}>Document Checklist</h3>
          
          {checklistLoading ? (
            <div className="empty-state">Loading checklist details...</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
                <span>Completed: <strong>{checklistData?.progress ?? 0}%</strong></span>
                <span>Total Items: <strong>{checklistData?.checklist?.length ?? 0}</strong></span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '400px', overflowY: 'auto' }}>
                {checklistData?.checklist?.map((item: any) => {
                  const matchingUploaded = uploadedDocs.find((d: any) => d.documentType === item.documentName);
                  const latestReview = matchingUploaded?.reviews?.[matchingUploaded.reviews.length - 1];
                  return (
                    <div
                      key={item.documentName}
                      style={{
                        padding: '12px',
                        borderRadius: 'var(--border-radius-sm)',
                        backgroundColor: 'var(--bg-tertiary)',
                        borderLeft: `4px solid ${item.uploaded ? getStatusColor(item.status || DocumentStatus.UPLOADED) : 'var(--text-tertiary)'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', width: '100%' }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 600 }}>
                            {item.documentName} {item.isRequired && <span style={{ color: 'var(--color-error)' }}>*</span>}
                          </h4>
                          <p style={{ margin: '4px 0 0', fontSize: '11px', color: 'var(--text-secondary)' }}>{item.description}</p>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: item.uploaded ? getStatusColor(item.status || DocumentStatus.UPLOADED) : 'var(--text-tertiary)'
                          }}>
                            {item.uploaded ? (item.status || 'UPLOADED') : 'PENDING'}
                          </span>
                        </div>
                      </div>
                      {latestReview?.comments && item.status === DocumentStatus.REJECTED && (
                        <div style={{ fontSize: '11px', color: 'var(--color-error)', background: 'rgba(239, 68, 68, 0.05)', padding: '6px 8px', borderRadius: '4px', borderLeft: '2px solid var(--color-error)', marginTop: '4px', alignSelf: 'stretch' }}>
                          <strong>Feedback:</strong> {latestReview.comments}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Upload File & Listing */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Upload Form */}
          <div className="pipeline-card" style={{ padding: '20px' }}>
            <h3 style={{ margin: '0 0 16px', fontFamily: 'var(--font-display)' }}>Upload Document</h3>
            
            <form onSubmit={handleUploadSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Document Category</label>
                <select
                  required
                  value={selectedDocType}
                  onChange={(e) => setSelectedDocType(e.target.value)}
                  style={{
                    padding: '10px',
                    borderRadius: 'var(--border-radius-sm)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-tertiary)',
                    color: 'var(--text-primary)',
                    outline: 'none',
                  }}
                >
                  <option value="">-- Select Checklist Item --</option>
                  {checklistData?.checklist?.map((item: any) => (
                    <option key={item.documentName} value={item.documentName}>
                      {item.documentName} {item.isRequired ? '(Required)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Expiry Date (if applicable)</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  style={{
                    padding: '10px',
                    borderRadius: 'var(--border-radius-sm)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-tertiary)',
                    color: 'var(--text-primary)',
                    outline: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>File (PDF or Image, max 10MB)</label>
                <input
                  required
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={handleFileChange}
                  style={{
                    padding: '10px',
                    borderRadius: 'var(--border-radius-sm)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-tertiary)',
                    color: 'var(--text-primary)',
                    outline: 'none',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={isUploading || !selectedFile || !selectedDocType}
                className="primary-button"
                style={{
                  width: '100%',
                  padding: '12px',
                  fontWeight: 600,
                  cursor: (isUploading || !selectedFile || !selectedDocType) ? 'not-allowed' : 'pointer'
                }}
              >
                {isUploading ? 'Uploading to Cloudinary...' : 'Upload Document'}
              </button>
            </form>
          </div>

          {/* Uploaded Documents List */}
          <div className="pipeline-card" style={{ padding: '20px' }}>
            <h3 style={{ margin: '0 0 16px', fontFamily: 'var(--font-display)' }}>Uploaded Documents</h3>

            {documentsLoading ? (
              <div className="empty-state">Loading files...</div>
            ) : uploadedDocs.length === 0 ? (
              <p style={{ color: 'var(--text-tertiary)', fontSize: '13px', margin: 0 }}>No files uploaded yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '250px', overflowY: 'auto' }}>
                {uploadedDocs.map((doc: any) => (
                  <div
                    key={doc._id}
                    style={{
                      padding: '12px',
                      borderRadius: 'var(--border-radius-sm)',
                      backgroundColor: 'var(--bg-tertiary)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '200px' }}>
                          {doc.fileName}
                        </span>
                        <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          {doc.documentType} · {Math.round(doc.fileSize / 1024)} KB
                        </span>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color: getStatusColor(doc.status)
                        }}>
                          {doc.status}
                        </span>

                        <a
                          href={`${((import.meta as any).env?.VITE_API_URL || 'http://localhost:3000/api')}/documents/${doc._id}/download`}
                          target="_blank"
                          rel="noreferrer"
                          className="link-button"
                          style={{ fontSize: '12px' }}
                        >
                          Open
                        </a>

                        {(doc.status === DocumentStatus.UPLOADED || doc.status === DocumentStatus.REJECTED) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Are you sure you want to delete this document?')) {
                                deleteMutation.mutate(doc._id);
                              }
                            }}
                            className="link-button"
                            style={{ color: 'var(--color-error)', fontSize: '12px' }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                    {doc.reviews && doc.reviews.length > 0 && doc.status === DocumentStatus.REJECTED && (
                      <div style={{ fontSize: '11px', color: 'var(--color-error)', background: 'rgba(239, 68, 68, 0.05)', padding: '6px 8px', borderRadius: '4px', borderLeft: '2px solid var(--color-error)', alignSelf: 'stretch' }}>
                        <strong>Feedback:</strong> {doc.reviews[doc.reviews.length - 1].comments || 'No comment provided'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
