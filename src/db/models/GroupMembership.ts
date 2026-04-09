import { Schema, model, Document, Types } from 'mongoose';

export type GroupMembershipStatus = 'pending' | 'approved' | 'rejected' | 'removed';

export interface IGroupMembership extends Document {
  studentId: Types.ObjectId; // Reference to Student
  groupId: Types.ObjectId; // Reference to Group
  status: GroupMembershipStatus;
  requestedAt: Date;
  resolvedAt?: Date;
}

const GroupMembershipSchema = new Schema<IGroupMembership>({
  studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
  groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'removed'], required: true },
  requestedAt: { type: Date, default: Date.now },
  resolvedAt: { type: Date },
});

export const GroupMembership = model<IGroupMembership>('GroupMembership', GroupMembershipSchema);
