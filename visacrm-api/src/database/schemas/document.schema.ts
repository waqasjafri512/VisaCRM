import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { DocumentStatus } from '@visacrm/shared';

export type DocumentDocument = HydratedDocument<Document>;

@Schema({ _id: true, timestamps: false })
export class DocumentReviewEntry {
  @Prop({ type: Types.ObjectId, required: true })
  reviewerId: Types.ObjectId;

  @Prop({ type: String, enum: DocumentStatus, required: true })
  status: DocumentStatus;

  @Prop()
  comments?: string;

  @Prop({ default: () => new Date() })
  reviewedAt: Date;
}

export const DocumentReviewEntrySchema = SchemaFactory.createForClass(DocumentReviewEntry);

@Schema({ timestamps: true, collection: 'documents' })
export class Document {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  tenantId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  applicationId: Types.ObjectId;

  // ---- File Info ----
  @Prop({ required: true })
  fileName: string;

  @Prop({ required: true })
  fileKey: string;

  @Prop({ required: true })
  fileSize: number;

  @Prop({ required: true })
  mimeType: string;

  // ---- Document Metadata ----
  @Prop({ required: true })
  documentType: string;

  @Prop({ required: true })
  documentLabel: string;

  @Prop({ type: String, enum: DocumentStatus, default: DocumentStatus.UPLOADED })
  status: DocumentStatus;

  // ---- Version Control ----
  @Prop({ default: 1 })
  version: number;

  @Prop({ type: Types.ObjectId })
  parentDocumentId?: Types.ObjectId;

  // ---- Expiry ----
  @Prop()
  expiryDate?: Date;

  @Prop({ default: false })
  expiryAlertSent: boolean;

  // ---- Upload Tracking ----
  @Prop({ type: Types.ObjectId, required: true })
  uploadedById: Types.ObjectId;

  @Prop({ default: () => new Date() })
  uploadedAt: Date;

  // ---- Embedded: Reviews ----
  @Prop({ type: [DocumentReviewEntrySchema], default: [] })
  reviews: DocumentReviewEntry[];
}

export const DocumentSchema = SchemaFactory.createForClass(Document);

// Indexes
DocumentSchema.index({ tenantId: 1, applicationId: 1 });
DocumentSchema.index({ tenantId: 1, status: 1 });
DocumentSchema.index({ expiryDate: 1 });
