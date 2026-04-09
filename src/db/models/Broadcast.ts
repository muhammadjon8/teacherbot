import { Schema, model, Document, Types } from 'mongoose';

export type BroadcastType = 'text' | 'photo' | 'document' | 'audio';

export interface BroadcastItem {
  type: BroadcastType;
  textContent?: string;
  fileId?: string;
}

export interface IBroadcast extends Document {
  _id: Types.ObjectId;
  teacherId: Types.ObjectId; // Reference to Teacher
  groupId: Types.ObjectId; // Reference to Group
  items: BroadcastItem[];
  sentAt: Date;
  trackingMessageId?: number;
  totalSentCount: number;
  acknowledgedCount: number;
}

const BroadcastItemSchema = new Schema<BroadcastItem>({
  type: { type: String, enum: ['text', 'photo', 'document', 'audio'], required: true },
  textContent: { type: String },
  fileId: { type: String },
});

const BroadcastSchema = new Schema<IBroadcast>({
  teacherId: { type: Schema.Types.ObjectId, ref: 'Teacher', required: true },
  groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
  items: { type: [BroadcastItemSchema], required: true },
  sentAt: { type: Date, default: Date.now },
  trackingMessageId: { type: Number },
  totalSentCount: { type: Number, required: true },
  acknowledgedCount: { type: Number, default: 0 },
});

export const Broadcast = model<IBroadcast>('Broadcast', BroadcastSchema);
