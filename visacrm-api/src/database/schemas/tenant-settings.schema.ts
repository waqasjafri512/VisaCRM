import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { PaymentCurrency } from '@visacrm/shared';

export type TenantSettingsDocument = HydratedDocument<TenantSettings>;

@Schema({ timestamps: true, collection: 'tenant_settings' })
export class TenantSettings {
  @Prop({ type: Types.ObjectId, required: true, unique: true })
  tenantId: Types.ObjectId;

  // ---- Branding ----
  @Prop({ default: '#2563EB' })
  primaryColor: string;

  @Prop({ default: '#7C3AED' })
  accentColor: string;

  // ---- Communication ----
  @Prop()
  whatsappApiToken?: string; // Encrypted at rest

  @Prop()
  whatsappPhoneNumberId?: string;

  @Prop({ default: false })
  enableWhatsappNotifications: boolean;

  @Prop({ default: true })
  enableEmailNotifications: boolean;

  @Prop({ default: false })
  enableSmsNotifications: boolean;

  // ---- Payment Credentials (ALL encrypted at rest) ----
  @Prop()
  jazzcashMerchantId?: string;

  @Prop()
  jazzcashPassword?: string;

  @Prop()
  jazzcashHashKey?: string;

  @Prop()
  easypaisaStoreId?: string;

  @Prop()
  easypaisaHashKey?: string;

  @Prop()
  stripeSecretKey?: string;

  @Prop()
  stripePublishableKey?: string;

  // ---- Business Settings ----
  @Prop({ type: String, enum: PaymentCurrency, default: PaymentCurrency.PKR })
  defaultCurrency: PaymentCurrency;

  @Prop({ default: 'INV' })
  invoicePrefix: string;

  @Prop({ default: 'APP' })
  applicationPrefix: string;

  @Prop({ default: 0 })
  taxRate: number;

  // ---- Working Hours ----
  @Prop({ type: [String], default: ['MON', 'TUE', 'WED', 'THU', 'FRI'] })
  workingDays: string[];

  @Prop({ default: '09:00' })
  workingHoursStart: string;

  @Prop({ default: '18:00' })
  workingHoursEnd: string;
}

export const TenantSettingsSchema = SchemaFactory.createForClass(TenantSettings);
