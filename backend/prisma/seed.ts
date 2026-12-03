import { config } from 'dotenv';
import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

config({ path: ['.env', '../.env'], quiet: true });

async function main(): Promise<void> {
  const email = process.env.SEED_DEMO_EMAIL?.trim();
  const password = process.env.SEED_DEMO_PASSWORD;

  if (!email || !password) {
    console.log('SEED_DEMO_EMAIL / SEED_DEMO_PASSWORD not set, skipping demo user seed.');
    return;
  }

  if (password.length < 8) {
    throw new Error('SEED_DEMO_PASSWORD must be at least 8 characters long.');
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to run the seed.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const passwordHash = await argon2.hash(password);
    const user = await prisma.user.upsert({
      where: { email },
      create: { email, passwordHash, role: 'ADMIN' },
      update: { passwordHash },
    });
    console.log(`Seeded demo user ${user.email} (${user.role}).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
