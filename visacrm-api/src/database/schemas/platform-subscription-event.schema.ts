import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { SubscriptionPlan, PaymentCurrency } from '@visacrm/shared';

export type PlatformSubscriptionEventDocument = HydratedDocument<PlatformSubscriptionEvent>;

@Schema({ timestamps: true, collection: 'platform_subscription_events' })
export class PlatformSubscriptionEvent {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ required: true })
  event: string; // "plan_upgraded", "payment_failed", etc.

  @Prop()
  provider?: string; // e.g. 'stripe', 'jazzcash'

  @Prop()
  providerEventId?: string; // provider's event id for idempotency

  @Prop({ type: String, enum: SubscriptionPlan })
  fromPlan?: SubscriptionPlan;

  @Prop({ type: String, enum: SubscriptionPlan })
  toPlan?: SubscriptionPlan;

  @Prop()
  amount?: number;

  @Prop({ type: String, enum: PaymentCurrency })
  currency?: PaymentCurrency;

  @Prop({ type: Object })
  metadata?: Record<string, any>;
}

export const PlatformSubscriptionEventSchema = SchemaFactory.createForClass(PlatformSubscriptionEvent);

// Ensure provider + providerEventId are unique when present to deduplicate webhook events
PlatformSubscriptionEventSchema.index({ provider: 1, providerEventId: 1 }, { unique: true, sparse: true });
