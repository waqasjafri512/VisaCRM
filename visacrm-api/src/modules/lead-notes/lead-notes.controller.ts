import { Body, Controller, Delete, Get, Param, Post, UsePipes } from '@nestjs/common';
import { LeadNotesService } from './lead-notes.service';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { leadNoteSchema } from '@visacrm/shared';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('leads/:leadId/notes')
export class LeadNotesController {
  constructor(private readonly leadNotesService: LeadNotesService) {}

  @Get()
  async findAll(@Param('leadId') leadId: string): Promise<any[]> {
    return this.leadNotesService.findByLead(leadId);
  }

  @Post()
  @UsePipes(new ZodValidationPipe(leadNoteSchema))
  async create(
    @Param('leadId') leadId: string,
    @Body() body: any,
    @CurrentUser() user: any,
    @CurrentTenant('_id') tenantId: string,
  ): Promise<any> {
    return this.leadNotesService.create(leadId, body, user, tenantId);
  }

  @Delete(':noteId')
  async delete(
    @Param('leadId') leadId: string,
    @Param('noteId') noteId: string,
    @CurrentTenant('_id') tenantId: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.leadNotesService.remove(leadId, noteId, tenantId);
  }
}
