import { LeadStage } from '../enums/index.js';

export const COUNTRIES = [
  { code: 'PK', name: 'Pakistan' },
  { code: 'CA', name: 'Canada' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'AU', name: 'Australia' },
  { code: 'US', name: 'United States' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'DE', name: 'Germany' },
  { code: 'SA', name: 'Saudi Arabia' },
  { code: 'MY', name: 'Malaysia' },
  { code: 'TR', name: 'Turkey' },
] as const;

export const VISA_CATEGORIES = [
  { id: 'study', label: 'Study Visa', description: 'Student admission & visa processing' },
  { id: 'work', label: 'Work Visa', description: 'Employment permits & sponsorship applications' },
  { id: 'tourist', label: 'Tourist / Visit Visa', description: 'Leisure or family visit visa' },
  { id: 'family', label: 'Family / Spouse Union', description: 'Sponsoring family members' },
  { id: 'pr', label: 'Permanent Residency', description: 'Express Entry or direct PR pathways' },
  { id: 'business', label: 'Business / Investor', description: 'Business setup or investment visas' },
] as const;

export interface PipelineStageConfig {
  stage: LeadStage;
  label: string;
  color: string;
  description: string;
}

export const PIPELINE_STAGES: Record<LeadStage, PipelineStageConfig> = {
  [LeadStage.NEW_LEAD]: {
    stage: LeadStage.NEW_LEAD,
    label: 'New Lead',
    color: '#3B82F6', // Blue
    description: 'Newly acquired lead awaiting initial contact',
  },
  [LeadStage.CONTACTED]: {
    stage: LeadStage.CONTACTED,
    label: 'Contacted',
    color: '#8B5CF6', // Purple
    description: 'Initial contact made (call, WhatsApp, or email)',
  },
  [LeadStage.INTERESTED]: {
    stage: LeadStage.INTERESTED,
    label: 'Interested / Qualified',
    color: '#10B981', // Emerald
    description: 'Lead is interested and qualified for visa consultation',
  },
  [LeadStage.DOCUMENTS_PENDING]: {
    stage: LeadStage.DOCUMENTS_PENDING,
    label: 'Documents Pending',
    color: '#F59E0B', // Amber
    description: 'Awaiting document submissions from the client',
  },
  [LeadStage.DOCUMENTS_SUBMITTED]: {
    stage: LeadStage.DOCUMENTS_SUBMITTED,
    label: 'Documents Submitted',
    color: '#06B6D4', // Cyan
    description: 'All required documents submitted by client, under staff review',
  },
  [LeadStage.UNDER_REVIEW]: {
    stage: LeadStage.UNDER_REVIEW,
    label: 'Under Review',
    color: '#6366F1', // Indigo
    description: 'Visa application submitted to embassy/authority and is under review',
  },
  [LeadStage.APPROVED]: {
    stage: LeadStage.APPROVED,
    label: 'Approved',
    color: '#22C55E', // Green
    description: 'Visa successfully approved',
  },
  [LeadStage.REJECTED]: {
    stage: LeadStage.REJECTED,
    label: 'Rejected',
    color: '#EF4444', // Red
    description: 'Visa application was rejected by the authorities',
  },
  [LeadStage.WITHDRAWN]: {
    stage: LeadStage.WITHDRAWN,
    label: 'Withdrawn / Lost',
    color: '#6B7280', // Gray
    description: 'Client withdrew or lead was marked as lost/unresponsive',
  },
};

export const ALLOWED_STAGE_TRANSITIONS: Record<LeadStage, LeadStage[]> = {
  [LeadStage.NEW_LEAD]: [LeadStage.CONTACTED, LeadStage.WITHDRAWN],
  [LeadStage.CONTACTED]: [LeadStage.INTERESTED, LeadStage.WITHDRAWN],
  [LeadStage.INTERESTED]: [LeadStage.DOCUMENTS_PENDING, LeadStage.WITHDRAWN],
  [LeadStage.DOCUMENTS_PENDING]: [LeadStage.DOCUMENTS_SUBMITTED, LeadStage.WITHDRAWN],
  [LeadStage.DOCUMENTS_SUBMITTED]: [LeadStage.UNDER_REVIEW, LeadStage.WITHDRAWN],
  [LeadStage.UNDER_REVIEW]: [LeadStage.APPROVED, LeadStage.REJECTED, LeadStage.WITHDRAWN],
  [LeadStage.APPROVED]: [],
  [LeadStage.REJECTED]: [],
  [LeadStage.WITHDRAWN]: [],
};
