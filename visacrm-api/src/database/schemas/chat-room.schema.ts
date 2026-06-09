import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ChatRoomDocument = HydratedDocument<ChatRoom>;

@Schema({ _id: false, timestamps: false })
export class ChatParticipant {
  @Prop({ type: Types.ObjectId, required: true, ref: 'User' })
  userId: Types.ObjectId;

  @Prop()
  lastReadAt?: Date;

  @Prop({ default: Date.now })
  joinedAt: Date;
}

export const ChatParticipantSchema = SchemaFactory.createForClass(ChatParticipant);

@Schema({ timestamps: true, collection: 'chat_rooms' })
export class ChatRoom {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId })
  applicationId?: Types.ObjectId;

  @Prop()
  name?: string;

  @Prop({ default: true })
  isActive: boolean;

  // ---- Embedded: Participants (bounded, 2-5 per room) ----
  @Prop({ type: [ChatParticipantSchema], default: [] })
  participants: ChatParticipant[];

  @Prop()
  lastMessageAt?: Date;
}

export const ChatRoomSchema = SchemaFactory.createForClass(ChatRoom);

// Indexes
ChatRoomSchema.index({ tenantId: 1, applicationId: 1 });
ChatRoomSchema.index({ 'participants.userId': 1 });
