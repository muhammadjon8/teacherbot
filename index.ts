import mongoose from 'mongoose';
import { Telegraf, Scenes, session } from 'telegraf';
import { BOT_TOKEN, MONGO_URI } from './src/config';
import { broadcastWizard } from './src/bot/scenes/broadcastWizard';
import { registerStartHandler } from './src/bot/handlers/startHandler';
import { registerCallbackHandler } from './src/bot/handlers/callbackHandler';

async function main() {
  // Connect to MongoDB
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB');

  // Initialize Telegraf bot
  const bot = new Telegraf(BOT_TOKEN);

  // Set up session middleware (required for WizardScene)
  bot.use(session());

  // Register Scenes Stage with wizards
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { createGroupWizard } = require('./src/bot/scenes/createGroupWizard');
  const stage = new Scenes.Stage<any>([broadcastWizard as any, createGroupWizard as any]);
  bot.use(stage.middleware() as any);

  // Register handlers
  registerStartHandler(bot);
  registerCallbackHandler(bot);

  // Launch the bot
  await bot.launch();
  console.log('🚀 TutorBot is running...');

  // Graceful shutdown on SIGINT / SIGTERM
  process.once('SIGINT', () => {
    console.log('Shutting down (SIGINT)...');
    bot.stop('SIGINT');
  });
  process.once('SIGTERM', () => {
    console.log('Shutting down (SIGTERM)...');
    bot.stop('SIGTERM');
  });
}

main().catch((err) => {
  console.error('Fatal error starting bot:', err);
  process.exit(1);
});
