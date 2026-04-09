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

      const { acknowledgedCount, totalSentCount, items, sentAt, trackingMessageId, teacherId, groupId } = updatedBroadcast;
      const formattedDate = formatDate(sentAt);
      
      const teacher = teacherId as any;
      const group = groupId as any;

      const firstItem = items && items.length > 0 ? items[0] : null;
      let contentText = '';
      if (firstItem) {
        contentText = firstItem.type === 'text' ? (firstItem.textContent ?? '') : `[${firstItem.type.toUpperCase()}] ${firstItem.textContent || ''}`.trim();
        if (items.length > 1) {
          contentText += `\n<i>(+ ${items.length - 1} more items)</i>`;
        }
      }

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

    const membership = await GroupMembership.findById(membershipIdStr).populate('studentId').populate('groupId');
    
    if (!membership) {
      await ctx.answerCbQuery('Request not found.', { show_alert: true });
      return;
    }

    membership.status = 'approved';
    membership.resolvedAt = new Date();
    await membership.save();

    const student = membership.studentId as any;
    const group = membership.groupId as any;

    await ctx.answerCbQuery('Student accepted!');
    await ctx.editMessageText(`✅ <b>Accepted!</b>\n\n${student.firstName} ${student.lastName || ''} is now enrolled in 📁 <b>${group.name}</b>.`, { parse_mode: 'HTML' });

    try {
      await ctx.telegram.sendMessage(student.telegramId, `🎉 <b>Congratulations!</b>\n\nYour request to join 📁 <b>${group.name}</b> has been approved by the teacher.`, { parse_mode: 'HTML' });
    } catch (e) {
      console.warn('Could not notify student', e);
    }
  });

  bot.action(/^reject_student_(.+)$/, async (ctx) => {
    const membershipIdStr = ctx.match[1];
    const { GroupMembership } = require('../../db/models/GroupMembership');

    const membership = await GroupMembership.findById(membershipIdStr).populate('studentId').populate('groupId');

    if (!membership) {
      await ctx.answerCbQuery('Request not found.', { show_alert: true });
      return;
    }

    membership.status = 'rejected';
    membership.resolvedAt = new Date();
    await membership.save();

    const student = membership.studentId as any;
    const group = membership.groupId as any;

    await ctx.answerCbQuery('Student rejected.');
    await ctx.editMessageText(`❌ <b>Rejected.</b>\n\n${student.firstName} ${student.lastName || ''} was denied access to 📁 <b>${group.name}</b>.`, { parse_mode: 'HTML' });

    try {
      await ctx.telegram.sendMessage(student.telegramId, `❌ Your request to join 📁 <b>${group.name}</b> was rejected.`, { parse_mode: 'HTML' });
    } catch (e) {
      console.warn('Could not notify student', e);
    }
  });

  bot.action(/^manage_roster_group_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const groupIdStr = ctx.match[1];
    const { Group } = require('../../db/models/Group');
    const { GroupMembership } = require('../../db/models/GroupMembership');
    const group = await Group.findById(groupIdStr);
    if (!group) return;

    const memberships = await GroupMembership.find({ groupId: group._id, status: 'approved' }).populate('studentId');
    if (memberships.length === 0) {
      await ctx.editMessageText(`ℹ️ There are no approved students in 📁 <b>${group.name}</b>.`, { parse_mode: 'HTML' });
      return;
    }

    const { Markup } = require('telegraf');
    const studentButtons = memberships.map((m: any) => [Markup.button.callback(`❌ Remove ${m.studentId.firstName} ${m.studentId.lastName || ''}`, `remove_student_${m.studentId._id}_${group._id}`)]);
    await ctx.editMessageText(`👥 <b>Manage Roster:</b> 📁 ${group.name}\n\nSelect a student to remove from this group:`, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard(studentButtons)
    });
  });

  bot.action(/^remove_student_(.+)_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const studentIdStr = ctx.match[1];
    const groupIdStr = ctx.match[2];
    const { Group } = require('../../db/models/Group');
    const { Student } = require('../../db/models/Student');
    
    const group = await Group.findById(groupIdStr);
    const student = await Student.findById(studentIdStr);
    if (!group || !student) return;

    const { Markup } = require('telegraf');
    await ctx.editMessageText(
      `⚠️ <b>Are you sure?</b>\n\nDo you want to completely remove <b>${student.firstName} ${student.lastName || ''}</b> from 📁 <b>${group.name}</b>?`,
      {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback('✅ Yes, Remove', `confirm_remove_${studentIdStr}_${groupIdStr}`),
            Markup.button.callback('❌ No, Cancel', `manage_roster_group_${groupIdStr}`)
          ]
        ])
      }
    );
  });

  bot.action(/^confirm_remove_(.+)_(.+)$/, async (ctx) => {
    const studentIdStr = ctx.match[1];
    const groupIdStr = ctx.match[2];
    const { GroupMembership } = require('../../db/models/GroupMembership');

    const membership = await GroupMembership.findOne({ studentId: studentIdStr, groupId: groupIdStr });
    if (!membership) {
      await ctx.answerCbQuery('Membership record not found.', { show_alert: true });
      return;
    }

    membership.status = 'removed';
    membership.resolvedAt = new Date();
    await membership.save();

    await ctx.answerCbQuery('Student Removed');
    await ctx.editMessageText(`✅ <b>Student Removed!</b>\n\nThe student has been successfully removed from the group.`, { parse_mode: 'HTML' });
  });

  bot.action(/^select_teacher_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const teacherIdStr = ctx.match[1];
    
    // Import dynamically or at top-level. Just assume it's imported at top level later.
    const { Teacher } = require('../../db/models/Teacher');
    const { Group } = require('../../db/models/Group');

    const teacher = await Teacher.findById(teacherIdStr);
    if (!teacher) {
      await ctx.editMessageText('Teacher not found.');
      return;
    }

    const groups = await Group.find({ teacherId: teacher._id });
    if (groups.length === 0) {
      await ctx.editMessageText('This teacher has no active groups.');
      return;
    }

    // Replace the current inline keyboard with the groups
    const { Markup } = require('telegraf');
    const groupButtons = groups.map((g: any) => [Markup.button.callback(`📁 ${g.name}`, `select_group_${g._id}`)]);
    
    await ctx.editMessageText(
      `👨‍🏫 <b>Teacher:</b> ${teacher.firstName} ${teacher.lastName || ''}\n\nPlease choose a Group to join:`,
      {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard(groupButtons)
      }
    );
  });

  bot.action(/^select_group_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const groupIdStr = ctx.match[1];
    const telegramId = ctx.from?.id;

    if (!telegramId) {
      await ctx.editMessageText('Unable to identify your account');
      return;
    }

    const { Group } = require('../../db/models/Group');
    const { Teacher } = require('../../db/models/Teacher');
    const { GroupMembership } = require('../../db/models/GroupMembership');
    const { findStudentByTelegramId } = require('../../db/services/studentService');

    const group = await Group.findById(groupIdStr).populate('teacherId');
    if (!group) {
      await ctx.editMessageText('Group not found');
      return;
    }

    const student = await findStudentByTelegramId(telegramId);
    if (!student) {
      await ctx.editMessageText('Student not registered');
      return;
    }

    const existingMembership = await GroupMembership.findOne({ studentId: student._id, groupId: group._id });
    if (existingMembership) {
      await ctx.editMessageText(`ℹ️ Your status for this group is: <b>${existingMembership.status}</b>`, { parse_mode: 'HTML' });
      return;
    }

    const membership = new GroupMembership({
      studentId: student._id,
      groupId: group._id,
      status: 'pending'
    });
    await membership.save();

    await ctx.editMessageText(`⏳ <b>Request Pending</b>\n\nYour request to join 📁 <b>${group.name}</b> has been sent! Please wait for your teacher to approve it.`, { parse_mode: 'HTML' });

    // Task 3.2: Notify teacher
    const teacher = group.teacherId as any; // populated
    const { Markup } = require('telegraf');
    
    // Formatting the notification carefully with emojis
    const usernameDisplay = ctx.from?.username ? `@${ctx.from.username}` : 'No username';
    const requestMessage = `🔔 <b>New Join Request!</b>\n\n` +
      `📁 <b>Group:</b> ${group.name}\n` +
      `👤 <b>Student Details:</b>\n` +
      `• <b>First Name:</b> ${student.firstName}\n` +
      `• <b>Last Name:</b> ${student.lastName || '<i>N/A</i>'}\n` +
      `• <b>Username:</b> ${usernameDisplay}\n\n` +
      `Do you want to accept this student?`;

    await ctx.telegram.sendMessage(
      teacher.telegramId,
      requestMessage,
      {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback('✅ Accept', `accept_student_${membership._id}`),
            Markup.button.callback('❌ Reject', `reject_student_${membership._id}`)
          ]
        ])
      }
    );
  });
}
