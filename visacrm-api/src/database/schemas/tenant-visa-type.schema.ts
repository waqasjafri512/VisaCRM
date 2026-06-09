import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { PaymentCurrency } from '@visacrm/shared';

export type TenantVisaTypeDocument = HydratedDocument<TenantVisaType>;

@Schema({ _id: true, timestamps: false })
export class ChecklistItem {
  @Prop({ required: true })
  documentName: string;

  @Prop()
  description?: string;

  @Prop({ default: true })
  isRequired: boolean;

  @Prop({ default: 0 })
  sortOrder: number;
}

export const ChecklistItemSchema = SchemaFactory.createForClass(ChecklistItem);

@Schema({ timestamps: true, collection: 'tenant_visa_types' })
export class TenantVisaType {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  country: string;

  @Prop({ required: true })
  category: string;

  @Prop()
  description?: string;

  @Prop()
  processingTimeDays?: number;

  @Prop()
  defaultServiceFee?: number;

  @Prop({ type: String, enum: PaymentCurrency, default: PaymentCurrency.PKR })
  currency: PaymentCurrency;

  @Prop({ default: true })
  isActive: boolean;

  // ---- Embedded: Document Checklist Template ----
  @Prop({ type: [ChecklistItemSchema], default: [] })
  documentChecklist: ChecklistItem[];
}

export const TenantVisaTypeSchema = SchemaFactory.createForClass(TenantVisaType);

// Indexes
TenantVisaTypeSchema.index({ tenantId: 1, name: 1, country: 1 }, { unique: true });
