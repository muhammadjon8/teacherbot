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

  try {
    switch (broadcast.type) {
      case 'text':
        await bot.telegram.sendMessage(chatId, broadcast.textContent || '', {
          reply_markup: replyMarkup,
        });
        break;

      case 'photo':
        await bot.telegram.sendPhoto(chatId, broadcast.fileId!, {
          caption: broadcast.textContent,
          reply_markup: replyMarkup,
        });
        break;

      case 'document':
        await bot.telegram.sendDocument(chatId, broadcast.fileId!, {
          caption: broadcast.textContent,
          reply_markup: replyMarkup,
        });
        break;

      case 'audio':
        await bot.telegram.sendAudio(chatId, broadcast.fileId!, {
          caption: broadcast.textContent,
          reply_markup: replyMarkup,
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
    return false;
  }
  return true;
}
