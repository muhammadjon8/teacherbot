import { Scenes, Telegraf, Context, Markup } from 'telegraf';
import { Message } from 'telegraf/types';
import { getAllStudents } from '../../db/services/studentService';
import { createBroadcast, updateTrackingMessageId } from '../../db/services/broadcastService';
import { sendBroadcastToStudent } from '../utils/sendBroadcast';
import { TRACKING_CHANNEL_ID } from '../../config';
import { BroadcastItem } from '../../db/models/Broadcast';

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

interface BroadcastWizardState {
  items: BroadcastItem[];
}

type BroadcastContext = Context & {
  scene: Scenes.SceneContextScene<BroadcastContext, Scenes.WizardSessionData>;
  wizard: Scenes.WizardContextWizard<BroadcastContext>;
};

// Step 1: Initialize collection
const step1 = new Scenes.WizardScene<BroadcastContext>(
  'broadcast-wizard',
  async (ctx) => {
    const state = ctx.wizard.state as BroadcastWizardState;
    state.items = [];
    
    await ctx.reply(
      '📤 <b>New Multi-Message Broadcast</b>\n\nSend your first message (Text, Photo, PDF, or Audio). You can send multiple messages one by one.',
      { parse_mode: 'HTML' }
    );
    return ctx.wizard.next();
  },

  // Step 2: Collect messages
  async (ctx) => {
    const state = ctx.wizard.state as BroadcastWizardState;
    
    // Handle "Finish" callback from Step 2 prompt
    if (ctx.callbackQuery && 'data' in ctx.callbackQuery) {
      if (ctx.callbackQuery.data === 'finish_collection') {
        await ctx.answerCbQuery();
        if (state.items.length === 0) {
          await ctx.reply('You haven\'t sent any messages yet! Please send at least one.');
          return;
        }
        
        // Move to review
        const students = await getAllStudents();
        const count = students.length;
        
        const firstItem = state.items[0];
        const preview = firstItem.type === 'text' 
          ? `"${(firstItem.textContent ?? '').slice(0, 50)}..."` 
          : `[${firstItem.type}]`;
        
        let reviewMsg = `✅ <b>Review Broadcast</b> (${state.items.length} message${state.items.length > 1 ? 's' : ''})\n\n`;
        reviewMsg += `Preview: ${preview}\n`;
        if (state.items.length > 1) reviewMsg += `<i>+ ${state.items.length - 1} more</i>\n`;
        reviewMsg += `\n📨 Ready to send to <b>${count}</b> student(s)?`;

        await ctx.reply(reviewMsg, {
          parse_mode: 'HTML',
          ...Markup.inlineKeyboard([
            [
              Markup.button.callback('🚀 Confirm & Send', 'confirm_broadcast'),
              Markup.button.callback('❌ Cancel', 'cancel_broadcast'),
            ]
          ])
        });
        return ctx.wizard.next();
      }
    }

    const msg = ctx.message as Message;
    if (!msg) return;

    let newItem: BroadcastItem | null = null;

    if ('text' in msg && msg.text) {
      newItem = { type: 'text', textContent: msg.text };
    } else if ('photo' in msg && msg.photo && msg.photo.length > 0) {
      newItem = { type: 'photo', fileId: msg.photo[msg.photo.length - 1].file_id, textContent: msg.caption };
    } else if ('document' in msg && msg.document) {
      newItem = { type: 'document', fileId: msg.document.file_id, textContent: msg.caption };
    } else if ('audio' in msg && msg.audio) {
      newItem = { type: 'audio', fileId: msg.audio.file_id, textContent: msg.caption };
    } else if ('voice' in msg && msg.voice) {
      newItem = { type: 'audio', fileId: msg.voice.file_id, textContent: msg.caption };
    }

    if (newItem) {
      state.items.push(newItem);
      await ctx.reply(
        `✅ Message ${state.items.length} received! Send another one, or click finish below.`,
        Markup.inlineKeyboard([
          [Markup.button.callback('🏁 Finish & Review', 'finish_collection')]
        ])
      );
      // Stay in this step to collect more
      return;
    } else {
      await ctx.reply('❌ Unsupported message type. Please send text, photo, document, or audio.');
    }
  },

  // Step 3: Handle execution
  async (ctx) => {
    const callbackQuery = ctx.callbackQuery;
    if (!callbackQuery || !('data' in callbackQuery)) return;
    
    const action = callbackQuery.data;
    await ctx.answerCbQuery();

    if (action === 'cancel_broadcast') {
      await ctx.editMessageText('❌ Broadcast cancelled.');
      return ctx.scene.leave();
    }

    if (action !== 'confirm_broadcast') return;

    await ctx.editMessageText('⏳ Sending multi-message broadcast...');

    const state = ctx.wizard.state as BroadcastWizardState;
    const students = await getAllStudents();

    // Create Broadcast record
    const broadcast = await createBroadcast({
      teacherId: ctx.from?.id || 0,
      items: state.items,
      sentAt: new Date(),
      totalSentCount: 0,
    });

    const broadcastId = broadcast._id.toString();
    const inlineKeyboard = {
      inline_keyboard: [
        [{ text: '✅ Mark as Read', callback_data: `read_${broadcastId}` }],
      ],
    };

    let successCount = 0;
    for (const student of students) {
      await new Promise((r) => setTimeout(r, 50));
      const fakeBot = { telegram: ctx.telegram } as Telegraf<Context>;
      const sent = await sendBroadcastToStudent(fakeBot, student, broadcast, inlineKeyboard);
      if (sent) successCount++;
    }

    // Update totalSentCount
    broadcast.totalSentCount = successCount;
    await broadcast.save();

    // Build tracking summary
    const formattedDate = formatDate(new Date());
    const firstItem = state.items[0];
    const contentPreview = firstItem.type === 'text' ? (firstItem.textContent ?? '') : `[${firstItem.type}]`;
    let preview = escapeHTML(contentPreview.slice(0, 50));
    if (state.items.length > 1) {
      preview += `\n<i>(+ ${state.items.length - 1} more messages)</i>`;
    }

    const summaryText =
      `📢 <b>New Broadcast Sent</b>\n` +
      `Time: ${formattedDate}\n\n` +
      `${preview}\n\n` +
      `📊 <b>Read by: 0 / ${successCount}</b>`;

    try {
      const channelMsg = await ctx.telegram.sendMessage(TRACKING_CHANNEL_ID, summaryText, {
        parse_mode: 'HTML',
      });
      await updateTrackingMessageId(broadcast._id, channelMsg.message_id);
    } catch (err) {
      console.error('[broadcast] Failed to send tracking message:', err);
    }

    await ctx.reply(`✅ Broadcast sent to <b>${successCount}</b> student(s)!`, {
      parse_mode: 'HTML',
    });

    return ctx.scene.leave();
  }
);

export const broadcastWizard = step1;
