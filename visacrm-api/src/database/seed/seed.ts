import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { Tenant } from '../schemas/tenant.schema';
import { User } from '../schemas/user.schema';
import { TenantSettings } from '../schemas/tenant-settings.schema';
import { TenantVisaType } from '../schemas/tenant-visa-type.schema';
import { Lead } from '../schemas/lead.schema';
import { VisaApplication } from '../schemas/visa-application.schema';
import { Invoice } from '../schemas/invoice.schema';
import { Payment } from '../schemas/payment.schema';
import { SystemRole, LeadStage, LeadSource, SubscriptionPlan, SubscriptionStatus, PaymentStatus, PaymentMethod, PaymentCurrency } from '@visacrm/shared';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  
  const tenantModel = app.get<Model<Tenant>>(getModelToken(Tenant.name));
  const userModel = app.get<Model<User>>(getModelToken(User.name));
  const settingsModel = app.get<Model<TenantSettings>>(getModelToken(TenantSettings.name));
  const visaTypeModel = app.get<Model<TenantVisaType>>(getModelToken(TenantVisaType.name));
  const leadModel = app.get<Model<Lead>>(getModelToken(Lead.name));
  const applicationModel = app.get<Model<VisaApplication>>(getModelToken(VisaApplication.name));
  const invoiceModel = app.get<Model<Invoice>>(getModelToken(Invoice.name));
  const paymentModel = app.get<Model<Payment>>(getModelToken(Payment.name));

  console.log('🌱 Starting database seeding...');

  // Clear collections to make it idempotent
  await tenantModel.deleteMany({});
  await userModel.deleteMany({});
  await settingsModel.deleteMany({});
  await visaTypeModel.deleteMany({});
  await leadModel.deleteMany({});
  await applicationModel.deleteMany({});
  await invoiceModel.deleteMany({});
  await paymentModel.deleteMany({});

  console.log('🧹 Cleared existing collections.');

  const passwordHash = await bcrypt.hash('Admin@123', 10);

  // 1. Create Admin Tenant & Super Admin User
  const adminTenant = await tenantModel.create({
    name: 'VisaCRM Platform Admin',
    slug: 'admin',
    email: 'admin@visacrm.com',
    isActive: true,
    subscriptionPlan: SubscriptionPlan.ENTERPRISE,
    subscriptionStatus: SubscriptionStatus.ACTIVE,
    maxStaff: 999,
    maxLeads: 99999,
    maxStorageGB: 100,
  });

  await userModel.create({
    tenantId: adminTenant._id,
    email: 'superadmin@visacrm.com',
    passwordHash,
    firstName: 'Super',
    lastName: 'Admin',
    role: SystemRole.SUPER_ADMIN,
    isActive: true,
  });

  console.log('✅ Created Super Admin Tenant and User');

  // 2. Create Demo Tenant (Apex Visa Consultants)
  const demoTenant = await tenantModel.create({
    name: 'Apex Visa Consultants',
    slug: 'apex',
    email: 'info@apexvisas.com',
    phone: '+923001234567',
    address: 'Gulberg III, Lahore, Pakistan',
    city: 'Lahore',
    country: 'PK',
    isActive: true,
    subscriptionPlan: SubscriptionPlan.PROFESSIONAL,
    subscriptionStatus: SubscriptionStatus.ACTIVE,
    maxStaff: 5,
    maxLeads: 500,
    maxStorageGB: 10,
  });

  // Create settings for demo tenant
  await settingsModel.create({
    tenantId: demoTenant._id,
    primaryColor: '#2563EB',
    accentColor: '#7C3AED',
    enableEmailNotifications: true,
    defaultCurrency: PaymentCurrency.PKR,
    invoicePrefix: 'APX-INV',
    applicationPrefix: 'APX-APP',
  });

  console.log('✅ Created Demo Tenant (Apex)');

  // 3. Create Users for Demo Tenant (Owner, Consultant, Doc Officer, Customer)
  const owner = await userModel.create({
    tenantId: demoTenant._id,
    email: 'owner@apexvisas.com',
    passwordHash,
    firstName: 'Waqas',
    lastName: 'Anjum',
    phone: '+923007654321',
    role: SystemRole.OWNER,
    isActive: true,
  });

  const consultant = await userModel.create({
    tenantId: demoTenant._id,
    email: 'consultant@apexvisas.com',
    passwordHash,
    firstName: 'Ali',
    lastName: 'Khan',
    phone: '+923123456789',
    role: SystemRole.CONSULTANT,
    isActive: true,
  });

  const docOfficer = await userModel.create({
    tenantId: demoTenant._id,
    email: 'doc@apexvisas.com',
    passwordHash,
    firstName: 'Sana',
    lastName: 'Ahmed',
    phone: '+923214567890',
    role: SystemRole.DOC_OFFICER,
    isActive: true,
  });

  const customer = await userModel.create({
    tenantId: demoTenant._id,
    email: 'customer@apexvisas.com',
    passwordHash,
    firstName: 'Muhammad',
    lastName: 'Irfan',
    phone: '+923331112222',
    role: SystemRole.CUSTOMER,
    isActive: true,
    cnic: '35201-1234567-1',
    passportNumber: 'MR1234567',
    dateOfBirth: new Date('1995-05-15'),
    nationality: 'Pakistani',
  });

  console.log('✅ Created Owner, Consultant, Doc Officer, and Customer users for Apex');

  // 4. Create Visa Types & Document Checklists
  const studyVisa = await visaTypeModel.create({
    tenantId: demoTenant._id,
    name: 'Canada Study Visa',
    country: 'CA',
    category: 'Study',
    processingTimeDays: 90,
    defaultServiceFee: 150000,
    currency: PaymentCurrency.PKR,
    isActive: true,
    documentChecklist: [
      { documentName: 'Passport Copy', description: 'Bio page copy, must be valid for at least 6 months', isRequired: true, sortOrder: 1 },
      { documentName: 'Letter of Acceptance (LOA)', description: 'Official DLI acceptance letter', isRequired: true, sortOrder: 2 },
      { documentName: 'Proof of Funds', description: 'Bank statement for past 6 months showing tuition + living expenses', isRequired: true, sortOrder: 3 },
      { documentName: 'Academic Transcripts', description: 'Attested degree/transcript of highest qualification', isRequired: true, sortOrder: 4 },
      { documentName: 'IELTS / Language Proof', description: 'Minimum 6.5 overall score sheet', isRequired: true, sortOrder: 5 },
    ]
  });

  const touristVisa = await visaTypeModel.create({
    tenantId: demoTenant._id,
    name: 'UK Visit Visa',
    country: 'GB',
    category: 'Tourist',
    processingTimeDays: 21,
    defaultServiceFee: 50000,
    currency: PaymentCurrency.PKR,
    isActive: true,
    documentChecklist: [
      { documentName: 'Passport Copy', description: 'All pages scan of valid passport', isRequired: true, sortOrder: 1 },
      { documentName: 'Bank Statement', description: 'Past 6 months personal bank statement with healthy balance', isRequired: true, sortOrder: 2 },
      { documentName: 'Travel Itinerary', description: 'Flight booking and hotel reservation', isRequired: false, sortOrder: 3 },
      { documentName: 'Employment Letter', description: 'NOC / Job letter from employer showing salary and leave approval', isRequired: true, sortOrder: 4 },
    ]
  });

  console.log('✅ Created Canada Study and UK Visit Visa Types');

  // 5. Create Sample Leads
  await leadModel.create([
    {
      tenantId: demoTenant._id,
      firstName: 'Zain',
      lastName: 'Arshad',
      email: 'zain@gmail.com',
      phone: '+923004445555',
      stage: LeadStage.NEW_LEAD,
      source: LeadSource.FACEBOOK,
      destinationCountry: 'CA',
      visaTypeId: studyVisa._id,
      consultantId: consultant._id,
      createdById: owner._id,
      priority: 1,
      notes: 'Interested in Canada Masters programs. Wants to apply for Fall intake.',
    },
    {
      tenantId: demoTenant._id,
      firstName: 'Ayesha',
      lastName: 'Malik',
      email: 'ayesha.malik@outlook.com',
      phone: '+923019998888',
      stage: LeadStage.CONTACTED,
      source: LeadSource.REFERRAL,
      destinationCountry: 'GB',
      visaTypeId: touristVisa._id,
      consultantId: consultant._id,
      createdById: consultant._id,
      priority: 0,
      notes: 'Wants to visit UK for summer holidays with family. Bank statement seems good.',
    },
    {
      tenantId: demoTenant._id,
      firstName: 'Muhammad',
      lastName: 'Irfan',
      email: 'customer@apexvisas.com',
      phone: '+923331112222',
      stage: LeadStage.DOCUMENTS_SUBMITTED,
      source: LeadSource.GOOGLE,
      destinationCountry: 'CA',
      visaTypeId: studyVisa._id,
      consultantId: consultant._id,
      createdById: consultant._id,
      isConverted: true,
      priority: 2,
    }
  ]);

  console.log('✅ Created Sample Leads');

  // 6. Create Visa Application for Muhammad Irfan (converted customer)
  const application = await applicationModel.create({
    tenantId: demoTenant._id,
    applicationNumber: 'APX-APP-2026-0001',
    applicantId: customer._id,
    consultantId: consultant._id,
    destinationCountry: 'CA',
    visaTypeId: studyVisa._id,
    stage: LeadStage.DOCUMENTS_SUBMITTED,
    serviceFee: 150000,
    currency: PaymentCurrency.PKR,
    notes: 'Canada Study application for Fall 2026. Document checklist in progress.',
  });

  console.log('✅ Created Visa Application for converted customer');

  // 7. Create Invoice and Payment
  const invoice = await invoiceModel.create({
    tenantId: demoTenant._id,
    applicationId: application._id,
    invoiceNumber: 'APX-INV-2026-0001',
    subtotal: 150000,
    totalAmount: 150000,
    paidAmount: 50000,
    currency: PaymentCurrency.PKR,
    status: PaymentStatus.PARTIALLY_PAID,
    dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), // 15 days from now
    lineItems: [
      { description: 'Consultancy Service Fee - Canada Study Visa', quantity: 1, unitPrice: 150000, totalPrice: 150000 }
    ]
  });

  await paymentModel.create({
    tenantId: demoTenant._id,
    invoiceId: invoice._id,
    applicationId: application._id,
    amount: 50000,
    currency: PaymentCurrency.PKR,
    method: PaymentMethod.BANK_TRANSFER,
    status: PaymentStatus.PAID,
    referenceNumber: 'TXN-987654321',
    receivedById: owner._id,
    paidAt: new Date(),
    notes: 'Initial deposit paid via bank transfer.'
  });

  console.log('✅ Created Invoice and Partial Payment');
  console.log('🎉 Database seeding completed successfully!');

  await app.close();
}

bootstrap();
