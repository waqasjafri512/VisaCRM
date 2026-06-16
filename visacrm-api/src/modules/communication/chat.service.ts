import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ChatRoom, ChatRoomDocument } from '../../database/schemas/chat-room.schema';
import { ChatMessage, ChatMessageDocument } from '../../database/schemas/chat-message.schema';
import { User } from '../../database/schemas/user.schema';
import { MessageType } from '@visacrm/shared';

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(ChatRoom.name) private readonly chatRoomModel: Model<ChatRoomDocument>,
    @InjectModel(ChatMessage.name) private readonly chatMessageModel: Model<ChatMessageDocument>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async getRooms(userId: string, tenantId: string) {
    return this.chatRoomModel
      .find({
        tenantId: new Types.ObjectId(tenantId),
        'participants.userId': new Types.ObjectId(userId),
        isActive: true,
      })
      .populate('participants.userId', 'firstName lastName email role avatarUrl')
      .sort({ lastMessageAt: -1 })
      .lean();
  }

  async getMessages(chatRoomId: string, limit = 50, before?: string) {
    const query: any = { chatRoomId: new Types.ObjectId(chatRoomId) };
    if (before) {
      query.createdAt = { $lt: new Date(before) };
    }

    // Return messages in chronological order for frontend display
    const messages = await this.chatMessageModel
      .find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
      
    return messages.reverse();
  }

  async sendMessage(roomId: string, senderId: string, content: string, type = MessageType.TEXT, fileName?: string, fileKey?: string) {
    const chatRoom = await this.chatRoomModel.findById(roomId);
    if (!chatRoom) {
      throw new NotFoundException('Chat room not found');
    }

    const message = await this.chatMessageModel.create({
      chatRoomId: chatRoom._id,
      senderId: new Types.ObjectId(senderId),
      content,
      type,
      fileName,
      fileKey,
      isRead: false,
    });

    chatRoom.lastMessageAt = new Date();
    await chatRoom.save();

    return message;
  }

  async getOrCreateRoomForApplication(tenantId: string, applicationId: string, name: string, participantIds: string[]) {
    let chatRoom = await this.chatRoomModel.findOne({
      tenantId: new Types.ObjectId(tenantId),
      applicationId: new Types.ObjectId(applicationId),
    });

    if (!chatRoom) {
      const participants = participantIds.map((userId) => ({
        userId: new Types.ObjectId(userId),
        joinedAt: new Date(),
      }));

      chatRoom = await this.chatRoomModel.create({
        tenantId: new Types.ObjectId(tenantId),
        applicationId: new Types.ObjectId(applicationId),
        name,
        participants,
        lastMessageAt: new Date(),
        isActive: true,
      });
    }

    return chatRoom.populate('participants.userId', 'firstName lastName email role avatarUrl');
  }

  async markAsRead(roomId: string, userId: string) {
    await this.chatMessageModel.updateMany(
      { chatRoomId: new Types.ObjectId(roomId), senderId: { $ne: new Types.ObjectId(userId) }, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    await this.chatRoomModel.updateOne(
      { _id: new Types.ObjectId(roomId), 'participants.userId': new Types.ObjectId(userId) },
      { $set: { 'participants.$.lastReadAt': new Date() } }
    );
  }

  async validateRoomAccess(roomId: string, userId: string, tenantId: string) {
    if (!Types.ObjectId.isValid(roomId)) return false;
    const room = await this.chatRoomModel.findOne({
      _id: new Types.ObjectId(roomId),
      tenantId: new Types.ObjectId(tenantId),
      'participants.userId': new Types.ObjectId(userId),
    });
    return !!room;
  }
}
