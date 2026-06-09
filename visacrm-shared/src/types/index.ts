import {
  SystemRole,
  LeadStage,
  LeadSource,
  DocumentStatus,
  PaymentStatus,
  PaymentMethod,
  PaymentCurrency,
  SubscriptionPlan,
  SubscriptionStatus,
  NotificationType,
  NotificationChannel,
  MessageType,
} from '../enums/index.js';

// ---- Common Types ----
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: Record<string, any>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export type SortOrder = 'asc' | 'desc';

// ---- Tenant ----
export interface ITenant {
  _id: string;
  name: string;
  slug: string;
  domain?: string;
  logoUrl?: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  country: string;
  timezone: string;
  isActive: boolean;
  subscriptionPlan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt?: string;
  subscriptionStartDate?: string;
  subscriptionEndDate?: string;
  maxStaff: number;
  maxLeads: number;
  maxStorageGB: number;
  storageUsedBytes: number;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  createdAt: string;
  updatedAt: string;
}

export type TenantResponse = ITenant;

// ---- User ----
export interface IUser {
  _id: string;
  tenantId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  avatarUrl?: string;
  role: SystemRole;
  isActive: boolean;
  lastLoginAt?: string;
  cnic?: string;
  passportNumber?: string;
  dateOfBirth?: string;
  nationality?: string;
  createdAt: string;
  updatedAt: string;
}

export type UserResponse = IUser;

// ---- Auth ----
export interface TokenPayload {
  sub: string; // userId
  tenantId: string;
  email: string;
  role: SystemRole;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: UserResponse;
  tenant?: TenantResponse;
}

// ---- Lead ----
export interface StageHistoryEntry {
  _id?: string;
  fromStage: LeadStage;
  toStage: LeadStage;
  changedById: string;
  note?: string;
  changedAt: string;
}

export interface ILead {
  _id: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone: string;
  whatsappNumber?: string;
  cnic?: string;
  passportNumber?: string;
  dateOfBirth?: string;
  nationality?: string;
  city?: string;
  stage: LeadStage;
  stageChangedAt: string;
  source: LeadSource;
  sourceDetails?: string;
  destinationCountry?: string;
  visaTypeId?: string;
  consultantId?: string;
  createdById: string;
  priority: number; // 0=normal, 1=high, 2=urgent
  notes?: string;
  tags: string[];
  isConverted: boolean;
  convertedToApplicationId?: string;
  stageHistory: StageHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export type LeadResponse = ILead;

export interface LeadNote {
  _id: string;
  tenantId: string;
  leadId: string;
  authorId: string;
  authorName?: string;
  content: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---- Visa Types & Checklists ----
export interface ChecklistItem {
  _id?: string;
  documentName: string;
  description?: string;
  isRequired: boolean;
  sortOrder: number;
}

export interface ITenantVisaType {
  _id: string;
  tenantId: string;
  name: string;
  country: string;
  category: string;
  description?: string;
  processingTimeDays?: number;
  defaultServiceFee?: number;
  currency: PaymentCurrency;
  isActive: boolean;
  documentChecklist: ChecklistItem[];
  createdAt: string;
  updatedAt: string;
}

// ---- Visa Application ----
export interface ApplicationStageEntry {
  _id?: string;
  fromStage: LeadStage;
  toStage: LeadStage;
  changedById: string;
  note?: string;
  changedAt: string;
}

export interface IVisaApplication {
  _id: string;
  tenantId: string;
  applicationNumber: string;
  applicantId: string;
  applicantName?: string;
  consultantId: string;
  consultantName?: string;
  destinationCountry: string;
  visaTypeId?: string;
  visaTypeName?: string;
  stage: LeadStage;
  stageChangedAt: string;
  plannedTravelDate?: string;
  returnDate?: string;
  purpose?: string;
  serviceFee: number;
  currency: PaymentCurrency;
  submissionDate?: string;
  decisionDate?: string;
  visaNumber?: string;
  rejectionReason?: string;
  leadId?: string;
  notes?: string;
  stageHistory: ApplicationStageEntry[];
  createdAt: string;
  updatedAt: string;
}

export type ApplicationResponse = IVisaApplication;

// ---- Document ----
export interface DocumentReviewEntry {
  _id?: string;
  reviewerId: string;
  reviewerName?: string;
  status: DocumentStatus;
  comments?: string;
  reviewedAt: string;
}

export interface IDocument {
  _id: string;
  tenantId: string;
  applicationId: string;
  fileName: string;
  fileKey: string;
  fileSize: number;
  mimeType: string;
  documentType: string;
  documentLabel: string;
  status: DocumentStatus;
  version: number;
  parentDocumentId?: string;
  expiryDate?: string;
  expiryAlertSent: boolean;
  uploadedById: string;
  uploadedByName?: string;
  uploadedAt: string;
  reviews: DocumentReviewEntry[];
  createdAt: string;
  updatedAt: string;
}

export type DocumentResponse = IDocument;

// ---- Payment & Invoice ----
export interface InvoiceLineItem {
  _id?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface IInvoice {
  _id: string;
  tenantId: string;
  applicationId: string;
  invoiceNumber: string;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  currency: PaymentCurrency;
  status: PaymentStatus;
  dueDate: string;
  pdfFileKey?: string;
  lastReminderSentAt?: string;
  reminderCount: number;
  notes?: string;
  lineItems: InvoiceLineItem[];
  createdAt: string;
  updatedAt: string;
}

export type InvoiceResponse = IInvoice;

export interface IPayment {
  _id: string;
  tenantId: string;
  invoiceId: string;
  applicationId: string;
  amount: number;
  currency: PaymentCurrency;
  method: PaymentMethod;
  status: PaymentStatus;
  gatewayTransactionId?: string;
  gatewayResponse?: Record<string, any>;
  referenceNumber?: string;
  receivedById?: string;
  paidAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentResponse = IPayment;

// ---- Chat & Communication ----
export interface ChatParticipant {
  userId: string;
  userName?: string;
  userRole?: SystemRole;
  avatarUrl?: string;
  lastReadAt?: string;
  joinedAt: string;
}

export interface IChatRoom {
  _id: string;
  tenantId: string;
  applicationId?: string;
  name?: string;
  isActive: boolean;
  participants: ChatParticipant[];
  lastMessageAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IChatMessage {
  _id: string;
  chatRoomId: string;
  senderId: string;
  senderName?: string;
  senderRole?: SystemRole;
  type: MessageType;
  content: string;
  fileKey?: string;
  fileName?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CallLog {
  _id: string;
  tenantId: string;
  leadId?: string;
  callerId: string;
  callerName?: string;
  contactName: string;
  contactPhone: string;
  direction: 'inbound' | 'outbound';
  duration?: number; // seconds
  outcome?: 'answered' | 'no_answer' | 'busy' | 'voicemail';
  summary?: string;
  scheduledFollowUp?: string;
  createdAt: string;
  updatedAt: string;
}

// ---- Notification ----
export interface INotification {
  _id: string;
  tenantId: string;
  userId: string;
  type: NotificationType;
  channel: NotificationChannel;
  title: string;
  message: string;
  data?: Record<string, any>;
  isRead: boolean;
  readAt?: string;
  scheduledFor?: string;
  sentAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ---- Analytics ----
export interface DashboardStats {
  totalLeads: {
    count: number;
    trendPercentage: number;
  };
  activeApplications: {
    count: number;
    trendPercentage: number;
  };
  monthlyRevenue: {
    amount: number;
    trendPercentage: number;
  };
  approvalRate: {
    rate: number;
    trendPercentage: number;
  };
  recentActivities: Array<{
    id: string;
    userId: string;
    userName: string;
    action: string;
    entityType: string;
    entityId: string;
    description: string;
    timestamp: string;
  }>;
}

export interface PipelineData {
  stage: LeadStage;
  label: string;
  count: number;
  value: number;
}
