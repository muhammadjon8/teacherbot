import { Context, Telegraf, Markup } from 'telegraf';
import { Message } from 'telegraf/types';
import { upsertStudent, findStudentByTelegramId } from '../../db/services/studentService';
import { Teacher } from '../../db/models/Teacher';
import { adminGuard } from '../middleware/adminGuard';

export function registerStartHandler(bot: Telegraf<Context>): void {
  bot.hears('📁 My Groups', adminGuard, async (ctx: any) => {
    const { Group } = require('../../db/models/Group');
    const teacher = ctx.state.teacher;
    const groups = await Group.find({ teacherId: teacher._id });
    const text = groups.length ? 'Your Groups:\n' + groups.map((g: any) => `- ${g.name}`).join('\n') : 'You have no groups.';
    await ctx.reply(text);
  });
  
  bot.hears('➕ Create Group', adminGuard, (ctx: any) => ctx.scene.enter('create-group-wizard'));
  bot.hears('📢 Broadcast', adminGuard, (ctx: any) => ctx.scene.enter('broadcast-wizard'));
  
  bot.hears('👥 Manage Roster', adminGuard, async (ctx: any) => {
    const { Group } = require('../../db/models/Group');
    const teacher = ctx.state.teacher;
    const groups = await Group.find({ teacherId: teacher._id });
    if (groups.length === 0) {
      await ctx.reply('You have no groups to manage.');
      return;
    }
    const { Markup } = require('telegraf');
    const groupButtons = groups.map((g: any) => [Markup.button.callback(`📁 ${g.name}`, `manage_roster_group_${g._id}`)]);
    await ctx.reply('Select a group to manage its roster:', Markup.inlineKeyboard(groupButtons));
  });

  const studentMenu = {
    reply_markup: {
      keyboard: [
        [{ text: '🏫 Join Teacher/Group' }],
        [{ text: '📚 My Subscriptions' }],
      ],
      resize_keyboard: true,
    },
  };

  bot.hears('📚 My Subscriptions', async (ctx: any) => {
    if (!ctx.from) return;
    const { Teacher } = require('../../db/models/Teacher');
    const teacher = await Teacher.findOne({ telegramId: ctx.from.id });
    if (teacher) return; // ignore if teacher

    const existingStudent = await findStudentByTelegramId(ctx.from.id);
    if (!existingStudent) {
      await ctx.reply('You are not registered. Send /start.');
      return;
    }

    const { GroupMembership } = require('../../db/models/GroupMembership');
    const memberships = await GroupMembership.find({ studentId: existingStudent._id }).populate({
      path: 'groupId',
      populate: { path: 'teacherId' }
    });

    if (memberships.length === 0) {
      await ctx.reply('You have not requested to join any groups yet.', studentMenu);
      return;
    }

    let text = '📚 <b>Your Subscriptions:</b>\n\n';
    for (const m of memberships) {
      const group = m.groupId as any;
      const t = group.teacherId;
      
      let statusIcon = '⏳';
      if (m.status === 'approved') statusIcon = '✅';
      if (m.status === 'rejected') statusIcon = '❌';
      if (m.status === 'removed') statusIcon = '🚫';

      text += `${statusIcon} <b>${group.name}</b>\n`;
      text += `👨‍🏫 Teacher: ${t.firstName} ${t.lastName || ''}\n`;
      text += `ℹ️ Status: ${m.status.charAt(0).toUpperCase() + m.status.slice(1)}\n\n`;
    }

    await ctx.reply(text, { parse_mode: 'HTML', ...studentMenu });
  });

  bot.hears('🏫 Join Teacher/Group', async (ctx: any) => {
    if (!ctx.from) return;
    const { Teacher } = require('../../db/models/Teacher');
    const teacher = await Teacher.findOne({ telegramId: ctx.from.id });
    if (teacher) return;

    const existingStudent = await findStudentByTelegramId(ctx.from.id);
    if (!existingStudent) {
      await ctx.reply('You are not registered. Send /start.');
      return;
    }

    const teachers = await Teacher.find({});
    if (teachers.length === 0) {
      await ctx.reply('No teachers are currently on the platform.', studentMenu);
      return;
    }
    const teacherButtons = teachers.map((t: any) => [Markup.button.callback(`👨‍🏫 ${t.firstName} ${t.lastName || ''}`, `select_teacher_${t._id}`)]);
    await ctx.reply('Please select a Teacher to view their groups:', Markup.inlineKeyboard(teacherButtons));
  });

  bot.start(async (ctx) => {
    if (!ctx.from) return;

    // Check if user is a teacher
    const teacher = await Teacher.findOne({ telegramId: ctx.from.id });
    if (teacher) {
      await ctx.reply(
        `👋 Welcome back, Teacher ${teacher.firstName}!\n\nYou can use the menu below to manage your classes.`,
        {
          reply_markup: {
            keyboard: [
              [{ text: '📁 My Groups' }, { text: '➕ Create Group' }],
              [{ text: '📢 Broadcast' }, { text: '👥 Manage Roster' }],
            ],
            resize_keyboard: true,
          },
        }
      );
      return;
    }

    // Standard student flow
    const existingStudent = await findStudentByTelegramId(ctx.from.id);
    if (existingStudent) {
      await ctx.reply('👋 Welcome back to TutorBot! Use the menu below to navigate.', studentMenu);
      return;
    }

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

  bot.on('contact', async (ctx) => {
    const contact = (ctx.message as Message.ContactMessage).contact;

    await upsertStudent({
      telegramId: contact.user_id ?? ctx.from.id,
      phoneNumber: contact.phone_number,
      firstName: contact.first_name,
      lastName: contact.last_name,
    });

    await ctx.reply('✅ You are now successfully registered!', studentMenu);

    const teachers = await Teacher.find({});
    if (teachers.length > 0) {
      const teacherButtons = teachers.map((t: any) => [Markup.button.callback(`👨‍🏫 ${t.firstName} ${t.lastName || ''}`, `select_teacher_${t._id}`)]);
      await ctx.reply('Please select your Teacher below to join a group:', Markup.inlineKeyboard(teacherButtons));
    }
  });
}
