import { Broadcast, IBroadcast, BroadcastType } from '../models/Broadcast';
import { Types } from 'mongoose';

interface CreateBroadcastData {
  teacherId: Types.ObjectId;
  groupId: Types.ObjectId;
  type: BroadcastType;
  textContent?: string;
  fileId?: string;
  sentAt: Date;
  totalSentCount: number;
}

export async function createBroadcast(data: CreateBroadcastData): Promise<IBroadcast> {
  const broadcast = new Broadcast(data);
  return broadcast.save();
}

export async function incrementAcknowledgedCount(broadcastId: Types.ObjectId): Promise<IBroadcast | null> {
  return Broadcast.findByIdAndUpdate(
    broadcastId,
    { $inc: { acknowledgedCount: 1 } },
    { new: true }
  ).populate(['teacherId', 'groupId']);
}

export async function updateTrackingMessageId(
  broadcastId: Types.ObjectId,
  messageId: number
): Promise<void> {
  await Broadcast.findByIdAndUpdate(broadcastId, { trackingMessageId: messageId });
}

export async function findBroadcastById(broadcastId: Types.ObjectId): Promise<IBroadcast | null> {
  return Broadcast.findById(broadcastId);
}
