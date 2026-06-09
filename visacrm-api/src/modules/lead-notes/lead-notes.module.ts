import { Module } from '@nestjs/common';
import { LeadNotesController } from './lead-notes.controller';
import { LeadNotesService } from './lead-notes.service';

@Module({
  providers: [LeadNotesService],
  controllers: [LeadNotesController],
})
export class LeadNotesModule {}
