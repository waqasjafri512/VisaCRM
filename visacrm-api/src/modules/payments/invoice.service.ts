import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Invoice, InvoiceDocument } from '../../database/schemas/invoice.schema';
import { Payment, PaymentDocument } from '../../database/schemas/payment.schema';
import { VisaApplication, VisaApplicationDocument } from '../../database/schemas/visa-application.schema';
import { TenantSettings } from '../../database/schemas/tenant-settings.schema';
import { User } from '../../database/schemas/user.schema';
import { CreateInvoiceInput, PaymentStatus, PaymentMethod, PaymentCurrency, SystemRole } from '@visacrm/shared';
import { CloudinaryService } from '../../common/services/cloudinary.service';
import { ConfigService } from '@nestjs/config';
import * as PDFDocument from 'pdfkit';

@Injectable()
export class InvoiceService {
  constructor(
    @InjectModel(Invoice.name) private readonly invoiceModel: Model<InvoiceDocument>,
    @InjectModel(Payment.name) private readonly paymentModel: Model<PaymentDocument>,
    @InjectModel(VisaApplication.name) private readonly applicationModel: Model<VisaApplicationDocument>,
    @InjectModel(TenantSettings.name) private readonly settingsModel: Model<TenantSettings>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly cloudinaryService: CloudinaryService,
    private readonly configService: ConfigService,
  ) {}

  private parseObjectId(value: string, name: string) {
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException(`Invalid ${name}`);
    }
    return new Types.ObjectId(value);
  }

  private async validateApplicationOwnership(applicationId: string | Types.ObjectId, user: any) {
    if (user.role === SystemRole.CUSTOMER) {
      const app = await this.applicationModel.findOne({
        _id: new Types.ObjectId(applicationId),
        applicantId: new Types.ObjectId(user._id),
      }).lean();
      if (!app) {
        throw new NotFoundException('Application not found or access denied');
      }
    }
  }

  private async assertInvoiceOwnership(invoice: any, user: any) {
    if (user.role === SystemRole.CUSTOMER) {
      const app = await this.applicationModel.findOne({
        _id: invoice.applicationId,
        applicantId: new Types.ObjectId(user._id),
      }).lean();
      if (!app) {
        throw new NotFoundException('Invoice not found or access denied');
      }
    }
  }


  async create(input: CreateInvoiceInput, tenantId: string) {
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');
    const applicationObjectId = this.parseObjectId(input.applicationId, 'application ID');

    // 1. Verify application exists
    const application = await this.applicationModel.findOne({ _id: applicationObjectId, tenantId: tenantObjectId });
    if (!application) {
      throw new NotFoundException('Visa application not found');
    }

    // 2. Fetch tenant settings for invoice prefix & formatting
    let settings = await this.settingsModel.findOne({ tenantId: tenantObjectId });
    if (!settings) {
      settings = await this.settingsModel.create({
        tenantId: tenantObjectId,
        defaultCurrency: PaymentCurrency.PKR,
        invoicePrefix: 'INV',
        applicationPrefix: 'APP',
      });
    }

    // 3. Generate Invoice Number
    const count = await this.invoiceModel.countDocuments({ tenantId: tenantObjectId });
    const year = new Date().getFullYear();
    const invoiceNumber = `${settings.invoicePrefix}-${year}-${String(count + 1).padStart(4, '0')}`;

    // 4. Calculate amounts
    let subtotal = 0;
    const lineItems = input.lineItems.map((item) => {
      const total = item.quantity * item.unitPrice;
      subtotal += total;
      return {
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: total,
      };
    });

    const taxAmount = input.taxAmount || 0;
    const discountAmount = input.discountAmount || 0;
    const totalAmount = subtotal + taxAmount - discountAmount;

    // 5. Create Invoice
    const invoice = await this.invoiceModel.create({
      tenantId: tenantObjectId,
      applicationId: applicationObjectId,
      invoiceNumber,
      subtotal,
      taxAmount,
      discountAmount,
      totalAmount,
      paidAmount: 0,
      currency: input.currency || settings.defaultCurrency || PaymentCurrency.PKR,
      status: PaymentStatus.PENDING,
      dueDate: new Date(input.dueDate),
      notes: input.notes,
      lineItems,
      reminderCount: 0,
    });

    // 6. Generate & upload PDF receipt async or immediately
    try {
      const pdfBuffer = await this.generateInvoicePdf(invoice);
      const uploadResult = await this.cloudinaryService.uploadBuffer(
        pdfBuffer,
        `${invoiceNumber}.pdf`,
        `tenants/${tenantId}/invoices`,
      );
      invoice.pdfFileKey = uploadResult.secure_url;
      await invoice.save();
    } catch (err) {
      // Log error but don't fail transaction
      console.error('Failed to generate/upload invoice PDF', err);
    }

    return invoice.toObject();
  }

  async findAll(query: { tenantId: string; applicationId?: string; status?: PaymentStatus }, user: any) {
    const tenantObjectId = this.parseObjectId(query.tenantId, 'tenant ID');
    const filter: any = { tenantId: tenantObjectId };

    if (user.role === SystemRole.CUSTOMER) {
      if (query.applicationId) {
        await this.validateApplicationOwnership(query.applicationId, user);
        filter.applicationId = this.parseObjectId(query.applicationId, 'application ID');
      } else {
        const apps = await this.applicationModel.find({ applicantId: new Types.ObjectId(user._id) }).select('_id').lean();
        const appIds = apps.map((a) => a._id);
        if (appIds.length === 0) {
          return [];
        }
        filter.applicationId = { $in: appIds };
      }
    } else {
      if (query.applicationId) {
        filter.applicationId = this.parseObjectId(query.applicationId, 'application ID');
      }
    }

    if (query.status) {
      filter.status = query.status;
    }

    return this.invoiceModel.find(filter).sort({ createdAt: -1 }).lean();
  }

  async findOne(id: string, tenantId: string, user?: any) {
    const invoiceId = this.parseObjectId(id, 'invoice ID');
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');

    const invoice = await this.invoiceModel.findOne({ _id: invoiceId, tenantId: tenantObjectId }).lean();
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    if (user) {
      await this.assertInvoiceOwnership(invoice, user);
    }

    return invoice;
  }


  async recordManualPayment(invoiceIdStr: string, amount: number, method: PaymentMethod, referenceNumber: string | undefined, notes: string | undefined, user: any, tenantId: string) {
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');
    const invoiceId = this.parseObjectId(invoiceIdStr, 'invoice ID');

    const invoice = await this.invoiceModel.findOne({ _id: invoiceId, tenantId: tenantObjectId });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    if (invoice.status === PaymentStatus.PAID) {
      throw new BadRequestException('Invoice is already fully paid');
    }

    const newPaidAmount = invoice.paidAmount + amount;
    if (newPaidAmount > invoice.totalAmount) {
      throw new BadRequestException(`Payment amount of ${amount} exceeds remaining balance of ${invoice.totalAmount - invoice.paidAmount}`);
    }

    invoice.paidAmount = newPaidAmount;
    if (newPaidAmount >= invoice.totalAmount) {
      invoice.status = PaymentStatus.PAID;
    } else {
      invoice.status = PaymentStatus.PARTIALLY_PAID;
    }

    await invoice.save();

    // Create payment record
    const payment = await this.paymentModel.create({
      tenantId: tenantObjectId,
      invoiceId: invoice._id,
      applicationId: invoice.applicationId,
      amount,
      currency: invoice.currency,
      method,
      status: PaymentStatus.PAID,
      referenceNumber,
      receivedById: new Types.ObjectId(user._id),
      paidAt: new Date(),
      notes,
    });

    // Re-generate updated invoice PDF
    try {
      const pdfBuffer = await this.generateInvoicePdf(invoice);
      const uploadResult = await this.cloudinaryService.uploadBuffer(
        pdfBuffer,
        `${invoice.invoiceNumber}.pdf`,
        `tenants/${tenantId}/invoices`,
      );
      invoice.pdfFileKey = uploadResult.secure_url;
      await invoice.save();
    } catch (err) {
      console.error('Failed to regenerate invoice PDF', err);
    }

    return { invoice: invoice.toObject(), payment: payment.toObject() };
  }

  async sendPaymentReminder(id: string, tenantId: string) {
    const invoice = await this.findOne(id, tenantId);
    
    // Find application and applicant
    const application = await this.applicationModel.findById(invoice.applicationId).lean();
    if (!application) {
      throw new NotFoundException('Application not found');
    }

    const applicant = await this.userModel.findById(application.applicantId).lean();
    if (!applicant || !applicant.email) {
      throw new BadRequestException('Applicant email not found, cannot send reminder');
    }

    const resendKey = this.configService.get<string>('RESEND_API_KEY');
    const fromEmail = this.configService.get<string>('RESEND_FROM_EMAIL');

    if (!resendKey || !fromEmail) {
      throw new BadRequestException('Resend integration is not configured');
    }

    const to = applicant.email;
    const subject = `Payment Reminder: Invoice ${invoice.invoiceNumber}`;
    const html = `<p>Dear ${applicant.firstName || 'customer'},</p>
      <p>This is a reminder that invoice <strong>${invoice.invoiceNumber}</strong> of amount <strong>${invoice.totalAmount} ${invoice.currency}</strong> for your visa application is due on <strong>${new Date(invoice.dueDate).toDateString()}</strong>.</p>
      <p>Current paid amount: ${invoice.paidAmount} ${invoice.currency}. Remaining: ${invoice.totalAmount - invoice.paidAmount} ${invoice.currency}.</p>
      ${invoice.pdfFileKey ? `<p>You can download the invoice receipt <a href="${invoice.pdfFileKey}">here</a>.</p>` : ''}
      <p>Please settle the payment at your earliest convenience.</p>
      <p>Regards,<br/>VisaCRM</p>`;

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

    await this.invoiceModel.updateOne(
      { _id: invoice._id },
      {
        $set: { lastReminderSentAt: new Date() },
        $inc: { reminderCount: 1 },
      },
    );

    return { success: true, message: 'Payment reminder sent' };
  }

  private generateInvoicePdf(invoice: any): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 });
        const buffers: Buffer[] = [];

        doc.on('data', (chunk) => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));

        // Header Design
        doc.fillColor('#1A365D').fontSize(24).text('INVOICE', 50, 50);
        doc.fillColor('#4A5568').fontSize(10).text(`Invoice Number: ${invoice.invoiceNumber}`, 50, 80);
        doc.text(`Date Created: ${new Date(invoice.createdAt || Date.now()).toLocaleDateString()}`, 50, 95);
        doc.text(`Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}`, 50, 110);
        doc.text(`Status: ${invoice.status}`, 50, 125);

        // Horizontal Line
        doc.moveTo(50, 145).lineTo(550, 145).strokeColor('#E2E8F0').stroke();

        // Line Items Table Header
        let y = 170;
        doc.fillColor('#2D3748').fontSize(11).text('Description', 50, y);
        doc.text('Qty', 350, y, { width: 50, align: 'right' });
        doc.text('Unit Price', 400, y, { width: 70, align: 'right' });
        doc.text('Total', 480, y, { width: 70, align: 'right' });

        doc.moveTo(50, y + 15).lineTo(550, y + 15).strokeColor('#CBD5E0').stroke();

        // Table Rows
        y += 25;
        invoice.lineItems.forEach((item: any) => {
          doc.fontSize(10).fillColor('#4A5568').text(item.description, 50, y);
          doc.text(String(item.quantity), 350, y, { width: 50, align: 'right' });
          doc.text(item.unitPrice.toLocaleString(), 400, y, { width: 70, align: 'right' });
          doc.text(item.totalPrice.toLocaleString(), 480, y, { width: 70, align: 'right' });
          y += 20;
        });

        doc.moveTo(50, y + 5).lineTo(550, y + 5).strokeColor('#E2E8F0').stroke();
        y += 15;

        // Summary Calculations
        const labelX = 350;
        const valueX = 480;
        const width = 70;

        doc.fontSize(10).fillColor('#718096').text('Subtotal:', labelX, y, { align: 'right' });
        doc.fillColor('#2D3748').text(`${invoice.subtotal.toLocaleString()} ${invoice.currency}`, valueX, y, { width, align: 'right' });
        y += 15;

        if (invoice.taxAmount > 0) {
          doc.fillColor('#718096').text('Tax:', labelX, y, { align: 'right' });
          doc.fillColor('#2D3748').text(`${invoice.taxAmount.toLocaleString()} ${invoice.currency}`, valueX, y, { width, align: 'right' });
          y += 15;
        }

        if (invoice.discountAmount > 0) {
          doc.fillColor('#718096').text('Discount:', labelX, y, { align: 'right' });
          doc.fillColor('#2D3748').text(`-${invoice.discountAmount.toLocaleString()} ${invoice.currency}`, valueX, y, { width, align: 'right' });
          y += 15;
        }

        doc.moveTo(350, y + 5).lineTo(550, y + 5).strokeColor('#CBD5E0').stroke();
        y += 15;

        // Total
        doc.fontSize(12).fillColor('#1A365D').text('Total Amount:', labelX, y, { align: 'right' });
        doc.text(`${invoice.totalAmount.toLocaleString()} ${invoice.currency}`, valueX, y, { width, align: 'right' });
        y += 20;

        // Paid & Balance
        doc.fontSize(10).fillColor('#718096').text('Paid Amount:', labelX, y, { align: 'right' });
        doc.fillColor('#2D3748').text(`${invoice.paidAmount.toLocaleString()} ${invoice.currency}`, valueX, y, { width, align: 'right' });
        y += 15;

        const balance = invoice.totalAmount - invoice.paidAmount;
        doc.fontSize(10).fillColor('#718096').text('Balance Due:', labelX, y, { align: 'right' });
        doc.fillColor('#E53E3E').text(`${balance.toLocaleString()} ${invoice.currency}`, valueX, y, { width, align: 'right' });

        // Footer
        doc.fontSize(9).fillColor('#A0AEC0').text('Thank you for your business. VisaCRM Platform.', 50, 700, { align: 'center' });

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }
}
