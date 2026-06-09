import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { SystemRole } from '@visacrm/shared';
import { SettingsService } from './settings.service';

@Controller('settings')
@Roles(SystemRole.OWNER, SystemRole.SUPER_ADMIN)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  getSettings(@CurrentTenant('_id') tenantId: string) {
    return this.settingsService.getSettings(tenantId);
  }

  @Patch()
  updateSettings(@CurrentTenant('_id') tenantId: string, @Body() body: any) {
    return this.settingsService.updateSettings(tenantId, body);
  }

  @Get('visa-types')
  listVisaTypes(
    @CurrentTenant('_id') tenantId: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.settingsService.listVisaTypes(tenantId, includeInactive === 'true');
  }

  @Post('visa-types')
  createVisaType(@CurrentTenant('_id') tenantId: string, @Body() body: any) {
    return this.settingsService.createVisaType(tenantId, body);
  }

  @Patch('visa-types/:id')
  updateVisaType(
    @CurrentTenant('_id') tenantId: string,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.settingsService.updateVisaType(tenantId, id, body);
  }

  @Delete('visa-types/:id')
  deleteVisaType(@CurrentTenant('_id') tenantId: string, @Param('id') id: string) {
    return this.settingsService.deleteVisaType(tenantId, id);
  }
}
