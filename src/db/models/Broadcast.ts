import { Schema, model, Document, Types } from 'mongoose';

export type BroadcastType = 'text' | 'photo' | 'document' | 'audio';

export interface BroadcastItem {
  type: BroadcastType;
  textContent?: string;
  fileId?: string;
}

export interface IBroadcast extends Document {
  _id: Types.ObjectId;
  teacherId: number;
  items: BroadcastItem[];
  sentAt: Date;
  trackingMessageId?: number;
  totalSentCount: number;
  acknowledgedCount: number;
}

const BroadcastSchema = new Schema<IBroadcast>({
  teacherId: { type: Number, required: true },
  items: [
    {
      type: { type: String, enum: ['text', 'photo', 'document', 'audio'], required: true },
      textContent: { type: String },
      fileId: { type: String },
    },
  ],
  sentAt: { type: Date, default: Date.now },
  trackingMessageId: { type: Number },
  totalSentCount: { type: Number, required: true, default: 0 },
  acknowledgedCount: { type: Number, default: 0 },
});

export const Broadcast = model<IBroadcast>('Broadcast', BroadcastSchema);
