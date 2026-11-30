import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';
import { OfflineScannerClient } from '@/components/OfflineScannerClient';

export const dynamic = 'force-dynamic';

export default async function ConsoleScannerPage() {
  const user = await getSessionUser();
  if (!user || !['GATE_STAFF', 'ADMIN', 'ORGANIZER'].includes(user.role)) redirect('/console');

  const [events, recent] = await Promise.all([
    prisma.event.findMany({ where: { status: 'PUBLISHED' }, select: { id: true, eventName: true }, orderBy: { startDateTime: 'asc' } }),
    prisma.ticket.findMany({
      where: { status: 'USED' },
      include: { order: { include: { event: true } }, checkedInBy: true },
      orderBy: { checkedInAt: 'desc' },
      take: 15,
    }),
  ]);

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Offline-First Gate QR Scanner"
      subtitle="Cryptographic HMAC-SHA256 verification with local manifest caching for stadium networks"
    >
      <OfflineScannerClient
        events={events}
        recentScans={recent.map((t) => ({
          ticketCode: t.ticketCode,
          holderName: t.holderName,
          eventName: t.order.event.eventName,
          checkedInAt: t.checkedInAt ? t.checkedInAt.toLocaleTimeString() : '-',
          officer: t.checkedInBy?.fullName || '-',
        }))}
      />
    </ConsoleShell>
  );
}
