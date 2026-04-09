import { Scenes, Telegraf, Context, Markup } from 'telegraf';
import { Message } from 'telegraf/types';
import { createBroadcast, updateTrackingMessageId } from '../../db/services/broadcastService';
import { sendBroadcastToStudent } from '../utils/sendBroadcast';
import { TRACKING_CHANNEL_ID } from '../../config';
import { Group } from '../../db/models/Group';
import { GroupMembership } from '../../db/models/GroupMembership';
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
  type?: string;
  textContent?: string;
  fileId?: string;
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
        await ctx.editMessageText('Group selected. Now send the homework/reminder. You can send text, a photo, a PDF/document, or a voice message/audio.');
        return ctx.wizard.next();
      }
    }
    await ctx.reply('Please select a group using the buttons above or /cancel.');
  },

  async (ctx) => {
    if ((ctx.message as any)?.text === '/cancel') {
      await ctx.reply('Broadcast cancelled.');
      return ctx.scene.leave();
    }

    const msg = ctx.message as Message;
    if (!msg) return;

    const state = ctx.wizard.state as BroadcastWizardState;

    if ('text' in msg && msg.text) {
      state.type = 'text';
      state.textContent = msg.text;
    } else if ('photo' in msg && msg.photo && msg.photo.length > 0) {
      state.type = 'photo';
      state.fileId = msg.photo[msg.photo.length - 1].file_id;
      state.textContent = msg.caption;
    } else if ('document' in msg && msg.document) {
      state.type = 'document';
      state.fileId = msg.document.file_id;
      state.textContent = msg.caption;
    } else if ('audio' in msg && msg.audio) {
      state.type = 'audio';
      state.fileId = msg.audio.file_id;
      state.textContent = msg.caption;
    } else if ('voice' in msg && msg.voice) {
      state.type = 'audio';
      state.fileId = msg.voice.file_id;
      state.textContent = msg.caption;
    } else {
      await ctx.reply('❌ Unsupported message type. Please send text, photo, document, or audio.');
      return;
    }

    const groupMemberships = await GroupMembership.find({ groupId: state.groupId, status: 'approved' });
    
    await ctx.reply(`Ready to send this message to ${groupMemberships.length} student(s)?`, Markup.inlineKeyboard([
      [Markup.button.callback('✅ Yes', 'confirm_broadcast'), Markup.button.callback('❌ No', 'cancel_broadcast')]
    ]));

    return ctx.wizard.next();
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

    const teacher = (ctx.state as any).teacher;
    const group = await Group.findById(state.groupId);

    const broadcast = await createBroadcast({
      teacherId: teacher._id,
      groupId: (group as any)._id,
      type: state.type as any,
      textContent: state.textContent,
      fileId: state.fileId,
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
    const contentText = state.type === 'text' ? (state.textContent ?? '') : `[${state.type?.toUpperCase()}] ${state.textContent || ''}`.trim();

    const summaryText =
      `📢 Broadcasted new message\n` +
      `To: ${(group as any).name}\n` +
      `Sender: ${teacher.firstName} ${teacher.lastName ? teacher.lastName + ' ' : ''}(@${teacher.username || 'unknown'})\n\n` +
      `${contentText}\n` +
      `${formattedDate}\n\n` +
      `📊 Stats:\n` +
      `Read by: 0 / ${successCount}`;

    try {
      const channelMsg = await ctx.telegram.sendMessage(TRACKING_CHANNEL_ID, summaryText);
      await updateTrackingMessageId(broadcast._id as Types.ObjectId, channelMsg.message_id);
    } catch (err) {
      console.error('[broadcast] Failed to send tracking message:', err);
    }

    await ctx.reply(`✅ Broadcast sent to ${successCount} student(s)!`);

    return ctx.scene.leave();
  }
);

export const broadcastWizard = step1;
