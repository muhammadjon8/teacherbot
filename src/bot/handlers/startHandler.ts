import { Context, Telegraf } from 'telegraf';
import { Message } from 'telegraf/types';
import { upsertStudent } from '../../db/services/studentService';
import { ADMIN_IDS } from '../../config';
import { adminGuard } from '../middleware/adminGuard';

export function registerStartHandler(bot: Telegraf<Context>): void {
  // Handle "📢 New Broadcast" text button to enter wizard (guarded)
  bot.hears('📢 New Broadcast', adminGuard, (ctx: any) => ctx.scene.enter('broadcast-wizard'));

  // /start command — welcome + request contact
  bot.start(async (ctx) => {
    // Check if user is one of the admins
    if (ctx.from && ADMIN_IDS.includes(ctx.from.id)) {
      await ctx.reply(
        `👋 Welcome back, Teacher!\n\nYou can use the button below to send homework, reminders, and updates to all your students.`,
        {
          reply_markup: {
            keyboard: [
              [{ text: '📢 New Broadcast' }],
            ],
            resize_keyboard: true,
          },
        }
      );
      return;
    }

    // Standard student flow
    await ctx.reply(
      `👋 Welcome to *TutorBot*!\n\nThis bot delivers homework, reminders, and extra activities directly from your teacher.\n\nTo get started, please share your phone number so we can register you.`,
      {
        parse_mode: 'Markdown',
        reply_markup: {
          keyboard: [
            [{ text: '📱 Share my contact', request_contact: true }],
          ],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      }
    );
  });

  // Contact message — save student and confirm registration
  bot.on('contact', async (ctx) => {
    const contact = (ctx.message as Message.ContactMessage).contact;

    // Telegram only sends your own contact when using request_contact
    await upsertStudent({
      telegramId: contact.user_id ?? ctx.from.id,
      phoneNumber: contact.phone_number,
      firstName: contact.first_name,
      lastName: contact.last_name,
    });

    await ctx.reply(
      '✅ You are now registered to receive updates and homework.',
      {
        reply_markup: { remove_keyboard: true },
      }
    );
  });
}
