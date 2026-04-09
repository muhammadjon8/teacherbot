import { Context, Telegraf } from 'telegraf';
import { Types } from 'mongoose';
import { findStudentByTelegramId } from '../../db/services/studentService';
import { findBroadcastById, incrementAcknowledgedCount } from '../../db/services/broadcastService';
import { findAcknowledgment, createAcknowledgment } from '../../db/services/acknowledgmentService';
import { TRACKING_CHANNEL_ID } from '../../config';

const formatDate = (date: Date) => {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
};

const escapeHTML = (str: string) => str.replace(/[&<>"']/g, (m) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[m] || m);

export function registerCallbackHandler(bot: Telegraf<Context>): void {
  // Match callback_data of the form: read_<broadcastId>
  bot.action(/^read_(.+)$/, async (ctx) => {
    const broadcastIdStr = ctx.match[1];
    const telegramId = ctx.from?.id;

    if (!telegramId) {
      await ctx.answerCbQuery('Unable to identify your account.', { show_alert: true });
      return;
    }

    // Validate broadcastId
    if (!Types.ObjectId.isValid(broadcastIdStr)) {
      await ctx.answerCbQuery('Invalid broadcast reference.', { show_alert: true });
      return;
    }

    const broadcastId = new Types.ObjectId(broadcastIdStr);

    // Resolve student from telegramId
    const student = await findStudentByTelegramId(telegramId);
    if (!student) {
      await ctx.answerCbQuery('You are not registered. Please send /start first.', { show_alert: true });
      return;
    }

    // Check for duplicate acknowledgment
    const existing = await findAcknowledgment(student._id as Types.ObjectId, broadcastId);
    if (existing) {
      await ctx.answerCbQuery('Already marked as read.', { show_alert: true });
      return;
    }

    // Create acknowledgment record
    await createAcknowledgment(student._id as Types.ObjectId, broadcastId);

    // Increment acknowledgedCount on Broadcast
    const updatedBroadcast = await incrementAcknowledgedCount(broadcastId);

    // Answer callback query with toast
    await ctx.answerCbQuery('Marked as read! Good luck. 🎉');

    // Remove inline keyboard from student's message
    try {
      await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
    } catch (err) {
      console.warn('[callback] Failed to remove inline keyboard:', err);
    }

    // Update tracking channel summary message
    if (updatedBroadcast && updatedBroadcast.trackingMessageId) {
      const escapeHTML = (str: string) => str.replace(/[&<>"']/g, (m) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[m] || m);

      const { acknowledgedCount, totalSentCount, items, sentAt, trackingMessageId } = updatedBroadcast;
      const formattedDate = formatDate(sentAt);
      
      const firstItem = items[0];
      const contentPreview = firstItem.type === 'text' ? (firstItem.textContent ?? '') : `[${firstItem.type}]`;
      let preview = escapeHTML(contentPreview);
      if (items.length > 1) {
        preview += `\n<i>(+ ${items.length - 1} more message${items.length > 2 ? 's' : ''})</i>`;
      }

      const updatedSummary =
        `📢 <b>New Broadcast Sent</b>\n` +
        `Time: ${formattedDate}\n\n` +
        `${preview}\n\n` +
        `📊 <b>Read by: ${acknowledgedCount} / ${totalSentCount}</b>`;

      try {
        await ctx.telegram.editMessageText(
          TRACKING_CHANNEL_ID,
          trackingMessageId,
          undefined,
          updatedSummary,
          { parse_mode: 'HTML' }
        );
      } catch (err) {
        console.warn('[callback] Failed to update tracking channel message:', err);
      }
    } else if (updatedBroadcast && !updatedBroadcast.trackingMessageId) {
      console.warn(`[callback] Broadcast ${broadcastIdStr} has no trackingMessageId, skipping channel edit.`);
    }
  });
}
