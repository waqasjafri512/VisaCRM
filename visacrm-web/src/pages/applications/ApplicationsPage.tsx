import { FormEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { ApplicationResponse, LeadStage, PIPELINE_STAGES, UserResponse } from '@visacrm/shared';
import '../leads/LeadsPage.css';

const fetchApplications = async ({ queryKey }: { queryKey: any }) => {
  const [_key, params] = queryKey;
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', params.page.toString());
  if (params.limit) searchParams.set('limit', params.limit.toString());
  if (params.search) searchParams.set('search', params.search);
  if (params.stage) searchParams.set('stage', params.stage);
  if (params.consultantId) searchParams.set('consultantId', params.consultantId);

  const response = await api.get(`/applications?${searchParams.toString()}`);
  return response.data;
};

export function ApplicationsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<LeadStage | ''>('');
  const [consultantFilter, setConsultantFilter] = useState('');
  const [page, setPage] = useState(1);

  const { data: consultants } = useQuery<UserResponse[]>({
    queryKey: ['consultants'],
    queryFn: async () => {
      const response = await api.get('/leads/consultants');
      return response.data;
    }
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['applications', { page, limit: 12, search, stage: stageFilter, consultantId: consultantFilter }],
    queryFn: fetchApplications,
    placeholderData: keepPreviousData,
  });

  const applications = useMemo(() => data?.data as ApplicationResponse[] | undefined, [data]);
  const meta = data?.meta;
  const consultantMap = useMemo(() => {
    const map: Record<string, string> = {};
    consultants?.forEach((consultant) => {
      map[consultant._id] = `${consultant.firstName} ${consultant.lastName}`;
    });
    return map;
  }, [consultants]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
  };

  return (
    <div className="leads-page animate-slide-up">
      <div className="page-header">
        <div>
          <h1>Applications</h1>
          <p>Review converted visa applications and monitor application progress.</p>
        </div>
      </div>

      <div className="table-card">
        <div className="table-card-header">
          <div>
            <h2>Converted applications</h2>
            <p>Track converted leads as active visa applications.</p>
          </div>
        </div>

        <form className="search-form" onSubmit={handleSearch}>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search application number or purpose"
            aria-label="Search applications"
          />
          <select value={stageFilter} onChange={(event) => setStageFilter(event.target.value as LeadStage | '')}>
            <option value="">All stages</option>
            {Object.values(PIPELINE_STAGES).map((stage) => (
              <option key={stage.stage} value={stage.stage}>
                {stage.label}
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

        {isLoading ? (
          <div className="empty-state">Loading applications...</div>
        ) : isError ? (
          <div className="empty-state">Unable to load applications. Please refresh.</div>
        ) : !applications?.length ? (
          <div className="empty-state">No applications match your search. Try a different query.</div>
        ) : (
          <div className="lead-table-wrapper">
            <table className="lead-table">
              <thead>
                <tr>
                  <th>Application</th>
                  <th>Stage</th>
                  <th>Consultant</th>
                  <th>Destination</th>
                  <th>Fee</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {applications.map((application) => {
                  const stageMeta = PIPELINE_STAGES[application.stage as LeadStage];
                  return (
                    <tr key={application._id}>
                      <td>
                        <div className="lead-name-cell">
                          <strong>{application.applicationNumber}</strong>
                          <span>{application.purpose || 'No purpose provided'}</span>
                        </div>
                      </td>
                      <td>
                        <span className="stage-badge" style={{ backgroundColor: `${stageMeta.color}22`, color: stageMeta.color }}>
                          {stageMeta.label}
                        </span>
                      </td>
                      <td>{application.consultantId ? consultantMap[application.consultantId] ?? application.consultantId : 'Unassigned'}</td>
                      <td>{application.destinationCountry || 'N/A'}</td>
                      <td>{application.serviceFee.toLocaleString()} {application.currency}</td>
                      <td>{new Date(application.createdAt).toLocaleDateString()}</td>
                      <td>
                        <button className="link-button" onClick={() => navigate(`/applications/${application._id}`)}>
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
