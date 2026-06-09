import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { User, UserDocument } from '../../database/schemas/user.schema';
import { Tenant } from '../../database/schemas/tenant.schema';
import { SystemRole } from '@visacrm/shared';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Tenant.name) private readonly tenantModel: Model<Tenant>,
  ) {}

  private parseObjectId(value: string, name: string) {
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException(`Invalid ${name}`);
    }
    return new Types.ObjectId(value);
  }

  async findAll(tenantId: string, query: { role?: SystemRole; page?: number; limit?: number }) {
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');
    const filter: any = { tenantId: tenantObjectId };
    if (query.role) filter.role = query.role;

    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? query.limit : 20;

    const [total, data] = await Promise.all([
      this.userModel.countDocuments(filter),
      this.userModel.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ]);

    return { data, meta: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) } };
  }

  async findOne(id: string, tenantId: string) {
    const userId = this.parseObjectId(id, 'user ID');
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');
    const user = await this.userModel.findOne({ _id: userId, tenantId: tenantObjectId }).select('-passwordHash').lean();
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async inviteStaff(input: { email: string; firstName: string; lastName: string; role: SystemRole; password: string }, tenantId: string) {
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');

    // Check tenant staff limits
    const tenant = await this.tenantModel.findById(tenantObjectId);
    if (!tenant) throw new NotFoundException('Tenant not found');

    const staffCount = await this.userModel.countDocuments({
      tenantId: tenantObjectId,
      role: { $nin: [SystemRole.CUSTOMER] },
    });
    if (staffCount >= tenant.maxStaff) {
      throw new BadRequestException(`Staff limit of ${tenant.maxStaff} reached for your plan. Please upgrade.`);
    }

    // Check email uniqueness within tenant
    const existing = await this.userModel.findOne({ tenantId: tenantObjectId, email: input.email.toLowerCase().trim() });
    if (existing) throw new BadRequestException('Email already registered in this organization');

    const passwordHash = await bcrypt.hash(input.password, 10);

    const user = await this.userModel.create({
      tenantId: tenantObjectId,
      email: input.email.toLowerCase().trim(),
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      role: input.role,
      isActive: true,
    });

    const plain = user.toObject();
    delete (plain as any).passwordHash;
    return plain;
  }

  async registerCustomer(input: { email: string; firstName: string; lastName: string; phone?: string; password: string }, tenantId: string) {
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');

    const existing = await this.userModel.findOne({ tenantId: tenantObjectId, email: input.email.toLowerCase().trim() });
    if (existing) throw new BadRequestException('Email already registered');

    const passwordHash = await bcrypt.hash(input.password, 10);

    const user = await this.userModel.create({
      tenantId: tenantObjectId,
      email: input.email.toLowerCase().trim(),
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
      role: SystemRole.CUSTOMER,
      isActive: true,
    });

    const plain = user.toObject();
    delete (plain as any).passwordHash;
    return plain;
  }

  async updateUser(id: string, tenantId: string, update: Partial<{ firstName: string; lastName: string; phone: string; isActive: boolean }>) {
    const userId = this.parseObjectId(id, 'user ID');
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');

    const user = await this.userModel.findOneAndUpdate(
      { _id: userId, tenantId: tenantObjectId },
      { $set: update },
      { new: true },
    ).select('-passwordHash').lean();

    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async changeRole(id: string, tenantId: string, role: SystemRole) {
    const userId = this.parseObjectId(id, 'user ID');
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');

    const user = await this.userModel.findOneAndUpdate(
      { _id: userId, tenantId: tenantObjectId },
      { $set: { role } },
      { new: true },
    ).select('-passwordHash').lean();

    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async deactivate(id: string, tenantId: string) {
    return this.updateUser(id, tenantId, { isActive: false });
  }
}
