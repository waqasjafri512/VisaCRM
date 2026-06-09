import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Tenant, TenantSchema } from './schemas/tenant.schema';
import { User, UserSchema } from './schemas/user.schema';
import { RefreshToken, RefreshTokenSchema } from './schemas/refresh-token.schema';
import { Lead, LeadSchema } from './schemas/lead.schema';
import { LeadNote, LeadNoteSchema } from './schemas/lead-note.schema';
import { VisaApplication, VisaApplicationSchema } from './schemas/visa-application.schema';
import { TenantVisaType, TenantVisaTypeSchema } from './schemas/tenant-visa-type.schema';
import { Document, DocumentSchema } from './schemas/document.schema';
import { Invoice, InvoiceSchema } from './schemas/invoice.schema';
import { Payment, PaymentSchema } from './schemas/payment.schema';
import { ChatRoom, ChatRoomSchema } from './schemas/chat-room.schema';
import { ChatMessage, ChatMessageSchema } from './schemas/chat-message.schema';
import { CallLog, CallLogSchema } from './schemas/call-log.schema';
import { Notification, NotificationSchema } from './schemas/notification.schema';
import { TenantSettings, TenantSettingsSchema } from './schemas/tenant-settings.schema';
import { AuditLog, AuditLogSchema } from './schemas/audit-log.schema';
import { PlatformSubscriptionEvent, PlatformSubscriptionEventSchema } from './schemas/platform-subscription-event.schema';
import { Booking, BookingSchema } from './schemas/booking.schema';

const models = [
  { name: Tenant.name, schema: TenantSchema },
  { name: User.name, schema: UserSchema },

  { name: RefreshToken.name, schema: RefreshTokenSchema },
  { name: Lead.name, schema: LeadSchema },
  { name: LeadNote.name, schema: LeadNoteSchema },
  { name: VisaApplication.name, schema: VisaApplicationSchema },
  { name: TenantVisaType.name, schema: TenantVisaTypeSchema },
  { name: Document.name, schema: DocumentSchema },
  { name: Invoice.name, schema: InvoiceSchema },
  { name: Payment.name, schema: PaymentSchema },
  { name: ChatRoom.name, schema: ChatRoomSchema },
  { name: ChatMessage.name, schema: ChatMessageSchema },
  { name: CallLog.name, schema: CallLogSchema },
  { name: Notification.name, schema: NotificationSchema },
  { name: TenantSettings.name, schema: TenantSettingsSchema },
  { name: AuditLog.name, schema: AuditLogSchema },
  { name: PlatformSubscriptionEvent.name, schema: PlatformSubscriptionEventSchema },
  { name: Booking.name, schema: BookingSchema },
];

@Global()
@Module({
  imports: [MongooseModule.forFeature(models)],
  exports: [MongooseModule.forFeature(models)],
})
export class DatabaseModule {}
