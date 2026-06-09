import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UsePipes } from '@nestjs/common';
import { UsersService } from './users.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { SystemRole } from '@visacrm/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { z } from 'zod';

const inviteStaffSchema = z.object({
  email: z.string().trim().email(),
  firstName: z.string().trim().min(2),
  lastName: z.string().trim().min(2),
  role: z.nativeEnum(SystemRole),
  password: z.string().min(6),
});

const registerCustomerSchema = z.object({
  email: z.string().trim().email(),
  firstName: z.string().trim().min(2),
  lastName: z.string().trim().min(2),
  phone: z.string().trim().optional(),
  password: z.string().min(6),
});

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles(SystemRole.OWNER, SystemRole.SUPER_ADMIN)
  async findAll(
    @Query('role') role: SystemRole,
    @Query('page') page: string,
    @Query('limit') limit: string,
    @CurrentTenant('_id') tenantId: string,
  ) {
    return this.usersService.findAll(tenantId, {
      role,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get(':id')
  @Roles(SystemRole.OWNER, SystemRole.SUPER_ADMIN)
  async findOne(@Param('id') id: string, @CurrentTenant('_id') tenantId: string) {
    return this.usersService.findOne(id, tenantId);
  }

  @Post('invite')
  @Roles(SystemRole.OWNER)
  @UsePipes(new ZodValidationPipe(inviteStaffSchema))
  async inviteStaff(@Body() body: any, @CurrentTenant('_id') tenantId: string) {
    return this.usersService.inviteStaff(body, tenantId);
  }

  @Post('register-customer')
  @Public()
  async registerCustomer(@Body(new ZodValidationPipe(registerCustomerSchema)) body: any, @CurrentTenant('_id') tenantId: string) {
    return this.usersService.registerCustomer(body, tenantId);
  }

  @Patch(':id')
  @Roles(SystemRole.OWNER)
  async updateUser(@Param('id') id: string, @Body() body: any, @CurrentTenant('_id') tenantId: string) {
    return this.usersService.updateUser(id, tenantId, body);
  }

  @Patch(':id/role')
  @Roles(SystemRole.OWNER)
  async changeRole(@Param('id') id: string, @Body('role') role: SystemRole, @CurrentTenant('_id') tenantId: string) {
    return this.usersService.changeRole(id, tenantId, role);
  }

  @Delete(':id')
  @Roles(SystemRole.OWNER)
  async deactivate(@Param('id') id: string, @CurrentTenant('_id') tenantId: string) {
    return this.usersService.deactivate(id, tenantId);
  }
}
