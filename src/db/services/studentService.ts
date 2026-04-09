import { Student, IStudent } from '../models/Student';

interface UpsertStudentData {
  telegramId: number;
  phoneNumber: string;
  firstName: string;
  lastName?: string;
}

export async function upsertStudent(data: UpsertStudentData): Promise<IStudent> {
  const student = await Student.findOneAndUpdate(
    { telegramId: data.telegramId },
    {
      $set: {
        phoneNumber: data.phoneNumber,
        firstName: data.firstName,
        lastName: data.lastName,
      },
      $setOnInsert: { joinedAt: new Date() },
    },
    { upsert: true, new: true }
  );
  return student!;
}

export async function getAllStudents(): Promise<IStudent[]> {
  return Student.find({});
}

export async function findStudentByTelegramId(telegramId: number): Promise<IStudent | null> {
  return Student.findOne({ telegramId });
}
