import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ClsService } from 'nestjs-cls';
import { SystemRole } from '@visacrm/shared';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly cls: ClsService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // 1. Skip if endpoint is public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const tenantId = request.tenantId;

    if (!user) {
      throw new ForbiddenException('User session not found');
    }

    // Super Admins bypass tenant checks and can inspect any tenant
    if (user.role === SystemRole.SUPER_ADMIN) {
      // Configure CLS to bypass query isolation for Super Admin
      this.cls.set('bypassTenantFilter', true);
      return true;
    }

    if (!tenantId) {
      throw new ForbiddenException('Tenant context is required');
    }

    // Verify user belongs to the resolved tenant
    if (!user.tenantId || user.tenantId.toString() !== tenantId.toString()) {
      throw new ForbiddenException('You do not have permission to access this tenant');
    }

    return true;
  }
}
