import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { PaymentCurrency, PaymentMethod, PaymentStatus } from '@visacrm/shared';

export type PaymentDocument = HydratedDocument<Payment>;

@Schema({ timestamps: true, collection: 'payments' })
export class Payment {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  invoiceId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  applicationId: Types.ObjectId;

  @Prop({ required: true })
  amount: number;

  @Prop({ type: String, enum: PaymentCurrency, default: PaymentCurrency.PKR })
  currency: PaymentCurrency;

  @Prop({ type: String, enum: PaymentMethod, required: true })
  method: PaymentMethod;

  @Prop({ type: String, enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  // ---- Gateway ----
  @Prop()
  gatewayTransactionId?: string;

  @Prop({ type: Object })
  gatewayResponse?: Record<string, any>;

  // ---- Manual ----
  @Prop()
  referenceNumber?: string;

  @Prop({ type: Types.ObjectId })
  receivedById?: Types.ObjectId;

  @Prop()
  paidAt?: Date;

  @Prop()
  notes?: string;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);

// Indexes
PaymentSchema.index({ tenantId: 1, status: 1 });
PaymentSchema.index({ tenantId: 1, method: 1 });
PaymentSchema.index({ gatewayTransactionId: 1 }, { unique: true, sparse: true });
