import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Tenant } from '../../database/schemas/tenant.schema';
import { SubscriptionPlan, SubscriptionStatus } from '@visacrm/shared';

@Injectable()
export class TenantsService {
  constructor(
    @InjectModel(Tenant.name) private readonly tenantModel: Model<Tenant>,
  ) {}

  async getTenantById(tenantId: string) {
    const tenant = await this.tenantModel.findById(tenantId);
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }
    return tenant;
  }

  async getAllTenants() {
    return this.tenantModel.find().sort({ createdAt: -1 });
  }

  async updateTenant(tenantId: string, updates: Partial<Tenant>) {
    const tenant = await this.tenantModel.findByIdAndUpdate(
      tenantId,
      { $set: updates },
      { new: true, runValidators: true },
    );
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }
    return tenant;
  }

  async updateSubscription(tenantId: string, plan: SubscriptionPlan, status?: SubscriptionStatus) {
    const updates: any = { subscriptionPlan: plan };
    if (status) {
      updates.subscriptionStatus = status;
    }

    // When activating a subscription, set start/end dates
    if (status === SubscriptionStatus.ACTIVE) {
      updates.subscriptionStartDate = new Date();
      // default 30 days subscription if not set elsewhere
      updates.subscriptionEndDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    }

    const tenant = await this.tenantModel.findByIdAndUpdate(
      tenantId,
      { $set: updates },
      { new: true, runValidators: true },
    );

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    return tenant;
  }
}
