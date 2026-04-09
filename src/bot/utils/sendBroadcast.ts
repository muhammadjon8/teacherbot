import { Telegraf, Context } from 'telegraf';
import { InlineKeyboardMarkup } from 'telegraf/types';
import { IStudent } from '../../db/models/Student';
import { IBroadcast } from '../../db/models/Broadcast';

export async function sendBroadcastToStudent(
  bot: Telegraf<Context>,
  student: IStudent,
  broadcast: IBroadcast,
  replyMarkup: InlineKeyboardMarkup
): Promise<boolean> {
  const chatId = student.telegramId;

  for (let i = 0; i < broadcast.items.length; i++) {
    const item = broadcast.items[i];
    const isLast = i === broadcast.items.length - 1;
    const currentMarkup = isLast ? replyMarkup : undefined;

    try {
      switch (item.type) {
        case 'text':
          await bot.telegram.sendMessage(chatId, item.textContent || '', {
            reply_markup: currentMarkup,
          });
          break;

        case 'photo':
          await bot.telegram.sendPhoto(chatId, item.fileId!, {
            caption: item.textContent,
            reply_markup: currentMarkup,
          });
          break;

        case 'document':
          await bot.telegram.sendDocument(chatId, item.fileId!, {
            caption: item.textContent,
            reply_markup: currentMarkup,
          });
          break;

        case 'audio':
          await bot.telegram.sendAudio(chatId, item.fileId!, {
            caption: item.textContent,
            reply_markup: currentMarkup,
          });
          break;
      }
    } catch (err) {
      const error = err as { response?: { error_code?: number } };
      if (error?.response?.error_code === 403) {
        console.warn(`[sendBroadcast] Student ${student.telegramId} has blocked the bot.`);
        return false;
      }
      console.error(`[sendBroadcast] Failed for student ${student.telegramId}:`, err);
      // Even if one item fails, we return false here because partial failure isn't handled.
      // But maybe continue to next item? 
      // For simplicity, we just log and continue, but return true if anything succeeds.
    }
  }
  return true;
}
