import { Scenes } from 'telegraf';
import { Group } from '../../db/models/Group';
import { Teacher } from '../../db/models/Teacher';

export const createGroupWizard = new Scenes.WizardScene(
  'create-group-wizard',
  async (ctx: any) => {
    await ctx.reply('Please enter the name of the new group (or /cancel to abort):');
    return ctx.wizard.next();
  },
  async (ctx: any) => {
    if (ctx.message?.text === '/cancel') {
      await ctx.reply('Group creation cancelled.');
      return ctx.scene.leave();
    }

    const groupName = ctx.message?.text;
    if (!groupName) {
      await ctx.reply('Please enter a valid text name for the group:');
      return;
    }

    if (!ctx.from) return ctx.scene.leave();

    const teacher = await Teacher.findOne({ telegramId: ctx.from.id });
    if (!teacher) {
      await ctx.reply('Error: Could not identify teacher context. Try sending /start again.');
      return ctx.scene.leave();
    }

    const newGroup = new Group({
      teacherId: teacher._id,
      name: groupName,
    });
    
    await newGroup.save();

    await ctx.reply(`✅ Group "${groupName}" has been successfully created!`);
    return ctx.scene.leave();
  }
);
