import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const TABLES = [
  'Organization',
  'User',
  'Club',
  'Athlete',
  'Venue',
  'Event',
  'Race',
  'Registration',
  'PromoCode',
  'Order',
  'Ticket',
  'Payment',
  'RaceResult',
  'Announcement',
  'WebhookEvent',
  'PasswordResetToken',
  'AuditLog',
];

async function main() {
  await prisma.$executeRawUnsafe('REVOKE ALL ON SCHEMA public FROM anon, authenticated;');
  for (const table of TABLES) {
    await prisma.$executeRawUnsafe(`ALTER TABLE "public"."${table}" ENABLE ROW LEVEL SECURITY;`);
    await prisma.$executeRawUnsafe(`REVOKE ALL ON TABLE "public"."${table}" FROM anon, authenticated;`);
  }
  console.log(`Locked down RLS and revoked anon/authenticated grants on all ${TABLES.length} Supabase tables.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
