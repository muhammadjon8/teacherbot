import { Schema, model, Document, Types } from 'mongoose';

export interface IAcknowledgment extends Document {
  studentId: Types.ObjectId;
  broadcastId: Types.ObjectId;
  acknowledgedAt: Date;
}

const AcknowledgmentSchema = new Schema<IAcknowledgment>({
  studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
  broadcastId: { type: Schema.Types.ObjectId, ref: 'Broadcast', required: true },
  acknowledgedAt: { type: Date, default: Date.now },
});

// Unique compound index prevents duplicate read receipts
AcknowledgmentSchema.index({ studentId: 1, broadcastId: 1 }, { unique: true });

export const Acknowledgment = model<IAcknowledgment>('Acknowledgment', AcknowledgmentSchema);
