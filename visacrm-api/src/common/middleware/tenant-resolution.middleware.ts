import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ClsService } from 'nestjs-cls';
import { Tenant } from '../../database/schemas/tenant.schema';

@Injectable()
export class TenantResolutionMiddleware implements NestMiddleware {
  constructor(
    @InjectModel(Tenant.name) private readonly tenantModel: Model<Tenant>,
    private readonly cls: ClsService
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const host = req.headers.host;
    const headerTenantId = req.headers['x-tenant-id'];
    const headerTenantSlug = req.headers['x-tenant-slug'];

    let slug = '';
    if (headerTenantSlug && typeof headerTenantSlug === 'string') {
      slug = headerTenantSlug.toLowerCase();
    } else if (host) {
      const parts = host.split('.');
      // Support subdomains
      // e.g., "tenant1.visacrm.com" or "tenant1.localhost:3000"
      // If localhost:3000 is used directly, host will be "localhost:3000" (parts length 1 or 2 with no subdomain)
      const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1');
      
      if (isLocalhost) {
        // In localhost: "tenant1.localhost:3000" -> parts are ["tenant1", "localhost:3000"]
        if (parts.length >= 2 && parts[0] !== 'localhost' && parts[0] !== '127') {
          slug = parts[0].toLowerCase();
        }
      } else {
        // In production: "tenant1.visacrm.com" -> parts are ["tenant1", "visacrm", "com"]
        if (parts.length > 2 && parts[0] !== 'www') {
          slug = parts[0].toLowerCase();
        }
      }
    }

    let tenant = null;

    try {
      if (headerTenantId && typeof headerTenantId === 'string' && Types.ObjectId.isValid(headerTenantId)) {
        tenant = await this.tenantModel.findById(headerTenantId);
      } else if (slug && slug !== 'admin') {
        tenant = await this.tenantModel.findOne({ slug, isActive: true });
      }

      if (tenant) {
        // Set in CLS context for automatic mongoose tenant filtering
        this.cls.set('tenantId', tenant._id);
        this.cls.set('tenant', tenant);

        // Also attach to request object
        req['tenantId'] = tenant._id;
        req['tenant'] = tenant;
      }
    } catch (error) {
      console.error('Error resolving tenant:', error);
    }

    next();
  }
}
