import { Context, MiddlewareFn } from 'telegraf';
import { Teacher } from '../../db/models/Teacher';

export const adminGuard: MiddlewareFn<Context> = async (ctx, next) => {
  if (!ctx.from) return;

  const teacher = await Teacher.findOne({ telegramId: ctx.from.id });
  if (!teacher) {
    await ctx.reply('⛔ Unauthorized. This command is for teachers only.');
    return;
  }
  
  ctx.state.teacher = teacher;
  return next();
};
