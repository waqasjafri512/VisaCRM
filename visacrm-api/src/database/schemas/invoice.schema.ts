import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { PaymentStatus, PaymentCurrency } from '@visacrm/shared';

export type InvoiceDocument = HydratedDocument<Invoice>;

@Schema({ _id: true, timestamps: false })
export class InvoiceLineItem {
  @Prop({ required: true })
  description: string;

  @Prop({ default: 1 })
  quantity: number;

  @Prop({ required: true })
  unitPrice: number;

  @Prop({ required: true })
  totalPrice: number;
}

export const InvoiceLineItemSchema = SchemaFactory.createForClass(InvoiceLineItem);

@Schema({ timestamps: true, collection: 'invoices' })
export class Invoice {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  applicationId: Types.ObjectId;

  @Prop({ required: true })
  invoiceNumber: string;

  // ---- Amounts ----
  @Prop({ required: true })
  subtotal: number;

  @Prop({ default: 0 })
  taxAmount: number;

  @Prop({ default: 0 })
  discountAmount: number;

  @Prop({ required: true })
  totalAmount: number;

  @Prop({ default: 0 })
  paidAmount: number;

  @Prop({ type: String, enum: PaymentCurrency, default: PaymentCurrency.PKR })
  currency: PaymentCurrency;

  // ---- Status ----
  @Prop({ type: String, enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Prop({ required: true })
  dueDate: Date;

  // ---- PDF ----
  @Prop()
  pdfFileKey?: string;

  // ---- Reminders ----
  @Prop()
  lastReminderSentAt?: Date;

  @Prop({ default: 0 })
  reminderCount: number;

  @Prop()
  notes?: string;

  // ---- Embedded: Line Items ----
  @Prop({ type: [InvoiceLineItemSchema], default: [] })
  lineItems: InvoiceLineItem[];
}

export const InvoiceSchema = SchemaFactory.createForClass(Invoice);

// Indexes
InvoiceSchema.index({ tenantId: 1, invoiceNumber: 1 }, { unique: true });
InvoiceSchema.index({ tenantId: 1, status: 1 });
InvoiceSchema.index({ tenantId: 1, dueDate: 1 });
