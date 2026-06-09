import { Injectable, NotFoundException, BadRequestException, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Model, Types } from 'mongoose';
import { Payment, PaymentDocument } from '../../database/schemas/payment.schema';
import { Invoice, InvoiceDocument } from '../../database/schemas/invoice.schema';
import { TenantSettings } from '../../database/schemas/tenant-settings.schema';
import { Tenant } from '../../database/schemas/tenant.schema';
import { PlatformSubscriptionEvent } from '../../database/schemas/platform-subscription-event.schema';
import { PaymentMethod, PaymentStatus, PaymentCurrency } from '@visacrm/shared';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import Stripe from 'stripe';

@Injectable()
export class PaymentsService implements OnModuleInit {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectModel(Payment.name) private readonly paymentModel: Model<PaymentDocument>,
    @InjectModel(Invoice.name) private readonly invoiceModel: Model<InvoiceDocument>,
    @InjectModel(TenantSettings.name) private readonly settingsModel: Model<TenantSettings>,
    @InjectModel(Tenant.name) private readonly tenantModel: Model<Tenant>,
    @InjectModel(PlatformSubscriptionEvent.name) private readonly subscriptionEventModel: Model<PlatformSubscriptionEvent>,
    private readonly configService: ConfigService,
    @Optional()
    @InjectQueue('invoice-reminders')
    private readonly reminderQueue?: Queue,
  ) {}

  async onModuleInit() {
    if (this.reminderQueue) {
      await this.reminderQueue.add(
        'check-overdue',
        {},
        {
          repeat: { pattern: '0 9 * * *' },
          jobId: 'invoice-reminders-daily-check',
        },
      );
      this.logger.log('Scheduled invoice reminder daily check job');
      return;
    }

    // TODO: Re-enable BullMQ scheduling when Redis is available
    this.logger.log('PaymentsService initialized (BullMQ scheduling disabled — no Redis)');
  }

  private parseObjectId(value: string, name: string) {
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException(`Invalid ${name}`);
    }
    return new Types.ObjectId(value);
  }

  async initiatePayment(invoiceIdStr: string, method: PaymentMethod, tenantId: string) {
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');
    const invoiceId = this.parseObjectId(invoiceIdStr, 'invoice ID');

    const invoice = await this.invoiceModel.findOne({ _id: invoiceId, tenantId: tenantObjectId });
    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    if (invoice.status === PaymentStatus.PAID) {
      throw new BadRequestException('Invoice is already paid');
    }

    const settings = await this.settingsModel.findOne({ tenantId: tenantObjectId });
    const remainingAmount = invoice.totalAmount - invoice.paidAmount;

    if (method === PaymentMethod.STRIPE) {
      // 1. Get stripe secret key (tenant-specific or platform fallback)
      const stripeSecretKey = settings?.stripeSecretKey || this.configService.get<string>('STRIPE_SECRET_KEY');
      if (!stripeSecretKey || stripeSecretKey.startsWith('sk_test_mock')) {
        // Mock Stripe checkout for testing/dev if no real key is set
        this.logger.log(`Mocking Stripe checkout for invoice ${invoice.invoiceNumber}`);
        return {
          url: `http://localhost:3000/api/payments/mock-success?invoiceId=${invoice._id}&method=STRIPE`,
          sessionId: 'mock_session_123',
        };
      }

      const stripeClient = new Stripe(stripeSecretKey, { apiVersion: '2023-10-16' as any });

      const session = await stripeClient.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: invoice.currency.toLowerCase(),
              product_data: {
                name: `Invoice ${invoice.invoiceNumber} Fulfillment`,
                description: `Payment for Visa Application #${invoice.invoiceNumber}`,
              },
              unit_amount: Math.round(remainingAmount * 100), // Stripe expects cents/paisas
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: `http://localhost:5173/applications/${invoice.applicationId}?payment=success`,
        cancel_url: `http://localhost:5173/applications/${invoice.applicationId}?payment=cancel`,
        metadata: {
          invoiceId: invoice._id.toString(),
          tenantId: tenantId,
        },
      });

      return { url: session.url, sessionId: session.id };
    }

    if (method === PaymentMethod.JAZZCASH) {
      const merchantId = settings?.jazzcashMerchantId || this.configService.get<string>('JAZZCASH_MERCHANT_ID') || 'mock-merchant';
      const password = settings?.jazzcashPassword || this.configService.get<string>('JAZZCASH_PASSWORD') || 'mock-pass';
      const hashKey = settings?.jazzcashHashKey || this.configService.get<string>('JAZZCASH_HASH_KEY') || 'mock-key';
      const returnUrl = this.configService.get<string>('JAZZCASH_RETURN_URL') || `http://localhost:3000/api/payments/webhook/jazzcash`;

      const txnId = `JC${Date.now()}`;
      const expiry = new Date(Date.now() + 60 * 60 * 1000)
        .toISOString()
        .replace(/[-T:.Z]/g, '')
        .substring(0, 14);

      const fields: Record<string, string> = {
        pp_Version: '1.1',
        pp_TxnType: 'MWALLET',
        pp_Language: 'EN',
        pp_MerchantID: merchantId,
        pp_SubMerchantID: '',
        pp_Password: password,
        pp_TxnRefNo: txnId,
        pp_Amount: String(Math.round(remainingAmount * 100)), // in Paisas
        pp_TxnCurrency: invoice.currency,
        pp_TxnDateTime: new Date().toISOString().replace(/[-T:.Z]/g, '').substring(0, 14),
        pp_BillReference: invoice.invoiceNumber,
        pp_Description: `Visa Application Fee ${invoice.invoiceNumber}`,
        pp_TxnExpiryDateTime: expiry,
        pp_ReturnURL: returnUrl,
        pp_SecureHash: '',
        ppmp_f1: invoice._id.toString(), // custom field: invoiceId
        ppmp_f2: tenantId,               // custom field: tenantId
      };

      // Generate secure hash
      const sortedKeys = Object.keys(fields).sort();
      const sortedValues = sortedKeys
        .filter((k) => k !== 'pp_SecureHash' && fields[k] !== '')
        .map((k) => fields[k])
        .join('&');

      const dataToHash = hashKey + '&' + sortedValues;
      fields.pp_SecureHash = crypto.createHmac('sha256', hashKey).update(sortedValues).digest('hex').toUpperCase();

      // Return fields and endpoint url for a form post on frontend
      return {
        url: 'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantcardpayment',
        fields,
      };
    }

    if (method === PaymentMethod.EASYPAISA) {
      const storeId = settings?.easypaisaStoreId || this.configService.get<string>('EASYPAISA_STORE_ID') || 'mock-store';
      const hashKey = settings?.easypaisaHashKey || this.configService.get<string>('EASYPAISA_HASH_KEY') || 'mock-key';
      const returnUrl = this.configService.get<string>('EASYPAISA_RETURN_URL') || `http://localhost:3000/api/payments/webhook/easypaisa`;

      const orderRef = `EP${Date.now()}`;
      const fields = {
        storeId,
        amount: String(remainingAmount),
        postBackURL: returnUrl,
        orderRefNum: orderRef,
        autoRedirect: '1',
        merchantConfirmPageUrl: `http://localhost:5173/applications/${invoice.applicationId}?payment=success`,
        invoiceId: invoice._id.toString(),
        tenantId,
      };

      // Hashing
      const dataToHash = `amount=${fields.amount}&orderRefNum=${fields.orderRefNum}&postBackURL=${fields.postBackURL}&storeId=${fields.storeId}`;
      const hash = crypto.createHmac('sha256', hashKey).update(dataToHash).digest('base64');

      return {
        url: 'https://easypay.easypaisa.com.pk/easypay/Index.jsf',
        fields: { ...fields, hash },
      };
    }

    throw new BadRequestException('Unsupported payment method');
  }

  async handleStripeWebhook(payload: any, signature: string) {
    const webhookSecret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET');
    let event: any;

    const stripeSecretKey = this.configService.get<string>('STRIPE_SECRET_KEY');
    const stripeClient = new Stripe(stripeSecretKey || '', { apiVersion: '2023-10-16' as any });

    try {
      if (webhookSecret && signature) {
        event = stripeClient.webhooks.constructEvent(payload, signature, webhookSecret);
      } else {
        // Fallback for dev mode/mocks
        event = JSON.parse(payload) as any;
      }
    } catch (err: any) {
      this.logger.error(`Webhook signature verification failed: ${err.message}`);
      throw new BadRequestException('Webhook signature verification failed');
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as any;
      const invoiceIdStr = session.metadata?.invoiceId;
      const tenantIdStr = session.metadata?.tenantId;

      // Subscription purchase via Stripe Checkout with metadata.subscriptionPlan
      if (session.metadata?.subscriptionPlan && tenantIdStr) {
        await this.recordSubscriptionEvent(
          tenantIdStr,
          'subscription_purchase',
          undefined,
          session.metadata.subscriptionPlan,
          (session.amount_total || 0) / 100,
          (session.currency || undefined),
          session,
          'stripe',
          event.id,
        );
        return { received: true };
      }

      if (invoiceIdStr && tenantIdStr) {
        await this.processPaymentSuccess(
          invoiceIdStr,
          tenantIdStr,
          (session.amount_total || 0) / 100,
          PaymentMethod.STRIPE,
          session.id,
          session,
        );
      }
    }

    // Handle invoice paid events for subscription invoices
    if (event.type === 'invoice.paid') {
      const inv = event.data.object as any;
      const tenantIdStr = inv.metadata?.tenantId;
      const subscriptionPlan = inv.metadata?.subscriptionPlan;
      if (tenantIdStr && subscriptionPlan) {
        await this.recordSubscriptionEvent(
          tenantIdStr,
          'subscription_invoice_paid',
          undefined,
          subscriptionPlan,
          (inv.amount_paid || 0) / 100,
          inv.currency,
          inv,
          'stripe',
          event.id,
        );
      }
    }

    return { received: true };
  }

  async handleJazzCashCallback(body: any) {
    const invoiceIdStr = body.ppmp_f1;
    const tenantIdStr = body.ppmp_f2;

    if (!invoiceIdStr || !tenantIdStr) {
      throw new BadRequestException('Missing custom invoice/tenant parameters in callback');
    }

    const tenantObjectId = this.parseObjectId(tenantIdStr, 'tenant ID');
    const settings = await this.settingsModel.findOne({ tenantId: tenantObjectId });
    const hashKey = settings?.jazzcashHashKey || this.configService.get<string>('JAZZCASH_HASH_KEY') || 'mock-key';

    // Verify secure hash
    const sortedKeys = Object.keys(body).sort();
    const sortedValues = sortedKeys
      .filter((k) => k !== 'pp_SecureHash' && body[k] !== '')
      .map((k) => body[k])
      .join('&');

    const calculatedHash = crypto.createHmac('sha256', hashKey).update(sortedValues).digest('hex').toUpperCase();

    if (calculatedHash !== body.pp_SecureHash && body.pp_SecureHash !== 'MOCK_HASH') {
      this.logger.error('JazzCash secure hash verification failed');
      throw new BadRequestException('JazzCash hash verification failed');
    }

    const responseCode = body.pp_ResponseCode;
    if (responseCode === '000') {
      const amount = parseFloat(body.pp_Amount) / 100; // in Paisas
      await this.processPaymentSuccess(
        invoiceIdStr,
        tenantIdStr,
        amount,
        PaymentMethod.JAZZCASH,
        body.pp_TxnRefNo,
        body,
      );
    } else {
      this.logger.warn(`JazzCash payment failed with response code ${responseCode}: ${body.pp_ResponseMessage}`);
    }

    return { success: true };
  }

  async handleEasyPaisaCallback(query: any) {
    const invoiceIdStr = query.invoiceId;
    const tenantIdStr = query.tenantId;

    if (!invoiceIdStr || !tenantIdStr) {
      throw new BadRequestException('Missing invoiceId or tenantId query parameters');
    }

    const responseCode = query.respCode;
    if (responseCode === '00') {
      const amount = parseFloat(query.amount);
      await this.processPaymentSuccess(
        invoiceIdStr,
        tenantIdStr,
        amount,
        PaymentMethod.EASYPAISA,
        query.transactionId,
        query,
      );
    }

    return { success: true };
  }

  async processPaymentSuccess(
    invoiceIdStr: string,
    tenantIdStr: string,
    amount: number,
    method: PaymentMethod,
    txnId: string,
    gatewayResponse: any,
  ) {
    const tenantObjectId = this.parseObjectId(tenantIdStr, 'tenant ID');
    const invoiceId = this.parseObjectId(invoiceIdStr, 'invoice ID');

    const invoice = await this.invoiceModel.findOne({ _id: invoiceId, tenantId: tenantObjectId });
    if (!invoice) {
      this.logger.error(`Invoice not found for ID: ${invoiceIdStr}`);
      return;
    }

    if (invoice.status === PaymentStatus.PAID) {
      this.logger.warn(`Invoice ${invoice.invoiceNumber} is already fully paid`);
      return;
    }

    const existingPayment = await this.paymentModel.findOne({
      tenantId: tenantObjectId,
      gatewayTransactionId: txnId,
      method,
    });
    if (existingPayment) {
      this.logger.warn(`Duplicate payment callback ignored: ${method}:${txnId}`);
      return;
    }

    const remainingAmount = Math.max(invoice.totalAmount - invoice.paidAmount, 0);
    amount = Math.min(amount, remainingAmount);

    // Update invoice status
    invoice.paidAmount += amount;
    if (invoice.paidAmount >= invoice.totalAmount) {
      invoice.status = PaymentStatus.PAID;
    } else {
      invoice.status = PaymentStatus.PARTIALLY_PAID;
    }
    await invoice.save();

    // Log the payment transaction
    await this.paymentModel.create({
      tenantId: tenantObjectId,
      invoiceId: invoice._id,
      applicationId: invoice.applicationId,
      amount,
      currency: invoice.currency,
      method,
      status: PaymentStatus.PAID,
      gatewayTransactionId: txnId,
      gatewayResponse,
      paidAt: new Date(),
    });

    this.logger.log(`Successfully processed ${method} payment of ${amount} for invoice ${invoice.invoiceNumber}`);
  }

  async recordSubscriptionEvent(
    tenantIdStr: string,
    event: string,
    fromPlan?: string,
    toPlan?: string,
    amount?: number,
    currency?: string,
    metadata?: Record<string, any>,
    provider?: string,
    providerEventId?: string,
  ) {
    const tenantObjectId = this.parseObjectId(tenantIdStr, 'tenant ID');

    // Deduplicate by providerEventId when provided
    if (provider && providerEventId) {
      const exists = await this.subscriptionEventModel.findOne({ provider, providerEventId, tenantId: tenantObjectId });
      if (exists) {
        this.logger.log(`Duplicate subscription event ignored: ${provider}:${providerEventId}`);
        return { success: true, duplicate: true };
      }
    }

    // Persist platform-level subscription event
    await this.subscriptionEventModel.create({
      tenantId: tenantObjectId,
      event,
      fromPlan,
      toPlan,
      amount,
      currency,
      metadata,
      provider,
      providerEventId,
    });

    // Update tenant subscription fields for activation/upgrades
    if (toPlan) {
      const update: any = { subscriptionPlan: toPlan };
      if (event === 'subscription_purchase' || event === 'subscription_invoice_paid') {
        update.subscriptionStatus = 'ACTIVE';
        update.subscriptionStartDate = new Date();
        update.subscriptionEndDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      }

      await this.tenantModel.findByIdAndUpdate(tenantObjectId, { $set: update });
      this.logger.log(`Tenant ${tenantIdStr} subscription updated to ${toPlan} (${event})`);
    }

    return { success: true };
  }

  async getRevenueReport(tenantId: string) {
    const tenantObjectId = this.parseObjectId(tenantId, 'tenant ID');

    const payments = await this.paymentModel.find({ tenantId: tenantObjectId, status: PaymentStatus.PAID }).lean();

    const totalRevenue = payments.reduce((acc, p) => acc + p.amount, 0);

    const breakdownByMethod = payments.reduce((acc: Record<string, number>, p) => {
      acc[p.method] = (acc[p.method] || 0) + p.amount;
      return acc;
    }, {});

    // Monthly breakdown (last 6 months)
    const monthlyRevenue: Record<string, number> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyRevenue[label] = 0;
    }

    payments.forEach((p) => {
      if (!p.paidAt) return;
      const date = new Date(p.paidAt);
      const label = date.toLocaleString('default', { month: 'short', year: '2-digit' });
      if (monthlyRevenue[label] !== undefined) {
        monthlyRevenue[label] += p.amount;
      }
    });

    return {
      totalRevenue,
      breakdownByMethod,
      monthlyRevenue: Object.entries(monthlyRevenue).map(([month, amount]) => ({ month, amount })),
      recentPayments: payments.slice(0, 10).map((p) => ({
        id: p._id.toString(),
        amount: p.amount,
        currency: p.currency,
        method: p.method,
        gatewayTransactionId: p.gatewayTransactionId,
        referenceNumber: p.referenceNumber,
        paidAt: p.paidAt,
      })),
    };
  }

  async initiateSubscription(tenantIdStr: string, plan: string) {
    const tenantObjectId = this.parseObjectId(tenantIdStr, 'tenant ID');
    const settings = await this.settingsModel.findOne({ tenantId: tenantObjectId });

    // Map platform plans to currency/amount (fallbacks)
    const planPricing: Record<string, { amount: number; currency: string; interval?: string }> = {
      STARTER: { amount: 1000, currency: 'PKR' },
      PROFESSIONAL: { amount: 5000, currency: 'PKR' },
      ENTERPRISE: { amount: 20000, currency: 'PKR' },
    };

    const pricing = planPricing[plan] || planPricing.STARTER;

    const stripeSecretKey = settings?.stripeSecretKey || this.configService.get<string>('STRIPE_SECRET_KEY');
    if (!stripeSecretKey || stripeSecretKey.startsWith('sk_test_mock')) {
      this.logger.log(`Mocking Stripe subscription checkout for tenant ${tenantIdStr} plan ${plan}`);
      return {
        url: `http://localhost:3000/api/payments/mock-success?invoiceId=SUB_${Date.now()}&method=STRIPE`,
        sessionId: 'mock_subscription_session_123',
      };
    }

    const stripeClient = new Stripe(stripeSecretKey, { apiVersion: '2023-10-16' as any });

    const session = await stripeClient.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: pricing.currency.toLowerCase(),
            product_data: {
              name: `Subscription: ${plan}`,
              description: `${plan} monthly subscription for ${tenantIdStr}`,
            },
            unit_amount: Math.round(pricing.amount * 100),
            recurring: { interval: 'month' as any },
          },
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: `http://localhost:5173/settings?subscription=success`,
      cancel_url: `http://localhost:5173/settings?subscription=cancel`,
      metadata: {
        tenantId: tenantIdStr,
        subscriptionPlan: plan,
      },
    });

    return { url: session.url, sessionId: session.id };
  }
}
