import { Controller, Get } from '@nestjs/common';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { SystemRole } from '@visacrm/shared';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @Roles(SystemRole.OWNER, SystemRole.SUPER_ADMIN, SystemRole.CONSULTANT)
  dashboard(@CurrentTenant('_id') tenantId: string) {
    return this.analyticsService.dashboard(tenantId);
  }
}
