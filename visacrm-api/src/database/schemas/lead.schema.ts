import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { LeadStage, LeadSource } from '@visacrm/shared';

export type LeadDocument = HydratedDocument<Lead>;

// Embedded sub-document for stage history
@Schema({ _id: true, timestamps: false })
export class StageHistoryEntry {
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

export const StageHistoryEntrySchema = SchemaFactory.createForClass(StageHistoryEntry);

@Schema({ timestamps: true, collection: 'leads' })
export class Lead {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  // ---- Personal Info ----
  @Prop({ required: true })
  firstName: string;

  @Prop({ required: true })
  lastName: string;

  @Prop()
  email?: string;

  @Prop({ required: true })
  phone: string;

  @Prop()
  whatsappNumber?: string;

  @Prop()
  cnic?: string;

  @Prop()
  passportNumber?: string;

  @Prop()
  dateOfBirth?: Date;

  @Prop({ default: 'Pakistani' })
  nationality?: string;

  @Prop()
  city?: string;

  // ---- Pipeline ----
  @Prop({ type: String, enum: LeadStage, default: LeadStage.NEW_LEAD })
  stage: LeadStage;

  @Prop({ default: () => new Date() })
  stageChangedAt: Date;

  @Prop({ type: String, enum: LeadSource, default: LeadSource.OTHER })
  source: LeadSource;

  @Prop()
  sourceDetails?: string;

  // ---- Visa Interest ----
  @Prop()
  destinationCountry?: string;

  @Prop({ type: Types.ObjectId })
  visaTypeId?: Types.ObjectId;

  // ---- Assignment ----
  @Prop({ type: Types.ObjectId })
  consultantId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  createdById: Types.ObjectId;

  // ---- Metadata ----
  @Prop({ default: 0 })
  priority: number;

  @Prop()
  notes?: string;

  @Prop({ type: [String], default: [] })
  tags: string[];

  // ---- Conversion ----
  @Prop({ default: false })
  isConverted: boolean;

  @Prop({ type: Types.ObjectId })
  convertedToApplicationId?: Types.ObjectId;

  // ---- Embedded: Stage History ----
  @Prop({ type: [StageHistoryEntrySchema], default: [] })
  stageHistory: StageHistoryEntry[];
}

export const LeadSchema = SchemaFactory.createForClass(Lead);

// Indexes
LeadSchema.index({ tenantId: 1, stage: 1 });
LeadSchema.index({ tenantId: 1, consultantId: 1 });
LeadSchema.index({ tenantId: 1, source: 1 });
LeadSchema.index({ tenantId: 1, createdAt: -1 });
LeadSchema.index(
  { tenantId: 1, firstName: 'text', lastName: 'text', phone: 'text', email: 'text' },
  { name: 'lead_text_search' },
);
