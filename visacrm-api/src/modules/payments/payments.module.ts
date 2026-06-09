import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { InvoiceService } from './invoice.service';
import { CloudinaryService } from '../../common/services/cloudinary.service';
import { InvoiceReminderProcessor } from './invoice-reminder.processor';

@Module({
  imports: [
    ...(process.env.REDIS_ENABLED === 'true'
      ? [
          BullModule.registerQueue({
            name: 'invoice-reminders',
          }),
        ]
      : []),
  ],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    InvoiceService,
    CloudinaryService,
    ...(process.env.REDIS_ENABLED === 'true' ? [InvoiceReminderProcessor] : []),
  ],
  exports: [PaymentsService, InvoiceService],
})
export class PaymentsModule {}
