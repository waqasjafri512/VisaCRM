import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type LeadNoteDocument = HydratedDocument<LeadNote>;

@Schema({ timestamps: true, collection: 'lead_notes' })
export class LeadNote {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  leadId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  authorId: Types.ObjectId;

  @Prop({ required: true })
  content: string;

  @Prop({ default: false })
  isPinned: boolean;
}

export const LeadNoteSchema = SchemaFactory.createForClass(LeadNote);
