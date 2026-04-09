import mongoose from 'mongoose';
import { Teacher } from '../db/models/Teacher';
import { MONGO_URI, ADMIN_IDS } from '../config';

// Define the teachers you want to pre-populate.
// We'll map your ADMIN_IDS from the .env to the first teacher for convenience, 
// but you can add hardcoded Telegram IDs for other teachers below.
const teachersData = [
  ...ADMIN_IDS.map((id, index) => ({
    telegramId: id,
    firstName: index === 0 ? 'Admin' : `Teacher ${index + 1}`,
    lastName: 'Instructor',
    username: 'admin_teacher', // optional
  })),
  // Add additional teachers manually if they aren't in ADMIN_IDS
  // {
  //   telegramId: 123456789,
  //   firstName: 'John',
  //   lastName: 'Doe',
  //   username: 'johndoe',
  // },
];

async function seedTeachers() {
  try {
    // 1. Connect to MongoDB
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // 2. Iterate and insert
    for (const data of teachersData) {
      if (!data.telegramId || isNaN(data.telegramId)) continue;
      
      const existing = await Teacher.findOne({ telegramId: data.telegramId });
      if (!existing) {
        await Teacher.create(data);
        console.log(`👨‍🏫 Seeded teacher: ${data.firstName} ${data.lastName} (${data.telegramId})`);
      } else {
        console.log(`ℹ️ Teacher already exists: ${existing.firstName} ${existing.lastName} (${data.telegramId})`);
      }
    }

    console.log('✅ Seeding complete!');
  } catch (error) {
    console.error('❌ Error seeding teachers:', error);
  } finally {
    // 3. Disconnect
    await mongoose.disconnect();
    process.exit(0);
  }
}

seedTeachers();
