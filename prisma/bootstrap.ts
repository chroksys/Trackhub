import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Bootstrap ONLY a single clean Administrator account & default Organization so you start from scratch.
  const org = await prisma.organization.upsert({
    where: { slug: 'uganda-athletics' },
    update: {},
    create: {
      name: 'TrackHub Uganda Operations',
      slug: 'uganda-athletics',
      city: 'Kampala',
      contactEmail: 'admin@trackhub.ug',
    },
  });

  const existingAdmin = await prisma.user.findUnique({ where: { email: 'admin@trackhub.ug' } });
  if (!existingAdmin) {
    const hash = await bcrypt.hash('TrackHub2026!', 12);
    await prisma.user.create({
      data: {
        fullName: 'TrackHub Admin',
        email: 'admin@trackhub.ug',
        phoneNumber: '+256 700 000000',
        passwordHash: hash,
        role: 'ADMIN',
        organizationId: org.id,
      },
    });
    console.log('Bootstrapped clean Admin account: admin@trackhub.ug / TrackHub2026!');
  } else {
    console.log('Admin account already exists. Database remains clean.');
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
