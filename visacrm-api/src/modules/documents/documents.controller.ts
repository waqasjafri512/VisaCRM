import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseInterceptors, UsePipes, UploadedFile, Res, HttpStatus } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { z } from 'zod';
import { DocumentsService } from './documents.service';
import { DocumentExpiryService } from './document-expiry.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { SystemRole } from '@visacrm/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateDocumentInput, DocumentStatus, reviewDocumentSchema, createDocumentSchema } from '@visacrm/shared';

const listDocumentsSchema = z.object({
  applicationId: z.string().trim().optional(),
  status: z.nativeEnum(DocumentStatus).optional(),
  documentType: z.string().trim().optional(),
}).transform((value) => ({
  applicationId: value.applicationId,
  status: value.status,
  documentType: value.documentType,
}));

const documentReviewSchema = reviewDocumentSchema;

@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documentsService: DocumentsService,
    private readonly expiryService: DocumentExpiryService,
  ) {}

  @Get()
  @UsePipes(new ZodValidationPipe(listDocumentsSchema))
  async findAll(@Query() query: any, @CurrentTenant('_id') tenantId: string, @CurrentUser() user: any) {
    return this.documentsService.findAll({
      tenantId,
      applicationId: query.applicationId,
      status: query.status,
      documentType: query.documentType,
    }, user);
  }

  @Get('checklist/:applicationId')
  async getChecklist(
    @Param('applicationId') applicationId: string,
    @CurrentTenant('_id') tenantId: string,
    @CurrentUser() user: any,
  ) {
    return this.documentsService.getChecklist(applicationId, tenantId, user);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.documentsService.findOne(id, user);
  }

  @Get(':id/download-url')
  async getDownloadUrl(@Param('id') id: string, @CurrentUser() user: any) {
    return this.documentsService.getDownloadUrl(id, user);
  }

  @Get(':id/download')
  async downloadFile(@Param('id') id: string, @Res() res: any, @CurrentUser() user: any) {
    const doc = await this.documentsService.findOne(id, user);
    const fileUrl = doc.fileKey;
    if (!fileUrl) {
      return res.status(HttpStatus.BAD_REQUEST).json({ message: 'Document file URL is not available' });
    }

    // Stream the remote file to the client to avoid exposing direct URLs or CORS issues
    const protocol = fileUrl.startsWith('https') ? require('https') : require('http');
    protocol.get(fileUrl, (streamRes: any) => {
      res.status(streamRes.statusCode || 200);
      if (streamRes.headers['content-type']) {
        res.setHeader('Content-Type', streamRes.headers['content-type']);
      }
      if (streamRes.headers['content-length']) {
        res.setHeader('Content-Length', streamRes.headers['content-length']);
      }
      streamRes.pipe(res);
    }).on('error', (err: any) => {
      res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ message: 'Failed to stream file', error: err.message });
    });
  }

  @Post('expiry/trigger')
  @Roles(SystemRole.SUPER_ADMIN, SystemRole.OWNER, SystemRole.DOC_OFFICER)
  async triggerExpiryCheck() {
    await this.expiryService.handleExpiryCheck();
    return { success: true };
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @UsePipes(new ZodValidationPipe(createDocumentSchema))
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: CreateDocumentInput,
    @CurrentUser() user: any,
    @CurrentTenant('_id') tenantId: string,
  ) {
    return this.documentsService.create(file, body, user, tenantId);
  }

  @Post(':id/versions')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @UsePipes(new ZodValidationPipe(createDocumentSchema))
  async uploadVersion(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: CreateDocumentInput,
    @CurrentUser() user: any,
    @CurrentTenant('_id') tenantId: string,
  ) {
    return this.documentsService.createVersion(id, file, body, user, tenantId);
  }

  @Patch(':id/review')
  @UsePipes(new ZodValidationPipe(documentReviewSchema))
  async reviewDocument(
    @Param('id') id: string,
    @Body() body: any,
    @CurrentUser() user: any,
  ) {
    return this.documentsService.reviewDocument(id, body, user);
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.documentsService.deleteDocument(id, user);
  }

}
