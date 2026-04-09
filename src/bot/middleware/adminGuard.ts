import { Context, MiddlewareFn } from 'telegraf';
import { ADMIN_IDS } from '../../config';

export const adminGuard: MiddlewareFn<Context> = async (ctx, next) => {
  if (!ctx.from || !ADMIN_IDS.includes(ctx.from.id)) {
    await ctx.reply('⛔ Unauthorized. This command is for teachers only.');
    return;
  }
  return next();
};
