import dotenv from 'dotenv';

dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const BOT_TOKEN = requireEnv('BOT_TOKEN');
export const MONGO_URI = requireEnv('MONGO_URI');
export const ADMIN_IDS = requireEnv('ADMIN_IDS').split(',').map(id => parseInt(id.trim(), 10));
export const TEACHER_ADMIN_ID = ADMIN_IDS[0]; // For legacy single-teacher logic if needed
export const TRACKING_CHANNEL_ID = requireEnv('TRACKING_CHANNEL_ID');
