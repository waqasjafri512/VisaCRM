import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Invoice, InvoiceDocument } from '../../database/schemas/invoice.schema';
import { InvoiceService } from './invoice.service';
import { PaymentStatus } from '@visacrm/shared';
import { Logger } from '@nestjs/common';

@Processor('invoice-reminders')
export class InvoiceReminderProcessor extends WorkerHost {
  private readonly logger = new Logger(InvoiceReminderProcessor.name);

  constructor(
    @InjectModel(Invoice.name) private readonly invoiceModel: Model<InvoiceDocument>,
    private readonly invoiceService: InvoiceService,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    if (job.name === 'check-overdue') {
      this.logger.log('Checking for overdue invoices to send reminders...');
      const now = new Date();

      // Find pending/partially paid invoices that are past due
      const overdueInvoices = await this.invoiceModel.find({
        status: { $in: [PaymentStatus.PENDING, PaymentStatus.PARTIALLY_PAID] },
        dueDate: { $lt: now },
      });

      this.logger.log(`Found ${overdueInvoices.length} overdue invoices.`);

      for (const invoice of overdueInvoices) {
        try {
          await this.invoiceService.sendPaymentReminder(invoice._id.toString(), invoice.tenantId.toString());
          this.logger.log(`Reminder sent for invoice ${invoice.invoiceNumber}`);
        } catch (err) {
          this.logger.error(`Failed to send reminder for invoice ${invoice.invoiceNumber}`, err as any);
        }
      }
    }
  }
}
