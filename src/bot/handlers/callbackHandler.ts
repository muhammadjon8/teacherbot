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

      const { acknowledgedCount, totalSentCount, type, textContent, sentAt, trackingMessageId, teacherId, groupId } = updatedBroadcast;
      const formattedDate = formatDate(sentAt);
      
      const teacher = teacherId as any;
      const group = groupId as any;

      const contentText = type === 'text' ? (textContent ?? '') : `[${type.toUpperCase()}] ${textContent || ''}`.trim();

      const updatedSummary =
        `📢 Broadcasted new message\n` +
        `To: ${group.name}\n` +
        `Sender: ${teacher.firstName} ${teacher.lastName ? teacher.lastName + ' ' : ''}(@${teacher.username || 'unknown'})\n\n` +
        `${contentText}\n` +
        `${formattedDate}\n\n` +
        `📊 Stats:\n` +
        `Read by: ${acknowledgedCount} / ${totalSentCount}`;

      try {
        await ctx.telegram.editMessageText(
          TRACKING_CHANNEL_ID,
          trackingMessageId,
          undefined,
          updatedSummary
        );
      } catch (err) {
        console.warn('[callback] Failed to update tracking channel message:', err);
      }
    } else if (updatedBroadcast && !updatedBroadcast.trackingMessageId) {
      console.warn(`[callback] Broadcast ${broadcastIdStr} has no trackingMessageId, skipping channel edit.`);
    }
  });

  bot.action(/^accept_student_(.+)$/, async (ctx) => {
    const membershipIdStr = ctx.match[1];
    const { GroupMembership } = require('../../db/models/GroupMembership');
    const { Student } = require('../../db/models/Student');

    const membership = await GroupMembership.findById(membershipIdStr).populate('studentId').populate('groupId');
    if (!membership) return;

    membership.status = 'approved';
    membership.resolvedAt = new Date();
    await membership.save();

    const student = membership.studentId as any;
    const group = membership.groupId as any;

    await ctx.editMessageText(`✅ Accepted ${student.firstName} ${student.lastName || ''} into ${group.name}.`);

    try {
      await ctx.telegram.sendMessage(student.telegramId, `✅ Your request to join ${group.name} has been approved!`);
    } catch (e) {
      console.warn('Could not notify student', e);
    }
  });

  bot.action(/^reject_student_(.+)$/, async (ctx) => {
    const membershipIdStr = ctx.match[1];
    const { GroupMembership } = require('../../db/models/GroupMembership');

    const membership = await GroupMembership.findById(membershipIdStr).populate('studentId').populate('groupId');
    if (!membership) return;

    membership.status = 'rejected';
    membership.resolvedAt = new Date();
    await membership.save();

    const student = membership.studentId as any;
    const group = membership.groupId as any;

    await ctx.editMessageText(`❌ Rejected ${student.firstName} ${student.lastName || ''} from joining ${group.name}.`);

    try {
      await ctx.telegram.sendMessage(student.telegramId, `❌ Your request to join ${group.name} was rejected.`);
    } catch (e) {
      console.warn('Could not notify student', e);
    }
  });

  bot.action(/^manage_roster_group_(.+)$/, async (ctx) => {
    const groupIdStr = ctx.match[1];
    const { Group } = require('../../db/models/Group');
    const { GroupMembership } = require('../../db/models/GroupMembership');
    const group = await Group.findById(groupIdStr);
    if (!group) return;

    const memberships = await GroupMembership.find({ groupId: group._id, status: 'approved' }).populate('studentId');
    if (memberships.length === 0) {
      await ctx.editMessageText(`No approved students in ${group.name}.`);
      return;
    }

    const { Markup } = require('telegraf');
    const studentButtons = memberships.map((m: any) => [Markup.button.callback(`❌ Remove ${m.studentId.firstName} ${m.studentId.lastName || ''}`, `remove_student_${m.studentId._id}_${group._id}`)]);
    await ctx.editMessageText(`Manage Roster for ${group.name}:\n\nSelect a student to remove:`, Markup.inlineKeyboard(studentButtons));
  });

  bot.action(/^remove_student_(.+)_(.+)$/, async (ctx) => {
    const studentIdStr = ctx.match[1];
    const groupIdStr = ctx.match[2];
    const { Group } = require('../../db/models/Group');
    const { Student } = require('../../db/models/Student');
    
    const group = await Group.findById(groupIdStr);
    const student = await Student.findById(studentIdStr);
    if (!group || !student) return;

    const { Markup } = require('telegraf');
    await ctx.editMessageText(
      `Are you sure you want to remove ${student.firstName} from ${group.name}?`,
      Markup.inlineKeyboard([
        [
          Markup.button.callback('✅ Yes', `confirm_remove_${studentIdStr}_${groupIdStr}`),
          Markup.button.callback('❌ No', `manage_roster_group_${groupIdStr}`)
        ]
      ])
    );
  });

  bot.action(/^confirm_remove_(.+)_(.+)$/, async (ctx) => {
    const studentIdStr = ctx.match[1];
    const groupIdStr = ctx.match[2];
    const { GroupMembership } = require('../../db/models/GroupMembership');

    const membership = await GroupMembership.findOne({ studentId: studentIdStr, groupId: groupIdStr });
    if (!membership) return;

    membership.status = 'removed';
    membership.resolvedAt = new Date();
    await membership.save();

    await ctx.editMessageText(`✅ Student removed from the group.`);
  });

  bot.action(/^select_teacher_(.+)$/, async (ctx) => {
    const teacherIdStr = ctx.match[1];
    
    // Import dynamically or at top-level. Just assume it's imported at top level later.
    const { Teacher } = require('../../db/models/Teacher');
    const { Group } = require('../../db/models/Group');

    const teacher = await Teacher.findById(teacherIdStr);
    if (!teacher) {
      await ctx.answerCbQuery('Teacher not found', { show_alert: true });
      return;
    }

    const groups = await Group.find({ teacherId: teacher._id });
    if (groups.length === 0) {
      await ctx.answerCbQuery('This teacher has no active groups.', { show_alert: true });
      return;
    }

    // Replace the current inline keyboard with the groups
    const { Markup } = require('telegraf');
    const groupButtons = groups.map((g: any) => [Markup.button.callback(`📁 ${g.name}`, `select_group_${g._id}`)]);
    
    await ctx.editMessageText(
      `Teacher ${teacher.firstName} selected.\n\nPlease choose a Group to join:`,
      Markup.inlineKeyboard(groupButtons)
    );
  });

  bot.action(/^select_group_(.+)$/, async (ctx) => {
    const groupIdStr = ctx.match[1];
    const telegramId = ctx.from?.id;

    if (!telegramId) {
      await ctx.answerCbQuery('Unable to identify your account', { show_alert: true });
      return;
    }

    const { Group } = require('../../db/models/Group');
    const { Teacher } = require('../../db/models/Teacher');
    const { GroupMembership } = require('../../db/models/GroupMembership');
    const { findStudentByTelegramId } = require('../../db/services/studentService');

    const group = await Group.findById(groupIdStr).populate('teacherId');
    if (!group) {
      await ctx.answerCbQuery('Group not found', { show_alert: true });
      return;
    }

    const student = await findStudentByTelegramId(telegramId);
    if (!student) {
      await ctx.answerCbQuery('Student not registered', { show_alert: true });
      return;
    }

    const existingMembership = await GroupMembership.findOne({ studentId: student._id, groupId: group._id });
    if (existingMembership) {
      await ctx.answerCbQuery(`Your status is: ${existingMembership.status}`, { show_alert: true });
      return;
    }

    const membership = new GroupMembership({
      studentId: student._id,
      groupId: group._id,
      status: 'pending'
    });
    await membership.save();

    await ctx.editMessageText(`✅ Request to join "${group.name}" sent! Please wait for approval.`);

    // Task 3.2: Notify teacher
    const teacher = group.teacherId as any; // populated
    const { Markup } = require('telegraf');
    await ctx.telegram.sendMessage(
      teacher.telegramId,
      `New join request: ${student.firstName} ${student.lastName || ''} wants to join ${group.name}.`,
      Markup.inlineKeyboard([
        [
          Markup.button.callback('✅ Accept', `accept_student_${membership._id}`),
          Markup.button.callback('❌ Reject', `reject_student_${membership._id}`)
        ]
      ])
    );
  });
}
