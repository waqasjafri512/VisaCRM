import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { TenantSettings, TenantSettingsDocument } from '../../database/schemas/tenant-settings.schema';
import { TenantVisaType, TenantVisaTypeDocument } from '../../database/schemas/tenant-visa-type.schema';
import { PaymentCurrency } from '@visacrm/shared';

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(TenantSettings.name)
    private readonly settingsModel: Model<TenantSettingsDocument>,
    @InjectModel(TenantVisaType.name)
    private readonly visaTypeModel: Model<TenantVisaTypeDocument>,
  ) {}

  private tenantId(value: string) {
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException('Invalid tenant ID');
    }
    return new Types.ObjectId(value);
  }

  private objectId(value: string, label: string) {
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException(`Invalid ${label}`);
    }
    return new Types.ObjectId(value);
  }

  async getSettings(tenantId: string) {
    return this.settingsModel.findOneAndUpdate(
      { tenantId: this.tenantId(tenantId) },
      {
        $setOnInsert: {
          defaultCurrency: PaymentCurrency.PKR,
          invoicePrefix: 'INV',
          applicationPrefix: 'APP',
        },
      },
      { new: true, upsert: true },
    );
  }

  async updateSettings(tenantId: string, input: Partial<TenantSettings>) {
    const blocked = new Set(['tenantId', '_id', 'createdAt', 'updatedAt']);
    const update = Object.fromEntries(
      Object.entries(input).filter(([key]) => !blocked.has(key)),
    );

    return this.settingsModel.findOneAndUpdate(
      { tenantId: this.tenantId(tenantId) },
      { $set: update },
      { new: true, upsert: true, runValidators: true },
    );
  }

  async listVisaTypes(tenantId: string, includeInactive = false) {
    const filter: Record<string, any> = { tenantId: this.tenantId(tenantId) };
    if (!includeInactive) {
      filter.isActive = true;
    }

    return this.visaTypeModel.find(filter).sort({ country: 1, name: 1 }).lean();
  }

  async createVisaType(tenantId: string, input: Partial<TenantVisaType>) {
    return this.visaTypeModel.create({
      ...input,
      tenantId: this.tenantId(tenantId),
      currency: input.currency || PaymentCurrency.PKR,
      documentChecklist: input.documentChecklist || [],
      isActive: input.isActive ?? true,
    });
  }

  async updateVisaType(tenantId: string, id: string, input: Partial<TenantVisaType>) {
    const visaType = await this.visaTypeModel.findOneAndUpdate(
      { _id: this.objectId(id, 'visa type ID'), tenantId: this.tenantId(tenantId) },
      { $set: input },
      { new: true, runValidators: true },
    );

    if (!visaType) {
      throw new NotFoundException('Visa type not found');
    }

    return visaType;
  }

  async deleteVisaType(tenantId: string, id: string) {
    const visaType = await this.visaTypeModel.findOneAndUpdate(
      { _id: this.objectId(id, 'visa type ID'), tenantId: this.tenantId(tenantId) },
      { $set: { isActive: false } },
      { new: true },
    );

    if (!visaType) {
      throw new NotFoundException('Visa type not found');
    }

    return { success: true };
  }
}
