import { DragEvent, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/axios';
import { ALLOWED_STAGE_TRANSITIONS, ILead, LeadStage, PIPELINE_STAGES } from '@visacrm/shared';
import '../leads/LeadsPage.css';

export function PipelinePage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery<{ data: ILead[] }>({
    queryKey: ['pipelineLeads'],
    queryFn: async () => {
      const response = await api.get('/leads?limit=200');
      return response.data;
    }
  });

  const updateStageMutation = useMutation({
    mutationFn: async ({ leadId, stage }: { leadId: string; stage: LeadStage }) => {
      const response = await api.patch(`/leads/${leadId}/stage`, { stage });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['pipelineSummary'] });
      queryClient.invalidateQueries({ queryKey: ['pipelineLeads'] });
    },
  });

  const groupedLeads = useMemo(() => {
    const groups = new Map<LeadStage, ILead[]>();
    Object.values(PIPELINE_STAGES).forEach((stage) => groups.set(stage.stage, []));

    const leads = data?.data || [];
    leads.forEach((lead) => {
      const stageLeads = groups.get(lead.stage) ?? [];
      stageLeads.push(lead);
      groups.set(lead.stage, stageLeads);
    });

    return groups;
  }, [data]);

  const handleDragStart = (event: DragEvent<HTMLDivElement>, leadId: string, stage: LeadStage) => {
    event.dataTransfer.setData('text/plain', JSON.stringify({ leadId, stage }));
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>, targetStage: LeadStage) => {
    event.preventDefault();
    const payload = event.dataTransfer.getData('text/plain');
    if (!payload) return;

    try {
      const { leadId, stage: currentStage } = JSON.parse(payload) as { leadId: string; stage: LeadStage };
      if (!leadId || currentStage === targetStage) return;
      const allowed = ALLOWED_STAGE_TRANSITIONS[currentStage] || [];
      if (!allowed.includes(targetStage)) return;
      updateStageMutation.mutate({ leadId, stage: targetStage });
    } catch {
      return;
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  return (
    <div className="pipeline-page animate-slide-up">
      <div className="page-header">
        <div>
          <h1>Pipeline board</h1>
          <p>Visualize lead progress across stages and move cards to update status.</p>
        </div>
      </div>

      {isLoading ? (
        <div className="empty-state">Loading pipeline...</div>
      ) : isError ? (
        <div className="empty-state">Unable to load pipeline. Please refresh.</div>
      ) : (
        <div className="pipeline-grid">
          {Object.values(PIPELINE_STAGES).map((stage) => (
            <div
              key={stage.stage}
              className="pipeline-card"
              style={{ borderColor: stage.color }}
              onDragOver={handleDragOver}
              onDrop={(event) => handleDrop(event, stage.stage)}
            >
              <div className="pipeline-card-header" style={{ backgroundColor: `${stage.color}15` }}>
                <span className="pipeline-stage-dot" style={{ backgroundColor: stage.color }} />
                <div>
                  <h3>{stage.label}</h3>
                  <p>{stage.description}</p>
                </div>
              </div>

              <div className="pipeline-card-body">
                <span className="pipeline-count">{groupedLeads.get(stage.stage)?.length ?? 0}</span>
                <span>lead{(groupedLeads.get(stage.stage)?.length ?? 0) === 1 ? '' : 's'}</span>
              </div>

              <div className="pipeline-card-list">
                {groupedLeads.get(stage.stage)?.map((lead) => (
                  <div
                    key={lead._id}
                    className="pipeline-card-item"
                    draggable
                    onDragStart={(event) => handleDragStart(event, lead._id, lead.stage)}
                  >
                    <strong>{lead.firstName} {lead.lastName}</strong>
                    <span>{lead.source || 'No source'}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
