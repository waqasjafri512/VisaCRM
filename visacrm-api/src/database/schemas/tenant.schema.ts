import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { SubscriptionPlan, SubscriptionStatus } from '@visacrm/shared';

export type TenantDocument = HydratedDocument<Tenant>;

@Schema({ timestamps: true, collection: 'tenants' })
export class Tenant {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ unique: true, sparse: true })
  domain?: string;

  @Prop()
  logoUrl?: string;

  @Prop({ required: true })
  email: string;

  @Prop()
  phone?: string;

  @Prop()
  address?: string;

  @Prop()
  city?: string;

  @Prop({ default: 'PK' })
  country: string;

  @Prop({ default: 'Asia/Karachi' })
  timezone: string;

  @Prop({ default: true })
  isActive: boolean;

  // ---- Subscription ----
  @Prop({ type: String, enum: SubscriptionPlan, default: SubscriptionPlan.STARTER })
  subscriptionPlan: SubscriptionPlan;

  @Prop({ type: String, enum: SubscriptionStatus, default: SubscriptionStatus.TRIAL })
  subscriptionStatus: SubscriptionStatus;

  @Prop()
  trialEndsAt?: Date;

  @Prop()
  subscriptionStartDate?: Date;

  @Prop()
  subscriptionEndDate?: Date;

  @Prop({ default: 2 })
  maxStaff: number;

  @Prop({ default: 50 })
  maxLeads: number;

  @Prop({ default: 5 })
  maxStorageGB: number;

  @Prop({ default: 0 })
  storageUsedBytes: number;

  // ---- Billing ----
  @Prop()
  stripeCustomerId?: string;

  @Prop()
  stripeSubscriptionId?: string;
}

export const TenantSchema = SchemaFactory.createForClass(Tenant);

// Indexes
TenantSchema.index({ isActive: 1 });
TenantSchema.index({ subscriptionStatus: 1 });
