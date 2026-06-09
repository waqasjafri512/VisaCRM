import { Controller, Get, Patch, Body, UsePipes, Param } from '@nestjs/common';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { SystemRole } from '@visacrm/shared';
import { TenantsService } from './tenants.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { updateTenantSchema } from './tenant.validators';
import { updateSubscriptionSchema } from './tenant.validators';
import { SubscriptionPlan, SubscriptionStatus } from '@visacrm/shared';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get('me')
  @Roles(SystemRole.OWNER, SystemRole.SUPER_ADMIN)
  async getCurrentTenant(@CurrentTenant('_id') tenantId: string) {
    return this.tenantsService.getTenantById(tenantId);
  }

  @Patch('me')
  @Roles(SystemRole.OWNER, SystemRole.SUPER_ADMIN)
  @UsePipes(new ZodValidationPipe(updateTenantSchema))
  async updateCurrentTenant(
    @CurrentTenant('_id') tenantId: string,
    @Body() body: any,
  ) {
    return this.tenantsService.updateTenant(tenantId, body);
  }

  @Patch('me/subscription')
  @Roles(SystemRole.OWNER, SystemRole.SUPER_ADMIN)
  @UsePipes(new ZodValidationPipe(updateSubscriptionSchema))
  async updateMySubscription(@CurrentTenant('_id') tenantId: string, @Body() body: any) {
    const { subscriptionPlan, subscriptionStatus } = body as { subscriptionPlan: SubscriptionPlan; subscriptionStatus?: SubscriptionStatus };
    return this.tenantsService.updateSubscription(tenantId, subscriptionPlan, subscriptionStatus);
  }

  @Patch(':id/subscription')
  @Roles(SystemRole.SUPER_ADMIN)
  @UsePipes(new ZodValidationPipe(updateSubscriptionSchema))
  async updateTenantSubscription(@Param('id') id: string, @Body() body: any) {
    const { subscriptionPlan, subscriptionStatus } = body as { subscriptionPlan: SubscriptionPlan; subscriptionStatus?: SubscriptionStatus };
    return this.tenantsService.updateSubscription(id, subscriptionPlan, subscriptionStatus);
  }

  @Get()
  @Roles(SystemRole.SUPER_ADMIN)
  async listTenants() {
    return this.tenantsService.getAllTenants();
  }
}
