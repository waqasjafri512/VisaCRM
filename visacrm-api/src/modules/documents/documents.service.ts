import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { DocumentStatus, CreateDocumentInput, DocumentResponse, ReviewDocumentInput, SystemRole } from '@visacrm/shared';
import { Document, DocumentDocument } from '../../database/schemas/document.schema';
import { VisaApplication, VisaApplicationDocument } from '../../database/schemas/visa-application.schema';
import { TenantVisaType, TenantVisaTypeDocument } from '../../database/schemas/tenant-visa-type.schema';
import { User } from '../../database/schemas/user.schema';
import { CloudinaryService } from '../../common/services/cloudinary.service';

@Injectable()
export class DocumentsService {
  constructor(
    @InjectModel(Document.name)
    private readonly documentModel: Model<DocumentDocument>,
    @InjectModel(VisaApplication.name)
    private readonly applicationModel: Model<VisaApplicationDocument>,
    @InjectModel(TenantVisaType.name)
    private readonly visaTypeModel: Model<TenantVisaTypeDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    private readonly configService: ConfigService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  private assertValidObjectId(value: string, name: string) {
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException(`Invalid ${name}`);
    }
    return new Types.ObjectId(value);
  }

  private async validateApplicationOwnership(applicationId: string | Types.ObjectId, user: any) {
    if (user.role === SystemRole.CUSTOMER) {
      const app = await this.applicationModel.findOne({
        _id: new Types.ObjectId(applicationId),
        applicantId: new Types.ObjectId(user._id),
      }).lean();
      if (!app) {
        throw new NotFoundException('Application not found or access denied');
      }
    }
  }

  private async assertDocumentOwnership(document: any, user: any) {
    if (user.role === SystemRole.CUSTOMER) {
      const app = await this.applicationModel.findOne({
        _id: document.applicationId,
        applicantId: new Types.ObjectId(user._id),
      }).lean();
      if (!app) {
        throw new NotFoundException('Document not found or access denied');
      }
    }
  }

  private buildStorageKey(tenantId: string, applicationId: string, documentId: string, fileName: string) {
    return `${tenantId}/${applicationId}/${documentId}/${encodeURIComponent(fileName)}`;
  }

  private assertValidFile(file: Express.Multer.File) {
    const allowedMimeTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    const maxSize = 10 * 1024 * 1024;

    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException('Only PDF, JPG, JPEG and PNG documents are allowed');
    }

    if (file.size > maxSize) {
      throw new BadRequestException('Document file size must not exceed 10MB');
    }
  }

  private buildDocumentResponse(document: any): DocumentResponse {
    const reviews = (document.reviews || []).map((review: any) => ({
      _id: review._id?.toString(),
      reviewerId: review.reviewerId?.toString(),
      reviewerName: review.reviewerName,
      status: review.status,
      comments: review.comments,
      reviewedAt: review.reviewedAt ? new Date(review.reviewedAt).toISOString() : undefined,
    }));

    return {
      _id: document._id.toString(),
      tenantId: document.tenantId.toString(),
      applicationId: document.applicationId.toString(),
      fileName: document.fileName,
      fileKey: document.fileKey,
      fileSize: document.fileSize,
      mimeType: document.mimeType,
      documentType: document.documentType,
      documentLabel: document.documentLabel,
      status: document.status,
      version: document.version,
      parentDocumentId: document.parentDocumentId?.toString(),
      expiryDate: document.expiryDate ? new Date(document.expiryDate).toISOString() : undefined,
      expiryAlertSent: document.expiryAlertSent,
      uploadedById: document.uploadedById.toString(),
      uploadedByName: document.uploadedByName,
      uploadedAt: document.uploadedAt ? new Date(document.uploadedAt).toISOString() : new Date().toISOString(),
      reviews,
      createdAt: document.createdAt ? new Date(document.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: document.updatedAt ? new Date(document.updatedAt).toISOString() : new Date().toISOString(),
    };
  }

  async findAll(
    query: { tenantId: string; applicationId?: string; status?: DocumentStatus; documentType?: string },
    user: any,
  ) {
    const tenantObjectId = this.assertValidObjectId(query.tenantId, 'tenant ID');
    const filter: any = { tenantId: tenantObjectId };

    if (user.role === SystemRole.CUSTOMER) {
      if (query.applicationId) {
        await this.validateApplicationOwnership(query.applicationId, user);
        filter.applicationId = this.assertValidObjectId(query.applicationId, 'application ID');
      } else {
        const apps = await this.applicationModel
          .find({ applicantId: new Types.ObjectId(user._id) })
          .select('_id')
          .lean();
        const appIds = apps.map((a) => a._id);
        if (appIds.length === 0) {
          return [];
        }
        filter.applicationId = { $in: appIds };
      }
    } else {
      if (query.applicationId) {
        filter.applicationId = this.assertValidObjectId(query.applicationId, 'application ID');
      }
    }

    if (query.status) {
      filter.status = query.status;
    }
    if (query.documentType) {
      filter.documentType = query.documentType;
    }

    const documents = await this.documentModel.find(filter).sort({ uploadedAt: -1 }).lean();
    return documents.map((document) => this.buildDocumentResponse(document));
  }

  async findOne(id: string, user: any) {
    const documentId = this.assertValidObjectId(id, 'document ID');
    const document = await this.documentModel.findById(documentId).lean();
    if (!document) {
      throw new NotFoundException('Document not found');
    }
    await this.assertDocumentOwnership(document, user);
    return this.buildDocumentResponse(document);
  }

  async create(file: Express.Multer.File, input: CreateDocumentInput, user: any, tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('Tenant ID is required');
    }
    if (!file) {
      throw new BadRequestException('Document file is required');
    }
    this.assertValidFile(file);

    const applicationId = this.assertValidObjectId(input.applicationId, 'application ID');
    await this.validateApplicationOwnership(applicationId, user);

    const tenantObjectId = this.assertValidObjectId(tenantId, 'tenant ID');
    const uploadedByObjectId = this.assertValidObjectId(user._id, 'user ID');

    const folder = `tenants/${tenantId}/applications/${input.applicationId}`;
    const uploadResult = await this.cloudinaryService.uploadBuffer(file.buffer, file.originalname, folder);

    const document = await this.documentModel.create({
      tenantId: tenantObjectId,
      applicationId,
      fileName: input.fileName || file.originalname,
      fileKey: uploadResult.secure_url,
      fileSize: file.size,
      mimeType: file.mimetype,
      documentType: input.documentType,
      documentLabel: input.documentLabel,
      expiryDate: input.expiryDate ? new Date(input.expiryDate) : undefined,
      status: DocumentStatus.UPLOADED,
      version: 1,
      uploadedById: uploadedByObjectId,
      uploadedAt: new Date(),
      reviews: [],
      expiryAlertSent: false,
    });

    return this.buildDocumentResponse(document.toObject());
  }

  async createVersion(parentDocumentId: string, file: Express.Multer.File, input: CreateDocumentInput, user: any, tenantId: string) {
    const parentId = this.assertValidObjectId(parentDocumentId, 'parent document ID');
    const parent = await this.documentModel.findOne({ _id: parentId, tenantId: new Types.ObjectId(tenantId) }).lean();
    if (!parent) {
      throw new NotFoundException('Parent document not found');
    }

    const created = await this.create(file, input, user, tenantId);
    const updated = await this.documentModel.findByIdAndUpdate(
      created._id,
      {
        $set: {
          parentDocumentId: parent._id,
          version: (parent.version || 1) + 1,
        },
      },
      { new: true },
    ).lean();

    return this.buildDocumentResponse(updated);
  }

  async reviewDocument(id: string, input: ReviewDocumentInput, user: any) {
    const documentId = this.assertValidObjectId(id, 'document ID');
    const document = await this.documentModel.findById(documentId);
    if (!document) {
      throw new NotFoundException('Document not found');
    }

    if (user.role === SystemRole.CUSTOMER) {
      throw new BadRequestException('Customers cannot review documents');
    }

    document.status = input.status;
    document.reviews.push({
      reviewerId: new Types.ObjectId(user._id),
      status: input.status,
      comments: input.comments,
      reviewedAt: new Date(),
    } as any);
    await document.save();

    return this.buildDocumentResponse(document.toObject());
  }

  async deleteDocument(id: string, user: any) {
    const doc = await this.findOne(id, user);

    if (user.role === SystemRole.CUSTOMER && doc.status !== DocumentStatus.UPLOADED) {
      throw new BadRequestException('Cannot delete documents that have been reviewed or are under processing');
    }

    const documentId = this.assertValidObjectId(id, 'document ID');
    const result = await this.documentModel.deleteOne({ _id: documentId });
    if (result.deletedCount === 0) {
      throw new NotFoundException('Document not found');
    }
    return { success: true, message: 'Document removed' };
  }

  async getDownloadUrl(id: string, user: any) {
    const document = await this.findOne(id, user);

    const fileUrl = document.fileKey;
    if (!fileUrl) {
      throw new BadRequestException('Document file URL is not available');
    }

    return { url: fileUrl };
  }

  async getChecklist(applicationId: string, tenantId: string, user: any) {
    const applicationObjectId = this.assertValidObjectId(applicationId, 'application ID');
    await this.validateApplicationOwnership(applicationObjectId, user);

    const tenantObjectId = this.assertValidObjectId(tenantId, 'tenant ID');

    const application = await this.applicationModel.findOne({ _id: applicationObjectId, tenantId: tenantObjectId }).lean();
    if (!application) {
      throw new NotFoundException('Application not found');
    }
    if (!application.visaTypeId) {
      throw new BadRequestException('Application does not have a visa type assigned');
    }

    const visaType = await this.visaTypeModel
      .findOne({ _id: application.visaTypeId, tenantId: tenantObjectId })
      .lean();
    if (!visaType) {
      throw new NotFoundException('Visa type checklist not found');
    }

    const documents = await this.documentModel
      .find({ tenantId: tenantObjectId, applicationId: applicationObjectId })
      .lean();

    const checklist = visaType.documentChecklist.map((item) => {
      const matched = documents.find(
        (doc) =>
          doc.documentType === item.documentName ||
          doc.documentLabel === item.documentName,
      );

      return {
        documentName: item.documentName,
        description: item.description,
        isRequired: item.isRequired,
        sortOrder: item.sortOrder,
        uploaded: Boolean(matched),
        status: matched?.status,
        documentId: matched?._id?.toString(),
      };
    });

    const requiredItems = checklist.filter((item) => item.isRequired);
    const completedRequired = requiredItems.filter((item) => item.uploaded).length;
    const progress = checklist.length ? Math.round((completedRequired / checklist.length) * 100) : 0;

    return {
      applicationId: application._id.toString(),
      visaTypeId: application.visaTypeId.toString(),
      checklist,
      progress,
      totalDocuments: documents.length,
    };
  }
}
