import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Notification, NotificationDocument } from '../../database/schemas/notification.schema';
import { NotificationChannel, NotificationType } from '@visacrm/shared';

import { ChatGateway } from '../communication/chat.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
    private readonly chatGateway: ChatGateway,
  ) {}

  private objectId(value: string, label: string) {
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException(`Invalid ${label}`);
    }
    return new Types.ObjectId(value);
  }

  async create(input: {
    tenantId: string;
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    data?: Record<string, any>;
    channel?: NotificationChannel;
    scheduledFor?: string;
  }) {
    const notification = await this.notificationModel.create({
      tenantId: this.objectId(input.tenantId, 'tenant ID'),
      userId: this.objectId(input.userId, 'user ID'),
      type: input.type,
      channel: input.channel || NotificationChannel.IN_APP,
      title: input.title,
      message: input.message,
      data: input.data,
      scheduledFor: input.scheduledFor ? new Date(input.scheduledFor) : undefined,
      sentAt: input.channel && input.channel !== NotificationChannel.IN_APP ? new Date() : undefined,
    });

    if (notification.channel === NotificationChannel.IN_APP && this.chatGateway.server) {
      this.chatGateway.server.to(`user_${input.userId}`).emit('notification_received', {
        _id: notification._id.toString(),
        title: notification.title,
        message: notification.message,
        type: notification.type,
        data: notification.data,
        isRead: false,
        createdAt: notification.createdAt,
      });
    }

    return notification;
  }

  async findMine(userId: string, tenantId: string, unreadOnly = false, limit = 50) {
    const filter: Record<string, any> = {
      tenantId: this.objectId(tenantId, 'tenant ID'),
      userId: this.objectId(userId, 'user ID'),
    };

    if (unreadOnly) {
      filter.isRead = false;
    }

    return this.notificationModel
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(limit, 100))
      .lean();
  }

  async markRead(id: string, userId: string, tenantId: string) {
    const notification = await this.notificationModel.findOneAndUpdate(
      {
        _id: this.objectId(id, 'notification ID'),
        userId: this.objectId(userId, 'user ID'),
        tenantId: this.objectId(tenantId, 'tenant ID'),
      },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true },
    );

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    return notification;
  }

  async markAllRead(userId: string, tenantId: string) {
    const result = await this.notificationModel.updateMany(
      {
        userId: this.objectId(userId, 'user ID'),
        tenantId: this.objectId(tenantId, 'tenant ID'),
        isRead: false,
      },
      { $set: { isRead: true, readAt: new Date() } },
    );

    return { success: true, modifiedCount: result.modifiedCount };
  }
}
