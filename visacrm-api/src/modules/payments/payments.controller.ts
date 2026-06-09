import { Body, Controller, Get, Param, Patch, Post, Query, UsePipes, Req, Res, Headers, HttpStatus } from '@nestjs/common';
import { InvoiceService } from './invoice.service';
import { PaymentsService } from './payments.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SystemRole, PaymentMethod } from '@visacrm/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { createInvoiceSchema, createManualPaymentSchema } from '@visacrm/shared';
import { z } from 'zod';

const initiatePaymentSchema = z.object({
  invoiceId: z.string().trim().min(1, 'Invoice ID is required'),
  method: z.nativeEnum(PaymentMethod),
});

@Controller()
export class PaymentsController {
  constructor(
    private readonly invoiceService: InvoiceService,
    private readonly paymentsService: PaymentsService,
  ) {}

  // ---- Invoices ----
  @Get('invoices')
  async getInvoices(
    @Query('applicationId') applicationId: string,
    @Query('status') status: any,
    @CurrentTenant('_id') tenantId: string,
    @CurrentUser() user: any,
  ) {
    return this.invoiceService.findAll({
      tenantId,
      applicationId,
      status,
    }, user);
  }

  @Post('invoices')
  @Roles(SystemRole.OWNER, SystemRole.CONSULTANT)
  @UsePipes(new ZodValidationPipe(createInvoiceSchema))
  async createInvoice(@Body() body: any, @CurrentTenant('_id') tenantId: string) {
    return this.invoiceService.create(body, tenantId);
  }

  @Get('invoices/:id')
  async getInvoice(
    @Param('id') id: string,
    @CurrentTenant('_id') tenantId: string,
    @CurrentUser() user: any,
  ) {
    return this.invoiceService.findOne(id, tenantId, user);
  }

  @Post('invoices/:id/send-reminder')
  @Roles(SystemRole.OWNER, SystemRole.CONSULTANT)
  async sendReminder(@Param('id') id: string, @CurrentTenant('_id') tenantId: string) {
    return this.invoiceService.sendPaymentReminder(id, tenantId);
  }

  // ---- Payments Initiation & Records ----
  @Post('payments/initiate')
  @UsePipes(new ZodValidationPipe(initiatePaymentSchema))
  async initiatePayment(@Body() body: any, @CurrentTenant('_id') tenantId: string) {
    return this.paymentsService.initiatePayment(body.invoiceId, body.method, tenantId);
  }

  @Post('payments/manual')
  @Roles(SystemRole.OWNER, SystemRole.CONSULTANT)
  @UsePipes(new ZodValidationPipe(createManualPaymentSchema))
  async recordManualPayment(
    @Body() body: any,
    @CurrentUser() user: any,
    @CurrentTenant('_id') tenantId: string,
  ) {
    return this.invoiceService.recordManualPayment(
      body.invoiceId,
      body.amount,
      body.method,
      body.referenceNumber,
      body.notes,
      user,
      tenantId,
    );
  }

  @Post('payments/initiate-subscription')
  @Roles(SystemRole.OWNER)
  async initiateSubscription(@Body() body: any, @CurrentTenant('_id') tenantId: string) {
    const { plan } = body;
    return this.paymentsService.initiateSubscription(tenantId, plan);
  }

  @Get('payments/revenue')
  @Roles(SystemRole.OWNER)
  async getRevenueReport(@CurrentTenant('_id') tenantId: string) {
    return this.paymentsService.getRevenueReport(tenantId);
  }

  // ---- Webhooks & Callbacks ----
  @Post('payments/webhook/stripe')
  @Public()
  async stripeWebhook(
    @Req() req: any,
    @Headers('stripe-signature') signature: string,
  ) {
    // Prefer raw body when available (middleware may set req.rawBody)
    const rawBodyCandidate = req.rawBody || req['rawBody'] || req['rawBodyString'];
    const rawBody = rawBodyCandidate ? rawBodyCandidate.toString() : (typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    return this.paymentsService.handleStripeWebhook(rawBody, signature);
  }

  @Post('payments/webhook/jazzcash')
  @Public()
  async jazzCashCallback(@Body() body: any, @Res() res: any) {
    await this.paymentsService.handleJazzCashCallback(body);
    // Redirect customer back to application page with status info
    const invoice = await this.invoiceService.findOne(body.ppmp_f1, body.ppmp_f2);
    return res.redirect(`http://localhost:5173/applications/${invoice.applicationId}?payment=success`);
  }

  @Get('payments/webhook/easypaisa')
  @Public()
  async easyPaisaCallback(@Query() query: any, @Res() res: any) {
    await this.paymentsService.handleEasyPaisaCallback(query);
    const invoice = await this.invoiceService.findOne(query.invoiceId, query.tenantId);
    return res.redirect(`http://localhost:5173/applications/${invoice.applicationId}?payment=success`);
  }

  // Helper for mock success redirect during local testing/demo
  @Get('payments/mock-success')
  @Public()
  async mockSuccess(
    @Query('invoiceId') invoiceId: string,
    @Query('method') method: PaymentMethod,
    @Res() res: any,
  ) {
    const invoice = await this.invoiceService.findOne(invoiceId, 'apex'); // Default fallback tenant lookup (e.g. from seed)
    await this.paymentsService.processPaymentSuccess(
      invoiceId,
      invoice.tenantId.toString(),
      invoice.totalAmount - invoice.paidAmount,
      method,
      `MOCK_TXN_${Date.now()}`,
      { mock: true },
    );
    return res.redirect(`http://localhost:5173/applications/${invoice.applicationId}?payment=success`);
  }

  // Admin-only: reconcile subscription manually (useful for offline payment providers)
  @Post('payments/reconcile-subscription')
  @Roles(SystemRole.SUPER_ADMIN)
  async reconcileSubscription(@Body() body: any) {
    const { tenantId, event, fromPlan, toPlan, amount, currency, metadata } = body;
    return this.paymentsService.recordSubscriptionEvent(tenantId, event, fromPlan, toPlan, amount, currency, metadata);
  }
}
