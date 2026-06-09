import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CallLogDocument = HydratedDocument<CallLog>;

@Schema({ timestamps: true, collection: 'call_logs' })
export class CallLog {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, index: true })
  leadId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  callerId: Types.ObjectId;

  @Prop({ required: true })
  contactName: string;

  @Prop({ required: true })
  contactPhone: string;

  @Prop({ required: true, enum: ['inbound', 'outbound'] })
  direction: string;

  @Prop()
  duration?: number; // seconds

  @Prop({ enum: ['answered', 'no_answer', 'busy', 'voicemail'] })
  outcome?: string;

  @Prop()
  summary?: string;

  @Prop()
  scheduledFollowUp?: Date;
}

export const CallLogSchema = SchemaFactory.createForClass(CallLog);

// Indexes
CallLogSchema.index({ tenantId: 1, leadId: 1 });
CallLogSchema.index({ tenantId: 1, callerId: 1 });
