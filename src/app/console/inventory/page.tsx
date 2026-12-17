import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';
import { InventoryClient } from '@/components/InventoryClient';

export const dynamic = 'force-dynamic';

export default async function ConsoleInventoryPage() {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) redirect('/console');

  const orgScope =
    user.role === 'ORGANIZER' && user.organizationId
      ? { OR: [{ organizationId: user.organizationId }, { organizationId: null }] }
      : {};

  const [items, events, movements, preselectedBySize] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: orgScope,
      include: { event: { select: { id: true, eventName: true } } },
      orderBy: [{ category: 'asc' }, { name: 'asc' }, { size: 'asc' }],
    }),
    prisma.event.findMany({
      where: user.role === 'ORGANIZER' && user.organizationId ? { organizationId: user.organizationId } : {},
      select: { id: true, eventName: true },
      orderBy: { startDateTime: 'asc' },
    }),
    prisma.inventoryMovement.findMany({
      where: user.role === 'ORGANIZER' && user.organizationId ? { item: orgScope } : {},
      include: {
        item: { select: { name: true, size: true, sku: true, category: true } },
        ticket: { select: { ticketCode: true, holderName: true } },
        performedBy: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
    }),
    prisma.ticket.groupBy({
      by: ['vestSize'],
      where: {
        status: { in: ['VALID', 'USED'] },
        vestCollected: false,
      },
      _count: { id: true },
    }),
  ]);

  const reservedMap: Record<string, number> = {};
  for (const row of preselectedBySize) {
    reservedMap[row.vestSize] = row._count.id;
  }

  return (
    <ConsoleShell
      user={{ fullName: user.fullName, email: user.email, role: user.role, initials: getInitials(user.fullName) }}
      title="Gear & Vest Inventory"
      subtitle="Manage running vest sizes, race bibs, medals, timing chips, and automatic gate handover stock deductions"
    >
      <InventoryClient
        items={items.map((it) => ({
          id: it.id,
          name: it.name,
          category: it.category,
          size: it.size,
          sku: it.sku,
          eventName: it.event?.eventName || 'All Events (General Stock)',
          quantityTotal: it.quantityTotal,
          quantityIssued: it.quantityIssued,
          quantityAvailable: it.quantityAvailable,
          lowStockThreshold: it.lowStockThreshold,
          notes: it.notes,
        }))}
        events={events}
        reservedByVestSize={reservedMap}
        movements={movements.map((m) => ({
          id: m.id,
          itemName: m.item.name,
          size: m.item.size,
          sku: m.item.sku,
          type: m.type,
          quantityDelta: m.quantityDelta,
          reason: m.reason,
          ticketRef: m.ticket ? `${m.ticket.ticketCode} (${m.ticket.holderName})` : '—',
          actor: m.performedBy?.fullName || 'System',
          createdAt: m.createdAt.toISOString(),
        }))}
      />
    </ConsoleShell>
  );
}
