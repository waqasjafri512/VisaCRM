import { FormEvent, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/axios';
import { ILead, LeadSource, LeadStage, PIPELINE_STAGES, UserResponse } from '@visacrm/shared';
import './LeadsPage.css';

const fetchLeads = async ({ queryKey }: { queryKey: any }) => {
  const [_key, params] = queryKey;
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', params.page.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());
  if (params.search) searchParams.set('search', params.search);
  if (params.stage) searchParams.set('stage', params.stage);
  if (params.source) searchParams.set('source', params.source);
  if (params.consultantId) searchParams.set('consultantId', params.consultantId);

  const response = await api.get(`/leads?${searchParams.toString()}`);
  return response.data;
};

export function LeadsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<LeadStage | ''>('');
  const [sourceFilter, setSourceFilter] = useState<LeadSource | ''>('');
  const [page, setPage] = useState(1);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [selectedBulkStage, setSelectedBulkStage] = useState<LeadStage | ''>('');
  const [bulkNote, setBulkNote] = useState('');
  const [selectedBulkConsultant, setSelectedBulkConsultant] = useState('');
  const [consultantFilter, setConsultantFilter] = useState('');

  const { data: consultants } = useQuery<UserResponse[]>({
    queryKey: ['consultants'],
    queryFn: async () => {
      const response = await api.get('/leads/consultants');
      return response.data;
    }
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['leads', { page, limit: 12, search, stage: stageFilter, source: sourceFilter, consultantId: consultantFilter }],
    queryFn: fetchLeads,
    placeholderData: keepPreviousData,
  });

  const leads = useMemo(() => data?.data as ILead[] | undefined, [data]);
  const meta = data?.meta;
  const allSelected = Boolean(leads?.length && selectedLeadIds.length === leads.length);
  const consultantMap = useMemo(() => {
    const map: Record<string, string> = {};
    consultants?.forEach((consultant) => {
      map[consultant._id] = `${consultant.firstName} ${consultant.lastName}`;
    });
    return map;
  }, [consultants]);

  const bulkStageMutation = useMutation({
    mutationFn: async () => {
      const response = await api.patch('/leads/bulk/stage', {
        leadIds: selectedLeadIds,
        stage: selectedBulkStage,
        note: bulkNote,
      });
      return response.data;
    },
    onSuccess: () => {
      setSelectedLeadIds([]);
      setSelectedBulkStage('');
      setBulkNote('');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['pipelineSummary'] });
    },
  });

  const bulkAssignMutation = useMutation({
    mutationFn: async () => {
      const response = await api.patch('/leads/bulk/consultant', {
        leadIds: selectedLeadIds,
        consultantId: selectedBulkConsultant,
      });
      return response.data;
    },
    onSuccess: () => {
      setSelectedLeadIds([]);
      setSelectedBulkConsultant('');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
  });

  const toggleSelectAll = () => {
    if (!leads?.length) return;
    if (allSelected) {
      setSelectedLeadIds([]);
      return;
    }
    setSelectedLeadIds(leads.map((lead) => lead._id));
  };

  const handleRowSelect = (id: string) => {
    setSelectedLeadIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
  };

  return (
    <div className="leads-page animate-slide-up">
      <div className="page-header">
        <div>
          <h1>Lead Management</h1>
          <p>Review and qualify incoming visa leads in a single view.</p>
        </div>

        <form className="search-form" onSubmit={handleSearch}>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, phone, email or source"
            aria-label="Search leads"
          />
          <select value={stageFilter} onChange={(event) => setStageFilter(event.target.value as LeadStage | '')}>
            <option value="">All stages</option>
            {Object.values(PIPELINE_STAGES).map((stage) => (
              <option key={stage.stage} value={stage.stage}>
                {stage.label}
              </option>
            ))}
          </select>
          <select value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value as LeadSource | '')}>
            <option value="">All sources</option>
            {Object.values(LeadSource).map((source) => (
              <option key={source} value={source}>
                {source}
              </option>
            ))}
          </select>
          <select value={consultantFilter} onChange={(event) => setConsultantFilter(event.target.value)}>
            <option value="">All consultants</option>
            {consultants?.map((consultant) => (
              <option key={consultant._id} value={consultant._id}>
                {consultant.firstName} {consultant.lastName}
              </option>
            ))}
          </select>
          <button type="submit">Filter</button>
        </form>
      </div>

      <div className="table-card">
        <div className="table-card-header">
          <div>
            <h2>Lead pipeline</h2>
            <p>Sort, filter, and open leads to update status or add notes.</p>
          </div>
          <button className="primary-button" onClick={() => navigate('/leads/new')}>
            + New Lead
          </button>
        </div>

        {selectedLeadIds.length > 0 && (
          <div className="bulk-actions">
            <strong>{selectedLeadIds.length} selected</strong>
            <div className="bulk-form">
              <select
                value={selectedBulkStage}
                onChange={(event) => setSelectedBulkStage(event.target.value as LeadStage | '')}
              >
                <option value="">Move to stage</option>
                {Object.values(PIPELINE_STAGES).map((stage) => (
                  <option key={stage.stage} value={stage.stage}>
                    {stage.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={bulkNote}
                onChange={(event) => setBulkNote(event.target.value)}
                placeholder="Optional bulk note"
              />
              <button
                className="primary-button"
                onClick={() => bulkStageMutation.mutate()}
                disabled={!selectedBulkStage || bulkStageMutation.isPending}
              >
                {bulkStageMutation.isPending ? 'Updating…' : 'Update stage'}
              </button>
            </div>
            <div className="bulk-form" style={{ marginTop: '12px' }}>
              <select
                value={selectedBulkConsultant}
                onChange={(event) => setSelectedBulkConsultant(event.target.value)}
              >
                <option value="">Assign consultant</option>
                {consultants?.map((consultant) => (
                  <option key={consultant._id} value={consultant._id}>
                    {consultant.firstName} {consultant.lastName}
                  </option>
                ))}
              </select>
              <button
                className="primary-button"
                onClick={() => bulkAssignMutation.mutate()}
                disabled={!selectedBulkConsultant || bulkAssignMutation.isPending}
              >
                {bulkAssignMutation.isPending ? 'Assigning…' : 'Assign consultant'}
              </button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="empty-state">Loading leads...</div>
        ) : isError ? (
          <div className="empty-state">Unable to load leads. Please refresh the page.</div>
        ) : !leads?.length ? (
          <div className="empty-state">No leads match your search. Try a different query.</div>
        ) : (
          <div className="lead-table-wrapper">
            <table className="lead-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all leads"
                    />
                  </th>
                  <th>Lead</th>
                  <th>Phone</th>
                  <th>Stage</th>
                  <th>Consultant</th>
                  <th>Source</th>
                  <th>Priority</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => {
                  const stageMeta = PIPELINE_STAGES[lead.stage as LeadStage];
                  return (
                    <tr key={lead._id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedLeadIds.includes(lead._id)}
                          onChange={() => handleRowSelect(lead._id)}
                          aria-label={`Select lead ${lead.firstName} ${lead.lastName}`}
                        />
                      </td>
                      <td>
                        <div className="lead-name-cell">
                          <strong>{lead.firstName} {lead.lastName}</strong>
                          <span>{lead.email || 'No email provided'}</span>
                        </div>
                      </td>
                      <td>{lead.phone}</td>
                      <td>
                        <span className="stage-badge" style={{ backgroundColor: `${stageMeta.color}22`, color: stageMeta.color }}>
                          {stageMeta.label}
                        </span>
                      </td>
                      <td>{lead.consultantId ? consultantMap[lead.consultantId] ?? lead.consultantId : 'Unassigned'}</td>
                      <td>{lead.source}</td>
                      <td>{lead.priority === 2 ? 'Urgent' : lead.priority === 1 ? 'High' : 'Normal'}</td>
                      <td>{new Date(lead.createdAt).toLocaleDateString()}</td>
                      <td>
                        <button className="link-button" onClick={() => navigate(`/leads/${lead._id}`)}>
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.pages > 1 && (
          <div className="pagination-row">
            <button disabled={page === 1} onClick={() => setPage((prev) => Math.max(prev - 1, 1))}>
              Previous
            </button>
            <span>
              Page {page} of {meta.pages}
            </span>
            <button disabled={page === meta.pages} onClick={() => setPage((prev) => Math.min(prev + 1, meta.pages))}>
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
