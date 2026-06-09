import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Document, DocumentDocument } from '../../database/schemas/document.schema';
import { VisaApplication, VisaApplicationDocument } from '../../database/schemas/visa-application.schema';
import { User } from '../../database/schemas/user.schema';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class DocumentExpiryService implements OnModuleInit {
  private readonly logger = new Logger(DocumentExpiryService.name);

  constructor(
    @InjectModel(Document.name)
    private readonly documentModel: Model<DocumentDocument>,
    @InjectModel(VisaApplication.name)
    private readonly applicationModel: Model<VisaApplicationDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    private readonly configService: ConfigService,
    @Optional()
    @InjectQueue('document-expiry')
    private readonly expiryQueue?: Queue,
  ) {}

  async handleExpiryCheck() {
    const now = new Date();
    const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const docs = await this.documentModel.find({
      expiryDate: { $gte: now, $lte: in30 },
      expiryAlertSent: false,
    }).lean();

    if (!docs.length) {
      this.logger.debug('No expiring documents found');
      return;
    }

    for (const doc of docs) {
      await this.documentModel.updateOne({ _id: doc._id }, { $set: { expiryAlertSent: true } });
      this.logger.log(`Expiring document: ${doc._id} (${doc.fileName}) expires ${doc.expiryDate}`);

      try {
        // Attempt to notify the application applicant via Resend if configured
        const resendKey = this.configService.get<string>('RESEND_API_KEY');
        const fromEmail = this.configService.get<string>('RESEND_FROM_EMAIL');

        if (resendKey && fromEmail) {
          // Find application and applicant
          const application = await this.applicationModel.findById(doc.applicationId).lean();
          if (application && application.applicantId) {
            const applicant = await this.userModel.findById(application.applicantId).lean();
            if (applicant && applicant.email) {
              const to = applicant.email;
              const subject = `Your document is expiring soon: ${doc.documentLabel || doc.fileName}`;
              const html = `<p>Dear ${applicant.firstName || 'customer'},</p>
                <p>Your document <strong>${doc.documentLabel || doc.fileName}</strong> for application <strong>${application.applicationNumber}</strong> is expiring on <strong>${new Date(doc.expiryDate).toDateString()}</strong>. Please upload an updated copy.</p>
                <p>Regards,<br/>VisaCRM</p>`;

              // Use fetch to call Resend API (Node 18+ has global fetch)
              await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${resendKey}`,
                },
                body: JSON.stringify({
                  from: fromEmail,
                  to: [to],
                  subject,
                  html,
                }),
              });
            }
          }
        }
      } catch (err) {
        this.logger.error('Failed to send expiry notification', err as any);
      }
    }
  }

  async onModuleInit() {
    if (!this.expiryQueue) {
      this.logger.log('DocumentExpiryService initialized without Redis queue');
      return;
    }

    await this.expiryQueue.add(
      'scan-expiry',
      {},
      {
        repeat: { pattern: '0 0 * * *' },
        jobId: 'document-expiry-daily-scan',
      },
    );
    this.logger.log('Scheduled document expiry daily scan job');
  }
}
