import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { ConsoleShell } from '@/components/ConsoleShell';
import { UsersSettingsClient } from '@/components/UsersSettingsClient';

export const dynamic = 'force-dynamic';

export default async function ConsoleUsersPage() {
  const user = await getSessionUser();
  if (!user || user.role !== 'ADMIN') redirect('/console');

  const [users, auditLogs] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
  ]);

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Users & System Settings"
      subtitle="Provision Referees, Gate Staff, and Organizers, inspect Audit Logs & Supabase config"
    >
      <UsersSettingsClient
        currentUserId={user.id}
        users={users.map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          phoneNumber: u.phoneNumber,
          role: u.role,
          isActive: u.isActive,
        }))}
        auditLogs={auditLogs.map((a) => ({
          id: a.id,
          actorEmail: a.actorEmail,
          action: a.action,
          entityType: a.entityType,
          details: a.details,
          createdAt: a.createdAt.toISOString().slice(0, 19).replace('T', ' '),
        }))}
        supabaseReady={isSupabaseConfigured}
      />
    </ConsoleShell>
  );
}
