import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { ChatService } from './chat.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { MessageType } from '@visacrm/shared';

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('rooms')
  async getRooms(
    @CurrentUser('_id') userId: string,
    @CurrentTenant('_id') tenantId: string,
  ) {
    return this.chatService.getRooms(userId, tenantId);
  }

  @Get('rooms/:id/messages')
  async getMessages(
    @Param('id') roomId: string,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    const parsedLimit = limit ? parseInt(limit, 10) : 50;
    return this.chatService.getMessages(roomId, parsedLimit, before);
  }

  @Post('rooms/:id/messages')
  async sendMessage(
    @Param('id') roomId: string,
    @CurrentUser('_id') senderId: string,
    @Body('content') content: string,
    @Body('type') type?: MessageType,
    @Body('fileName') fileName?: string,
    @Body('fileKey') fileKey?: string,
  ) {
    return this.chatService.sendMessage(roomId, senderId, content, type, fileName, fileKey);
  }

  @Post('rooms/:id/read')
  async markAsRead(
    @Param('id') roomId: string,
    @CurrentUser('_id') userId: string,
  ) {
    await this.chatService.markAsRead(roomId, userId);
    return { success: true };
  }
}
