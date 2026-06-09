import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Lead, LeadDocument } from '../../database/schemas/lead.schema';
import { VisaApplication, VisaApplicationDocument } from '../../database/schemas/visa-application.schema';
import { Invoice, InvoiceDocument } from '../../database/schemas/invoice.schema';
import { Payment, PaymentDocument } from '../../database/schemas/payment.schema';
import { PaymentStatus } from '@visacrm/shared';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(Lead.name) private readonly leadModel: Model<LeadDocument>,
    @InjectModel(VisaApplication.name) private readonly applicationModel: Model<VisaApplicationDocument>,
    @InjectModel(Invoice.name) private readonly invoiceModel: Model<InvoiceDocument>,
    @InjectModel(Payment.name) private readonly paymentModel: Model<PaymentDocument>,
  ) {}

  private tenantId(value: string) {
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException('Invalid tenant ID');
    }
    return new Types.ObjectId(value);
  }

  async dashboard(tenantId: string) {
    const tenantObjectId = this.tenantId(tenantId);
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [totalLeads, activeApplications, paidPayments, outstandingInvoices, pipeline] =
      await Promise.all([
        this.leadModel.countDocuments({ tenantId: tenantObjectId }),
        this.applicationModel.countDocuments({ tenantId: tenantObjectId }),
        this.paymentModel
          .find({ tenantId: tenantObjectId, status: PaymentStatus.PAID, paidAt: { $gte: startOfMonth } })
          .lean(),
        this.invoiceModel
          .find({ tenantId: tenantObjectId, status: { $in: [PaymentStatus.PENDING, PaymentStatus.PARTIALLY_PAID] } })
          .lean(),
        this.leadModel.aggregate([
          { $match: { tenantId: tenantObjectId } },
          { $group: { _id: '$stage', count: { $sum: 1 } } },
          { $project: { _id: 0, stage: '$_id', count: 1 } },
        ]),
      ]);

    const monthRevenue = paidPayments.reduce((sum, payment) => sum + payment.amount, 0);
    const outstandingAmount = outstandingInvoices.reduce(
      (sum, invoice) => sum + Math.max(invoice.totalAmount - invoice.paidAmount, 0),
      0,
    );

    return {
      totalLeads,
      activeApplications,
      monthRevenue,
      outstandingAmount,
      pipeline,
    };
  }
}
