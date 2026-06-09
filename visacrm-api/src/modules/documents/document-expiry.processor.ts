import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { DocumentExpiryService } from './document-expiry.service';

@Processor('document-expiry')
export class DocumentExpiryProcessor extends WorkerHost {
  constructor(private readonly expiryService: DocumentExpiryService) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    if (job.name === 'scan-expiry') {
      await this.expiryService.handleExpiryCheck();
    }
  }
}
