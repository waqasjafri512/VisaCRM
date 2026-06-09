import { Body, Controller, Get, Param, Patch, Post, Query, UsePipes } from '@nestjs/common';
import { LeadsService } from './leads.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  bulkAssignConsultantSchema,
  createApplicationSchema,
  createLeadSchema,
  LeadSource,
  LeadStage,
  updateLeadSchema,
} from '@visacrm/shared';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { z } from 'zod';

const listLeadsSchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  search: z.string().optional(),
  stage: z.nativeEnum(LeadStage).optional(),
  source: z.nativeEnum(LeadSource).optional(),
  consultantId: z.string().optional(),
}).transform((value) => ({
  page: value.page ? Number(value.page) : undefined,
  limit: value.limit ? Number(value.limit) : undefined,
  search: value.search?.trim(),
  stage: value.stage,
  source: value.source,
  consultantId: value.consultantId?.trim(),
}));

const changeStageSchema = z.object({
  stage: z.nativeEnum(LeadStage),
  note: z.string().trim().optional(),
});

const bulkChangeStageSchema = z.object({
  leadIds: z.array(z.string().min(1)).min(1),
  stage: z.nativeEnum(LeadStage),
  note: z.string().trim().optional(),
});

@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get()
  @UsePipes(new ZodValidationPipe(listLeadsSchema))
  async findAll(@Query() query: any) {
    return this.leadsService.findAll(query);
  }

  @Get('pipeline')
  async getPipelineSummary() {
    return this.leadsService.getPipelineSummary();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.leadsService.findOne(id);
  }

  @Post()
  @UsePipes(new ZodValidationPipe(createLeadSchema))
  async create(@Body() body: any, @CurrentUser() user: any, @CurrentTenant('_id') tenantId: string) {
    return this.leadsService.create(body, user, tenantId);
  }

  @Patch(':id')
  @UsePipes(new ZodValidationPipe(updateLeadSchema))
  async update(@Param('id') id: string, @Body() body: any) {
    return this.leadsService.update(id, body);
  }

  @Patch(':id/stage')
  @UsePipes(new ZodValidationPipe(changeStageSchema))
  async changeStage(
    @Param('id') id: string,
    @Body() body: any,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.changeStage(id, body.stage, body.note, user);
  }

  @Patch('bulk/stage')
  @UsePipes(new ZodValidationPipe(bulkChangeStageSchema))
  async bulkChangeStage(
    @Body() body: any,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.bulkChangeStage(body.leadIds, body.stage, body.note, user);
  }

  @Patch('bulk/consultant')
  @UsePipes(new ZodValidationPipe(bulkAssignConsultantSchema))
  async bulkAssignConsultant(
    @Body() body: any,
  ) {
    return this.leadsService.bulkAssignConsultant(body.leadIds, body.consultantId);
  }

  @Get('consultants')
  async findConsultants() {
    return this.leadsService.findConsultants();
  }

  @Patch(':id/consultant')
  @UsePipes(new ZodValidationPipe(z.object({ consultantId: z.string().trim().min(1) })))
  async assignConsultant(
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.leadsService.assignConsultant(id, body.consultantId);
  }

  @Post(':id/convert')
  @UsePipes(new ZodValidationPipe(createApplicationSchema))
  async convertLead(
    @Param('id') id: string,
    @Body() body: any,
    @CurrentUser() user: any,
  ) {
    return this.leadsService.convertToApplication(id, body, user);
  }
}
