import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { DocumentsService } from './documents.service';
import { DocumentsController } from './documents.controller';
import { CloudinaryService } from '../../common/services/cloudinary.service';
import { DocumentExpiryService } from './document-expiry.service';
import { DocumentExpiryProcessor } from './document-expiry.processor';

@Module({
  imports: [
    ...(process.env.REDIS_ENABLED === 'true'
      ? [
          BullModule.registerQueue({
            name: 'document-expiry',
          }),
        ]
      : []),
  ],
  providers: [
    DocumentsService,
    CloudinaryService,
    DocumentExpiryService,
    ...(process.env.REDIS_ENABLED === 'true' ? [DocumentExpiryProcessor] : []),
  ],
  controllers: [DocumentsController],
  exports: [DocumentsService],
})
export class DocumentsModule {}
