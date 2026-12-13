import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { env } from '../config/env';
import { IUser, User } from '../models/User';

export interface SeedAdminInput {
  name: string;
  email: string;
  password: string;
}

export async function seedAdmin(input: SeedAdminInput): Promise<IUser> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });

  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
    }
    return existing;
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  return User.create({
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'admin',
  });
}

async function runCli(): Promise<void> {
  const name = process.env.ADMIN_NAME;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error('ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set in environment');
  }

  await connectDatabase(env.activeMongoUri);
  const admin = await seedAdmin({ name, email, password });
  console.log(`Admin user ready: ${admin.email} (${admin.role})`);
  await disconnectDatabase();
}

if (require.main === module) {
  runCli().catch(async (err) => {
    console.error('Failed to seed admin:', err);
    await disconnectDatabase();
    process.exit(1);
  });
}
