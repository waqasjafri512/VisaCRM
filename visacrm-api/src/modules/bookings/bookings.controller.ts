import { Body, Controller, Get, Param, Patch, Post, Query, UsePipes } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { BookingStatus } from '../../database/schemas/booking.schema';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { z } from 'zod';

const createBookingSchema = z.object({
  consultantId: z.string().trim().min(1, 'Consultant ID is required'),
  dateTime: z.string().datetime({ message: 'Invalid date-time format' }),
  durationMinutes: z.number().int().positive().optional(),
  notes: z.string().trim().optional(),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(BookingStatus),
});

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(createBookingSchema))
  async create(
    @Body() body: any,
    @CurrentUser() user: any,
    @CurrentTenant('_id') tenantId: string,
  ) {
    return this.bookingsService.create(body, user, tenantId);
  }

  @Get()
  async findAll(
    @Query('consultantId') consultantId: string,
    @Query('applicantId') applicantId: string,
    @Query('status') status: BookingStatus,
    @CurrentUser() user: any,
    @CurrentTenant('_id') tenantId: string,
  ): Promise<any[]> {
    return this.bookingsService.findAll({ consultantId, applicantId, status }, user, tenantId);
  }

  @Get('consultants')
  async getConsultants(@CurrentTenant('_id') tenantId: string) {
    return this.bookingsService.getAvailableConsultants(tenantId);
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @CurrentTenant('_id') tenantId: string,
  ) {
    return this.bookingsService.findOne(id, user, tenantId);
  }

  @Patch(':id/status')
  @UsePipes(new ZodValidationPipe(updateStatusSchema))
  async updateStatus(
    @Param('id') id: string,
    @Body('status') status: BookingStatus,
    @CurrentUser() user: any,
    @CurrentTenant('_id') tenantId: string,
  ) {
    return this.bookingsService.updateStatus(id, status, user, tenantId);
  }
}
