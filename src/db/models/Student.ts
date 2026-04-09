import { Schema, model, Document } from 'mongoose';

export interface IStudent extends Document {
  telegramId: number;
  phoneNumber: string;
  firstName: string;
  lastName?: string;
  joinedAt: Date;
}

const StudentSchema = new Schema<IStudent>({
  telegramId: { type: Number, required: true, unique: true },
  phoneNumber: { type: String, required: true },
  firstName: { type: String, required: true },
  lastName: { type: String },
  joinedAt: { type: Date, default: Date.now },
});

export const Student = model<IStudent>('Student', StudentSchema);
