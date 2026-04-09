import { Scenes, Telegraf, Context, Markup } from 'telegraf';
import { Message } from 'telegraf/types';
import { createBroadcast, updateTrackingMessageId } from '../../db/services/broadcastService';
import { sendBroadcastToStudent } from '../utils/sendBroadcast';
import { TRACKING_CHANNEL_ID } from '../../config';
import { Group } from '../../db/models/Group';
import { GroupMembership } from '../../db/models/GroupMembership';
import { BroadcastItem } from '../../db/models/Broadcast';
import { Types } from 'mongoose';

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

interface BroadcastWizardState {
  groupId?: string;
  items: BroadcastItem[];
}

type BroadcastContext = Context & {
  scene: Scenes.SceneContextScene<BroadcastContext, Scenes.WizardSessionData>;
  wizard: Scenes.WizardContextWizard<BroadcastContext>;
};

const step1 = new Scenes.WizardScene<BroadcastContext>(
  'broadcast-wizard',
  async (ctx) => {
    const teacher = (ctx.state as any).teacher;
    if (!teacher) {
      await ctx.reply('Unauthorized');
      return ctx.scene.leave();
    }
    
    // Initialize items array
    const state = ctx.wizard.state as BroadcastWizardState;
    state.items = [];

    const groups = await Group.find({ teacherId: teacher._id });
    if (groups.length === 0) {
      await ctx.reply('You do not have any groups to broadcast to.');
      return ctx.scene.leave();
    }
    
    const buttons = groups.map((g: any) => [Markup.button.callback(`📁 ${g.name}`, `wizard_group_${g._id}`)]);
    await ctx.reply('Select a target group:', Markup.inlineKeyboard(buttons));
    return ctx.wizard.next();
  },
  
  async (ctx) => {
    if (ctx.callbackQuery && 'data' in ctx.callbackQuery) {
      const data = ctx.callbackQuery.data;
      if (data.startsWith('wizard_group_')) {
        const groupId = data.replace('wizard_group_', '');
        const state = ctx.wizard.state as BroadcastWizardState;
        state.groupId = groupId;
        await ctx.answerCbQuery();
        await ctx.editMessageText('Group selected. Now send your first message (text, photo, document, or audio). You can send multiple messages one by one.');
        return ctx.wizard.next();
      }
    }
    await ctx.reply('Please select a group using the buttons above or /cancel.');
  },

  async (ctx) => {
    const state = ctx.wizard.state as BroadcastWizardState;

    if (ctx.callbackQuery && 'data' in ctx.callbackQuery) {
      if (ctx.callbackQuery.data === 'finish_collection') {
        await ctx.answerCbQuery();
        if (!state.items || state.items.length === 0) {
          await ctx.reply('You haven\'t sent any messages yet! Please send at least one.');
          return;
        }

        const groupMemberships = await GroupMembership.find({ groupId: state.groupId, status: 'approved' });
        
        await ctx.reply(
          `You have attached ${state.items.length} message(s).\n\nReady to send to ${groupMemberships.length} student(s)?`,
          Markup.inlineKeyboard([
            [Markup.button.callback('🚀 Confirm & Send', 'confirm_broadcast'), Markup.button.callback('❌ Cancel', 'cancel_broadcast')]
          ])
        );
        return ctx.wizard.next();
      }
    }

    if ((ctx.message as any)?.text === '/cancel') {
      await ctx.reply('Broadcast cancelled.');
      return ctx.scene.leave();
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
    } else {
      await ctx.reply('❌ Unsupported message type. Please send text, photo, document, or audio.');
      return;
    }

    if (newItem) {
      state.items.push(newItem);
      await ctx.reply(
        `✅ Message ${state.items.length} received! Send another one, or click finish below.`,
        Markup.inlineKeyboard([
          [Markup.button.callback('🏁 Finish & Review', 'finish_collection')]
        ])
      );
    }
  },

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

    await ctx.editMessageText('⏳ Sending broadcast...');

    const state = ctx.wizard.state as BroadcastWizardState;
    const memberships = await GroupMembership.find({ groupId: state.groupId, status: 'approved' }).populate('studentId');
    const students = memberships.map(m => m.studentId as any);

    if (!ctx.from) return ctx.scene.leave();
    const { Teacher } = require('../../db/models/Teacher');
    const teacher = await Teacher.findOne({ telegramId: ctx.from.id });
    if (!teacher) {
      await ctx.reply('Error: Could not identify teacher context.');
      return ctx.scene.leave();
    }
    const group = await Group.findById(state.groupId);

    const broadcast = await createBroadcast({
      teacherId: teacher._id,
      groupId: (group as any)._id,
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

    broadcast.totalSentCount = successCount;
    await broadcast.save();

    const formattedDate = formatDate(new Date());
    
    const firstItem = state.items[0];
    let contentText = firstItem.type === 'text' ? (firstItem.textContent ?? '') : `[${firstItem.type.toUpperCase()}] ${firstItem.textContent || ''}`.trim();
    if (state.items.length > 1) {
      contentText += `\n<i>(+ ${state.items.length - 1} more items)</i>`;
    }

    const summaryText =
      `📢 Broadcasted new message\n` +
      `To: ${(group as any).name}\n` +
      `Sender: ${teacher.firstName} ${teacher.lastName ? teacher.lastName + ' ' : ''}(@${teacher.username || 'unknown'})\n\n` +
      `${contentText}\n` +
      `${formattedDate}\n\n` +
      `📊 Stats:\n` +
      `Read by: 0 / ${successCount}`;

    try {
      const channelMsg = await ctx.telegram.sendMessage(TRACKING_CHANNEL_ID, summaryText, {
        parse_mode: 'HTML'
      });
      await updateTrackingMessageId(broadcast._id as Types.ObjectId, channelMsg.message_id);
    } catch (err) {
      console.error('[broadcast] Failed to send tracking message:', err);
    }

    await ctx.reply(`✅ Broadcast sent to ${successCount} student(s)!`);

    return ctx.scene.leave();
  }
);

export const broadcastWizard = step1;
