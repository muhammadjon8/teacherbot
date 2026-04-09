import { Schema, model, Document, Types } from 'mongoose';

export interface IGroup extends Document {
  _id: Types.ObjectId;
  teacherId: Types.ObjectId; // Reference to Teacher
  name: string;
  createdAt: Date;
}

const GroupSchema = new Schema<IGroup>({
  teacherId: { type: Schema.Types.ObjectId, ref: 'Teacher', required: true },
  name: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

export const Group = model<IGroup>('Group', GroupSchema);
