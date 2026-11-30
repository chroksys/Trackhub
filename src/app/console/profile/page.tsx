import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';
import { ProfileClient } from '@/components/ProfileClient';

export const dynamic = 'force-dynamic';

export default async function ConsoleProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const clubs = await prisma.club.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="My Profile & Security"
      subtitle="Update your contact details, athletics club affiliation, and password"
    >
      <ProfileClient
        user={{
          fullName: user.fullName,
          email: user.email,
          phoneNumber: user.phoneNumber,
          role: user.role,
          createdAt: user.createdAt.toISOString().slice(0, 10),
          organizationName: user.organization?.name || 'TrackHub Uganda',
        }}
        athlete={
          user.athleteProfile
            ? {
                gender: user.athleteProfile.gender,
                dateOfBirth: user.athleteProfile.dateOfBirth ? user.athleteProfile.dateOfBirth.toISOString().slice(0, 10) : '',
                clubId: user.athleteProfile.clubId || '',
              }
            : null
        }
        clubs={clubs}
      />
    </ConsoleShell>
  );
}
