import { Body, Controller, Get, Param, Patch, Query, UsePipes } from '@nestjs/common';
import { VisaApplicationsService } from './visa-applications.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { LeadStage } from '@visacrm/shared';
import { z } from 'zod';

const listApplicationsSchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  search: z.string().optional(),
  stage: z.nativeEnum(LeadStage).optional(),
  consultantId: z.string().optional(),
}).transform((value) => ({
  page: value.page ? Number(value.page) : undefined,
  limit: value.limit ? Number(value.limit) : undefined,
  search: value.search?.trim(),
  stage: value.stage,
  consultantId: value.consultantId?.trim(),
}));

const updateApplicationStageSchema = z.object({
  stage: z.nativeEnum(LeadStage),
  note: z.string().trim().optional(),
});

@Controller('applications')
export class VisaApplicationsController {
  constructor(private readonly applicationsService: VisaApplicationsService) {}

  @Get()
  @UsePipes(new ZodValidationPipe(listApplicationsSchema))
  async findAll(@Query() query: any, @CurrentUser() user: any) {
    return this.applicationsService.findAll(query, user);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.applicationsService.findOne(id, user);
  }

  @Patch(':id/stage')
  @UsePipes(new ZodValidationPipe(updateApplicationStageSchema))
  async updateStage(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.applicationsService.updateStage(id, body.stage, body.note, user);
  }
}
