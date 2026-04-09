import { Schema, model, Document, Types } from 'mongoose';

export interface ITeacher extends Document {
  telegramId: number;
  firstName: string;
  lastName?: string;
  username?: string;
}

const TeacherSchema = new Schema<ITeacher>({
  telegramId: { type: Number, required: true, unique: true },
  firstName: { type: String, required: true },
  lastName: { type: String },
  username: { type: String },
});

export const Teacher = model<ITeacher>('Teacher', TeacherSchema);
