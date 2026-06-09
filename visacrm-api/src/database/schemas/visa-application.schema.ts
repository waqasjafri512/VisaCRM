import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { LeadStage, PaymentCurrency } from '@visacrm/shared';

export type VisaApplicationDocument = HydratedDocument<VisaApplication>;

@Schema({ _id: true, timestamps: false })
export class ApplicationStageEntry {
  @Prop({ type: String, enum: LeadStage, required: true })
  fromStage: LeadStage;

  @Prop({ type: String, enum: LeadStage, required: true })
  toStage: LeadStage;

  @Prop({ type: Types.ObjectId, required: true })
  changedById: Types.ObjectId;

  @Prop()
  note?: string;

  @Prop({ default: () => new Date() })
  changedAt: Date;
}

export const ApplicationStageEntrySchema = SchemaFactory.createForClass(ApplicationStageEntry);

@Schema({ timestamps: true, collection: 'visa_applications' })
export class VisaApplication {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ required: true })
  applicationNumber: string;

  @Prop({ type: Types.ObjectId, required: true })
  applicantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  consultantId: Types.ObjectId;

  // ---- Visa Details ----
  @Prop({ required: true })
  destinationCountry: string;

  @Prop({ type: Types.ObjectId })
  visaTypeId?: Types.ObjectId;

  @Prop({ type: String, enum: LeadStage, default: LeadStage.DOCUMENTS_PENDING })
  stage: LeadStage;

  @Prop({ default: () => new Date() })
  stageChangedAt: Date;

  // ---- Travel Info ----
  @Prop()
  plannedTravelDate?: Date;

  @Prop()
  returnDate?: Date;

  @Prop()
  purpose?: string;

  // ---- Financials ----
  @Prop({ type: Number, default: 0 })
  serviceFee: number;

  @Prop({ type: String, enum: PaymentCurrency, default: PaymentCurrency.PKR })
  currency: PaymentCurrency;

  // ---- Outcome ----
  @Prop()
  submissionDate?: Date;

  @Prop()
  decisionDate?: Date;

  @Prop()
  visaNumber?: string;

  @Prop()
  rejectionReason?: string;

  // ---- Lead Conversion ----
  @Prop({ type: Types.ObjectId })
  leadId?: Types.ObjectId;

  @Prop()
  notes?: string;

  // ---- Embedded: Stage History ----
  @Prop({ type: [ApplicationStageEntrySchema], default: [] })
  stageHistory: ApplicationStageEntry[];
}

export const VisaApplicationSchema = SchemaFactory.createForClass(VisaApplication);

// Indexes
VisaApplicationSchema.index({ tenantId: 1, applicationNumber: 1 }, { unique: true });
VisaApplicationSchema.index({ tenantId: 1, stage: 1 });
VisaApplicationSchema.index({ tenantId: 1, applicantId: 1 });
VisaApplicationSchema.index({ tenantId: 1, consultantId: 1 });
VisaApplicationSchema.index({ tenantId: 1, createdAt: -1 });
