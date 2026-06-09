import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Booking, BookingDocument, BookingStatus } from '../../database/schemas/booking.schema';
import { User, UserDocument } from '../../database/schemas/user.schema';
import { SystemRole } from '@visacrm/shared';

@Injectable()
export class BookingsService {
  constructor(
    @InjectModel(Booking.name) private readonly bookingModel: Model<BookingDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}

  private parseObjectId(value: string, name: string) {
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException(`Invalid ${name}`);
    }
    return new Types.ObjectId(value);
  }

  async create(
    input: { consultantId: string; dateTime: string; durationMinutes?: number; notes?: string },
    user: any,
    tenantId: string,
  ) {
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');
    const consultantObjectId = this.parseObjectId(input.consultantId, 'consultant ID');
    const applicantObjectId = this.parseObjectId(user._id, 'applicant ID');

    // 1. Verify consultant exists and belongs to this tenant
    const consultant = await this.userModel.findOne({
      _id: consultantObjectId,
      tenantId: tenantObjectId,
      role: { $ne: SystemRole.CUSTOMER },
    });
    if (!consultant) {
      throw new NotFoundException('Consultant not found in your organization');
    }

    // 2. Generate meeting link
    const randomMeetSlug = Math.random().toString(36).substring(2, 5) + '-' + Math.random().toString(36).substring(2, 6) + '-' + Math.random().toString(36).substring(2, 5);
    const meetLink = `https://meet.google.com/${randomMeetSlug}`;

    const booking = await this.bookingModel.create({
      tenantId: tenantObjectId,
      applicantId: applicantObjectId,
      consultantId: consultantObjectId,
      dateTime: new Date(input.dateTime),
      durationMinutes: input.durationMinutes || 30,
      status: BookingStatus.CONFIRMED, // Auto-confirm bookings for direct client scheduling
      notes: input.notes,
      meetLink,
    });

    return booking.toObject();
  }

  async findAll(
    query: { consultantId?: string; applicantId?: string; status?: BookingStatus },
    user: any,
    tenantId: string,
  ): Promise<any[]> {
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');
    const filter: any = { tenantId: tenantObjectId };

    if (user.role === SystemRole.CUSTOMER) {
      filter.applicantId = new Types.ObjectId(user._id);
    } else {
      if (query.applicantId) {
        filter.applicantId = this.parseObjectId(query.applicantId, 'applicant ID');
      }
      if (query.consultantId) {
        filter.consultantId = this.parseObjectId(query.consultantId, 'consultant ID');
      }
    }

    if (query.status) {
      filter.status = query.status;
    }

    const bookings = await this.bookingModel
      .find(filter)
      .sort({ dateTime: 1 })
      .lean();

    // Populate consultant & applicant details in-memory for simpler API delivery
    const userIds = [
      ...bookings.map((b) => b.consultantId),
      ...bookings.map((b) => b.applicantId),
    ];

    const users = await this.userModel
      .find({ _id: { $in: userIds } })
      .select('firstName lastName email role')
      .lean();

    return bookings.map((booking) => {
      const consultant = users.find((u) => u._id.toString() === booking.consultantId.toString());
      const applicant = users.find((u) => u._id.toString() === booking.applicantId.toString());

      return {
        ...booking,
        consultantName: consultant ? `${consultant.firstName} ${consultant.lastName}` : 'Unknown Staff',
        applicantName: applicant ? `${applicant.firstName} ${applicant.lastName}` : 'Unknown Client',
      };
    });
  }

  async findOne(id: string, user: any, tenantId: string) {
    const bookingId = this.parseObjectId(id, 'booking ID');
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');

    const booking = await this.bookingModel.findOne({ _id: bookingId, tenantId: tenantObjectId }).lean();
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (user.role === SystemRole.CUSTOMER && booking.applicantId.toString() !== user._id.toString()) {
      throw new BadRequestException('Access denied');
    }

    return booking;
  }

  async updateStatus(id: string, status: BookingStatus, user: any, tenantId: string) {
    const bookingId = this.parseObjectId(id, 'booking ID');
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');

    const booking = await this.bookingModel.findOne({ _id: bookingId, tenantId: tenantObjectId });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (user.role === SystemRole.CUSTOMER) {
      if (booking.applicantId.toString() !== user._id.toString()) {
        throw new BadRequestException('Access denied');
      }
      if (status !== BookingStatus.CANCELLED) {
        throw new BadRequestException('Customers are only allowed to cancel appointments');
      }
    }

    booking.status = status;
    await booking.save();
    return booking.toObject();
  }

  async getAvailableConsultants(tenantId: string) {
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');
    const staff = await this.userModel
      .find({
        tenantId: tenantObjectId,
        role: { $ne: SystemRole.CUSTOMER },
        isActive: true,
      })
      .select('firstName lastName email role')
      .lean();
    return staff;
  }
}
