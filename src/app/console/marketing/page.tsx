import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';
import { MarketingClient } from '@/components/MarketingClient';

export const dynamic = 'force-dynamic';

export default async function ConsoleMarketingPage() {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) redirect('/console');

  const [promos, announcements, events] = await Promise.all([
    prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } }),
    prisma.announcement.findMany({ include: { event: true }, orderBy: { sentAt: 'desc' }, take: 20 }),
    prisma.event.findMany({ where: { status: 'PUBLISHED' }, select: { id: true, eventName: true } }),
  ]);

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Marketing & Communications"
      subtitle="Promotional discount codes and centralized event broadcast notifications"
    >
      <MarketingClient
        promos={promos.map((p) => ({
          id: p.id,
          code: p.code,
          description: p.description,
          discountType: p.discountType,
          discountValue: p.discountValue,
          isActive: p.isActive,
          timesUsed: p.timesUsed,
          maxUses: p.maxUses,
          validUntil: p.validUntil.toISOString(),
        }))}
        announcements={announcements.map((a) => ({
          id: a.id,
          title: a.title,
          message: a.message,
          audience: a.audience,
          eventName: a.event?.eventName || 'All Events',
          recipientsCount: a.recipientsCount,
          sentAt: a.sentAt.toISOString().slice(0, 16).replace('T', ' '),
        }))}
        events={events}
      />
    </ConsoleShell>
  );
}
