import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { LeadNote, LeadNoteDocument } from '../../database/schemas/lead-note.schema';
import { User } from '../../database/schemas/user.schema';
import { LeadNoteInput } from '@visacrm/shared';

@Injectable()
export class LeadNotesService {
  constructor(
    @InjectModel(LeadNote.name)
    private readonly leadNoteModel: Model<LeadNoteDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
  ) {}

  private assertValidObjectId(value: string, name: string) {
    if (!Types.ObjectId.isValid(value)) {
      throw new BadRequestException(`Invalid ${name}`);
    }
    return new Types.ObjectId(value);
  }

  async findByLead(leadId: string): Promise<any[]> {
    const leadObjectId = this.assertValidObjectId(leadId, 'lead ID');

    const notes = await this.leadNoteModel
      .find({ leadId: leadObjectId })
      .sort({ createdAt: -1 })
      .lean();

    if (!notes.length) {
      return [];
    }

    const authorIds = [...new Set(notes.map((note) => note.authorId.toString()))].map(
      (id) => new Types.ObjectId(id),
    );

    const authors = await this.userModel
      .find({ _id: { $in: authorIds } })
      .lean();

    const authorMap = new Map<string, string>();
    for (const author of authors) {
      authorMap.set(author._id.toString(), `${author.firstName} ${author.lastName}`);
    }

    return notes.map((note) => ({
      ...note,
      authorName: authorMap.get(note.authorId.toString()) || 'Unknown',
    }));
  }

  async create(leadId: string, input: LeadNoteInput, user: any, tenantId: string): Promise<any> {
    if (!tenantId) {
      throw new BadRequestException('Tenant context is required');
    }

    const leadObjectId = this.assertValidObjectId(leadId, 'lead ID');
    const tenantObjectId = this.assertValidObjectId(tenantId, 'tenant ID');
    const authorObjectId = this.assertValidObjectId(user._id, 'user ID');

    const note = await this.leadNoteModel.create({
      tenantId: tenantObjectId,
      leadId: leadObjectId,
      authorId: authorObjectId,
      content: input.content,
      isPinned: input.isPinned ?? false,
    });

    return {
      ...note.toObject(),
      authorName: `${user.firstName} ${user.lastName}`,
    };
  }

  async remove(leadId: string, noteId: string, tenantId: string) {
    const leadObjectId = this.assertValidObjectId(leadId, 'lead ID');
    const noteObjectId = this.assertValidObjectId(noteId, 'note ID');
    const tenantObjectId = this.assertValidObjectId(tenantId, 'tenant ID');

    const result = await this.leadNoteModel.deleteOne({
      _id: noteObjectId,
      leadId: leadObjectId,
      tenantId: tenantObjectId,
    });

    if (result.deletedCount === 0) {
      throw new NotFoundException('Lead note not found');
    }

    return { success: true, message: 'Lead note deleted' };
  }
}
