import { Acknowledgment, IAcknowledgment } from '../models/Acknowledgment';
import { Types } from 'mongoose';

export async function findAcknowledgment(
  studentId: Types.ObjectId,
  broadcastId: Types.ObjectId
): Promise<IAcknowledgment | null> {
  return Acknowledgment.findOne({ studentId, broadcastId });
}

export async function createAcknowledgment(
  studentId: Types.ObjectId,
  broadcastId: Types.ObjectId
): Promise<IAcknowledgment> {
  const ack = new Acknowledgment({ studentId, broadcastId, acknowledgedAt: new Date() });
  return ack.save();
}
