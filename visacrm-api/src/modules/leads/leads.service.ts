import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Lead, LeadDocument } from '../../database/schemas/lead.schema';
import { User } from '../../database/schemas/user.schema';
import { VisaApplication, VisaApplicationDocument } from '../../database/schemas/visa-application.schema';
import {
  ALLOWED_STAGE_TRANSITIONS,
  CreateApplicationInput,
  CreateLeadInput,
  LeadResponse,
  LeadSource,
  LeadStage,
  UpdateLeadInput,
} from '@visacrm/shared';

@Injectable()
export class LeadsService {
  constructor(
    @InjectModel(Lead.name)
    private readonly leadModel: Model<LeadDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    @InjectModel(VisaApplication.name)
    private readonly visaApplicationModel: Model<VisaApplicationDocument>,
  ) {}

  private parseObjectId(value?: string) {
    if (value === undefined || value === null || value === '') {
      return undefined;
    }
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException('Invalid ObjectId value');
    }
    return new Types.ObjectId(value);
  }

  async findAll(query: {
    page?: number;
    limit?: number;
    search?: string;
    stage?: LeadStage;
    source?: LeadSource;
    consultantId?: string;
  }) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? query.limit : 20;
    const filter: Record<string, any> = {};

    if (query.search) {
      filter.$text = { $search: query.search };
    }
    if (query.stage) {
      filter.stage = query.stage;
    }
    if (query.source) {
      filter.source = query.source;
    }
    const consultantId = this.parseObjectId(query.consultantId);
    if (consultantId) {
      filter.consultantId = consultantId;
    }

    const [total, data] = await Promise.all([
      this.leadModel.countDocuments(filter),
      this.leadModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOne(id: string): Promise<LeadResponse> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid lead ID');
    }

    const lead = await this.leadModel.findById(id).lean();
    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    return lead as unknown as LeadResponse;
  }

  async create(input: CreateLeadInput, user: any, tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('Tenant ID is required to create a lead');
    }

    const lead = await this.leadModel.create({
      tenantId: new Types.ObjectId(tenantId),
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email || undefined,
      phone: input.phone,
      whatsappNumber: input.whatsappNumber || undefined,
      cnic: input.cnic || undefined,
      passportNumber: input.passportNumber || undefined,
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
      nationality: input.nationality || undefined,
      city: input.city || undefined,
      source: input.source,
      sourceDetails: input.sourceDetails || undefined,
      destinationCountry: input.destinationCountry || undefined,
      visaTypeId: this.parseObjectId(input.visaTypeId),
      consultantId: this.parseObjectId(input.consultantId),
      createdById: new Types.ObjectId(user._id),
      priority: input.priority ?? 0,
      notes: input.notes || undefined,
      tags: input.tags || [],
      stageHistory: [],
    });

    return lead as unknown as LeadResponse;
  }

  async update(id: string, input: UpdateLeadInput) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid lead ID');
    }

    if (input.stage) {
      throw new BadRequestException('Stage updates should use the dedicated stage endpoint');
    }

    const updatePayload: Record<string, any> = {
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email || undefined,
      phone: input.phone,
      whatsappNumber: input.whatsappNumber || undefined,
      cnic: input.cnic || undefined,
      passportNumber: input.passportNumber || undefined,
      nationality: input.nationality || undefined,
      city: input.city || undefined,
      source: input.source,
      sourceDetails: input.sourceDetails || undefined,
      destinationCountry: input.destinationCountry || undefined,
      priority: input.priority,
      notes: input.notes || undefined,
      tags: input.tags,
    };

    if (input.dateOfBirth) {
      updatePayload.dateOfBirth = new Date(input.dateOfBirth);
    }

    const visaTypeId = this.parseObjectId(input.visaTypeId);
    if (visaTypeId !== undefined) {
      updatePayload.visaTypeId = visaTypeId;
    }

    const consultantId = this.parseObjectId(input.consultantId);
    if (consultantId !== undefined) {
      updatePayload.consultantId = consultantId;
    }

    const lead = await this.leadModel.findByIdAndUpdate(id, updatePayload, {
      new: true,
      runValidators: true,
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    return lead as unknown as LeadResponse;
  }

  private assertStageTransition(currentStage: LeadStage, nextStage: LeadStage) {
    const allowed = ALLOWED_STAGE_TRANSITIONS[currentStage] || [];
    if (!allowed.includes(nextStage)) {
      throw new BadRequestException(
        `Invalid stage transition from ${currentStage} to ${nextStage}.`,
      );
    }
  }

  async changeStage(id: string, stage: LeadStage, note: string | undefined, user: any) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid lead ID');
    }

    const lead = await this.leadModel.findById(id);
    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    if (lead.stage === stage) {
      return lead as unknown as LeadResponse;
    }

    this.assertStageTransition(lead.stage, stage);

    lead.stageHistory.push({
      fromStage: lead.stage,
      toStage: stage,
      changedById: new Types.ObjectId(user._id),
      note: note || undefined,
      changedAt: new Date(),
    });
    lead.stage = stage;
    lead.stageChangedAt = new Date();
    await lead.save();

    return lead.toObject() as unknown as LeadResponse;
  }

  async bulkChangeStage(ids: string[], stage: LeadStage, note: string | undefined, user: any) {
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestException('At least one lead ID must be provided');
    }

    const objectIds = ids.map((id) => {
      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestException('One or more lead IDs are invalid');
      }
      return new Types.ObjectId(id);
    });

    const leads = await this.leadModel.find({ _id: { $in: objectIds } });
    if (!leads.length) {
      throw new NotFoundException('No matching leads found');
    }

    const bulkOps = leads.map((lead) => {
      if (lead.stage === stage) {
        return null;
      }

      this.assertStageTransition(lead.stage, stage);

      const historyEntry = {
        fromStage: lead.stage,
        toStage: stage,
        changedById: new Types.ObjectId(user._id),
        note: note || undefined,
        changedAt: new Date(),
      };

      return {
        updateOne: {
          filter: { _id: lead._id },
          update: {
            $set: {
              stage,
              stageChangedAt: new Date(),
            },
            $push: {
              stageHistory: historyEntry,
            },
          },
        },
      };
    }).filter(Boolean);

    if (!bulkOps.length) {
      return { success: true, modified: 0 };
    }

    const result = await this.leadModel.bulkWrite(bulkOps as any[]);
    return {
      success: true,
      modified: result.modifiedCount,
    };
  }

  async getPipelineSummary() {
    const aggregation = await this.leadModel.aggregate([
      {
        $group: {
          _id: '$stage',
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          stage: '$_id',
          count: 1,
          _id: 0,
        },
      },
    ]);

    return aggregation as Array<{ stage: LeadStage; count: number }>;
  }

  async findConsultants() {
    return this.userModel
      .find({ role: 'CONSULTANT' })
      .select('_id firstName lastName email')
      .lean();
  }

  async assignConsultant(id: string, consultantId: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid lead ID');
    }
    if (!Types.ObjectId.isValid(consultantId)) {
      throw new BadRequestException('Invalid consultant ID');
    }

    const lead = await this.leadModel.findByIdAndUpdate(
      id,
      { consultantId: new Types.ObjectId(consultantId) },
      { new: true, runValidators: true },
    );

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    return lead as unknown as LeadResponse;
  }

  async bulkAssignConsultant(ids: string[], consultantId: string) {
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestException('At least one lead ID must be provided');
    }
    if (!Types.ObjectId.isValid(consultantId)) {
      throw new BadRequestException('Invalid consultant ID');
    }

    const objectIds = ids.map((id) => {
      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestException('One or more lead IDs are invalid');
      }
      return new Types.ObjectId(id);
    });

    const result = await this.leadModel.updateMany(
      { _id: { $in: objectIds } },
      { $set: { consultantId: new Types.ObjectId(consultantId) } },
    );

    return {
      success: true,
      modifiedCount: result.modifiedCount,
    };
  }

  private generateApplicationNumber() {
    const prefix = 'APP';
    const year = new Date().getFullYear();
    const suffix = Math.floor(100000 + Math.random() * 900000).toString();
    return `${prefix}-${year}-${suffix}`;
  }

  async convertToApplication(id: string, input: CreateApplicationInput, user: any) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid lead ID');
    }

    const lead = await this.leadModel.findById(id);
    if (!lead) {
      throw new NotFoundException('Lead not found');
    }
    if (lead.isConverted) {
      throw new BadRequestException('Lead has already been converted');
    }

    const consultantId = input.consultantId
      ? new Types.ObjectId(input.consultantId)
      : lead.consultantId || new Types.ObjectId(user._id);

    const application = await this.visaApplicationModel.create({
      tenantId: lead.tenantId,
      applicationNumber: this.generateApplicationNumber(),
      applicantId: lead.createdById || new Types.ObjectId(user._id),
      consultantId,
      destinationCountry: lead.destinationCountry || 'Unknown',
      visaTypeId: this.parseObjectId(input.visaTypeId) || lead.visaTypeId,
      stage: LeadStage.DOCUMENTS_PENDING,
      stageChangedAt: new Date(),
      plannedTravelDate: input.plannedTravelDate ? new Date(input.plannedTravelDate) : undefined,
      purpose: input.purpose || undefined,
      serviceFee: input.serviceFee ?? 0,
      currency: input.currency,
      leadId: lead._id,
      notes: input.notes || undefined,
      stageHistory: [],
    });

    lead.isConverted = true;
    lead.convertedToApplicationId = application._id;
    lead.consultantId = consultantId;
    await lead.save();

    return application.toObject();
  }
}