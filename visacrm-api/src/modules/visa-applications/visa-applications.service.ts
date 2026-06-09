import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { VisaApplication, VisaApplicationDocument } from '../../database/schemas/visa-application.schema';
import { ALLOWED_STAGE_TRANSITIONS, LeadStage, SystemRole } from '@visacrm/shared';

@Injectable()
export class VisaApplicationsService {
  constructor(
    @InjectModel(VisaApplication.name)
    private readonly applicationModel: Model<VisaApplicationDocument>,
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

  async findAll(
    query: {
      page?: number;
      limit?: number;
      search?: string;
      stage?: LeadStage;
      consultantId?: string;
    },
    user: any,
  ) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? query.limit : 20;
    const filter: Record<string, any> = {};

    if (user.role === SystemRole.CUSTOMER) {
      filter.applicantId = new Types.ObjectId(user._id);
    } else {
      const consultantId = this.parseObjectId(query.consultantId);
      if (consultantId) {
        filter.consultantId = consultantId;
      }
    }

    if (query.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [
        { applicationNumber: regex },
        { purpose: regex },
        { notes: regex },
      ];
    }
    if (query.stage) {
      filter.stage = query.stage;
    }

    const [total, data] = await Promise.all([
      this.applicationModel.countDocuments(filter),
      this.applicationModel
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

  async findOne(id: string, user: any) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid application ID');
    }

    const filter: Record<string, any> = { _id: new Types.ObjectId(id) };
    if (user.role === SystemRole.CUSTOMER) {
      filter.applicantId = new Types.ObjectId(user._id);
    }

    const application = await this.applicationModel.findOne(filter).lean();
    if (!application) {
      throw new NotFoundException('Application not found');
    }

    return application;
  }

  private assertStageTransition(currentStage: LeadStage, nextStage: LeadStage) {
    const allowed = ALLOWED_STAGE_TRANSITIONS[currentStage] || [];
    if (!allowed.includes(nextStage)) {
      throw new BadRequestException(`Invalid stage transition from ${currentStage} to ${nextStage}.`);
    }
  }

  async updateStage(id: string, stage: LeadStage, note: string | undefined, user: any) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid application ID');
    }

    const application = await this.applicationModel.findById(id);
    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.stage === stage) {
      return application.toObject();
    }

    this.assertStageTransition(application.stage, stage);

    application.stageHistory.push({
      fromStage: application.stage,
      toStage: stage,
      changedById: new Types.ObjectId(user._id),
      note: note || undefined,
      changedAt: new Date(),
    });
    application.stage = stage;
    application.stageChangedAt = new Date();
    await application.save();

    return application.toObject();
  }
}
