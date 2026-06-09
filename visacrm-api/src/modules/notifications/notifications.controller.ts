import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { NotificationType, SystemRole } from '@visacrm/shared';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  findMine(
    @CurrentUser('_id') userId: string,
    @CurrentTenant('_id') tenantId: string,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('limit') limit?: string,
  ) {
    return this.notificationsService.findMine(
      userId,
      tenantId,
      unreadOnly === 'true',
      limit ? Number(limit) : 50,
    );
  }

  @Post()
  @Roles(SystemRole.OWNER, SystemRole.SUPER_ADMIN, SystemRole.CONSULTANT, SystemRole.SUPPORT)
  create(@CurrentTenant('_id') tenantId: string, @Body() body: any) {
    return this.notificationsService.create({
      tenantId,
      userId: body.userId,
      type: body.type || NotificationType.CUSTOMER_REGISTERED,
      title: body.title,
      message: body.message,
      data: body.data,
      channel: body.channel,
      scheduledFor: body.scheduledFor,
    });
  }

  @Patch('read-all')
  markAllRead(@CurrentUser('_id') userId: string, @CurrentTenant('_id') tenantId: string) {
    return this.notificationsService.markAllRead(userId, tenantId);
  }

  @Patch(':id/read')
  markRead(
    @Param('id') id: string,
    @CurrentUser('_id') userId: string,
    @CurrentTenant('_id') tenantId: string,
  ) {
    return this.notificationsService.markRead(id, userId, tenantId);
  }
}
