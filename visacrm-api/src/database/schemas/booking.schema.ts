import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type BookingDocument = HydratedDocument<Booking>;

export enum BookingStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

@Schema({ timestamps: true, collection: 'bookings' })
export class Booking {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  applicantId: Types.ObjectId; // Customer ID

  @Prop({ type: Types.ObjectId, required: true, index: true })
  consultantId: Types.ObjectId; // Staff ID

  @Prop({ type: Date, required: true })
  dateTime: Date;

  @Prop({ type: Number, default: 30 }) // duration in minutes
  durationMinutes: number;

  @Prop({ type: String, enum: BookingStatus, default: BookingStatus.PENDING })
  status: BookingStatus;

  @Prop()
  notes?: string;

  @Prop()
  meetLink?: string;
}

export const BookingSchema = SchemaFactory.createForClass(Booking);

BookingSchema.index({ tenantId: 1, applicantId: 1 });
BookingSchema.index({ tenantId: 1, consultantId: 1 });
BookingSchema.index({ tenantId: 1, dateTime: 1 });
