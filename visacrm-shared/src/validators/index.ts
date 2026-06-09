import { z } from 'zod';
import { LeadSource, LeadStage, PaymentMethod, PaymentCurrency, SystemRole, DocumentStatus } from '../enums/index.js';

// ---- Auth Validators ----
export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  tenantName: z.string().trim().min(2, 'Business name must be at least 2 characters'),
  slug: z.string().trim().min(2, 'Subdomain slug must be at least 2 characters')
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens')
    .refine(val => !['admin', 'api', 'app', 'www', 'mail', 'support'].includes(val), {
      message: 'This subdomain is reserved',
    }),
  tenantEmail: z.string().trim().email('Please enter a valid business email'),
  tenantPhone: z.string().trim().optional(),
  ownerFirstName: z.string().trim().min(2, 'First name must be at least 2 characters'),
  ownerLastName: z.string().trim().min(2, 'Last name must be at least 2 characters'),
  ownerEmail: z.string().trim().email('Please enter a valid email address'),
  ownerPassword: z.string().min(6, 'Password must be at least 6 characters long'),
});

export type RegisterInput = z.infer<typeof registerSchema>;

// ---- Lead Validators ----
export const createLeadSchema = z.object({
  firstName: z.string().trim().min(2, 'First name must be at least 2 characters'),
  lastName: z.string().trim().min(2, 'Last name must be at least 2 characters'),
  email: z.string().trim().email('Please enter a valid email address').optional().or(z.literal('')),
  phone: z.string().trim().min(7, 'Phone number must be at least 7 digits'),
  whatsappNumber: z.string().trim().optional().or(z.literal('')),
  cnic: z.string().trim().regex(/^\d{5}-\d{7}-\d{1}$/, 'CNIC must match format 12345-1234567-1').optional().or(z.literal('')),
  passportNumber: z.string().trim().min(5, 'Passport number must be at least 5 characters').optional().or(z.literal('')),
  dateOfBirth: z.string().datetime().optional().or(z.literal('')),
  nationality: z.string().trim().optional(),
  city: z.string().trim().optional(),
  source: z.nativeEnum(LeadSource).default(LeadSource.OTHER),
  sourceDetails: z.string().trim().optional(),
  destinationCountry: z.string().trim().optional(),
  visaTypeId: z.string().trim().optional(),
  consultantId: z.string().trim().optional(),
  priority: z.number().int().min(0).max(2).default(0),
  notes: z.string().trim().optional(),
  tags: z.array(z.string()).default([]),
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;

export const updateLeadSchema = createLeadSchema.partial().extend({
  stage: z.nativeEnum(LeadStage).optional(),
});

export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;

export const leadNoteSchema = z.object({
  content: z.string().trim().min(1, 'Note content cannot be empty'),
  isPinned: z.boolean().default(false),
});

export type LeadNoteInput = z.infer<typeof leadNoteSchema>;

export const createApplicationSchema = z.object({
  consultantId: z.string().trim().optional(),
  visaTypeId: z.string().trim().optional(),
  plannedTravelDate: z.string().datetime().optional().or(z.literal('')),
  purpose: z.string().trim().optional(),
  serviceFee: z.number().nonnegative().default(0),
  currency: z.nativeEnum(PaymentCurrency).default(PaymentCurrency.PKR),
  notes: z.string().trim().optional(),
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;

export const bulkAssignConsultantSchema = z.object({
  leadIds: z.array(z.string().min(1)).min(1),
  consultantId: z.string().trim().min(1),
});

export type BulkAssignConsultantInput = z.infer<typeof bulkAssignConsultantSchema>;

// ---- Document Validators ----
export const createDocumentSchema = z.object({
  applicationId: z.string().trim().min(1, 'Application ID is required'),
  fileName: z.string().trim().min(1, 'File name is required'),
  fileSize: z.coerce.number().positive('File size must be positive'),
  mimeType: z.string().trim().min(1, 'MIME type is required'),
  documentType: z.string().trim().min(1, 'Document type key is required'),
  documentLabel: z.string().trim().min(1, 'Document label is required'),
  expiryDate: z.string().datetime().optional().or(z.literal('')),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;

export const reviewDocumentSchema = z.object({
  status: z.nativeEnum(DocumentStatus).refine(val => val !== DocumentStatus.UPLOADED, {
    message: 'Review status must be Approved, Rejected, or Re-upload Requested',
  }),
  comments: z.string().trim().optional(),
});

export type ReviewDocumentInput = z.infer<typeof reviewDocumentSchema>;

// ---- Payment & Invoice Validators ----
export const invoiceLineItemSchema = z.object({
  description: z.string().trim().min(1, 'Description is required'),
  quantity: z.number().int().positive().default(1),
  unitPrice: z.number().nonnegative(),
});

export const createInvoiceSchema = z.object({
  applicationId: z.string().trim().min(1, 'Application ID is required'),
  dueDate: z.string().datetime('Due date must be a valid ISO datetime string'),
  notes: z.string().trim().optional(),
  lineItems: z.array(invoiceLineItemSchema).min(1, 'Invoice must have at least one line item'),
  currency: z.nativeEnum(PaymentCurrency).default(PaymentCurrency.PKR),
  discountAmount: z.number().nonnegative().default(0),
  taxAmount: z.number().nonnegative().default(0),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

export const createManualPaymentSchema = z.object({
  invoiceId: z.string().trim().min(1, 'Invoice ID is required'),
  amount: z.number().positive('Payment amount must be greater than zero'),
  method: z.nativeEnum(PaymentMethod),
  referenceNumber: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  paidAt: z.string().datetime().optional(),
});

export type CreateManualPaymentInput = z.infer<typeof createManualPaymentSchema>;
