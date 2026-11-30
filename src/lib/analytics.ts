import { prisma } from './prisma';

export async function getDashboardAnalytics(eventId?: string, organizationId?: string) {
  const now = new Date();

  const eventWhere = {
    ...(eventId ? { id: eventId } : {}),
    ...(organizationId ? { organizationId } : {}),
  };

  const eventScopeFilter = {
    ...(eventId ? { id: eventId } : {}),
    ...(organizationId ? { organizationId } : {}),
  };
  const hasEventScope = Boolean(eventId || organizationId);

  const ticketWhere = {
    status: { in: ['VALID', 'USED'] },
    ...(hasEventScope ? { order: { event: eventScopeFilter } } : {}),
  };
  const paymentWhere = {
    status: 'COMPLETED',
    ...(hasEventScope
      ? {
          OR: [
            { order: { event: eventScopeFilter } },
            { registration: { race: { event: eventScopeFilter } } },
          ],
        }
      : {}),
  };
  const raceWhere = hasEventScope ? { event: eventScopeFilter } : {};
  const resultWhere = hasEventScope ? { registration: { race: { event: eventScopeFilter } } } : {};

  const [
    events,
    tickets,
    payments,
    races,
    results,
    totalAthletes,
    clubs,
  ] = await Promise.all([
    prisma.event.findMany({ where: eventWhere, include: { venue: true }, orderBy: { eventName: 'asc' } }),
    prisma.ticket.findMany({ where: ticketWhere, include: { order: { select: { createdAt: true, eventId: true } } } }),
    prisma.payment.findMany({
      where: paymentWhere,
      include: {
        order: { select: { eventId: true } },
        registration: { select: { race: { select: { eventId: true } } } },
      },
    }),
    prisma.race.findMany({
      where: raceWhere,
      include: {
        registrations: { where: { status: { in: ['PENDING', 'CONFIRMED'] } }, select: { id: true } },
      },
    }),
    prisma.raceResult.findMany({
      where: resultWhere,
      include: {
        registration: {
          include: {
            race: { select: { discipline: true, raceName: true, event: { select: { eventName: true } } } },
            athlete: { include: { user: { select: { fullName: true } }, club: { select: { name: true } } } },
          },
        },
      },
      orderBy: [{ position: 'asc' }, { recordedAt: 'desc' }],
    }),
    hasEventScope
      ? prisma.athlete.count({ where: { registrations: { some: { race: { event: eventScopeFilter } } } } })
      : prisma.athlete.count(),
    prisma.club.findMany({ include: { _count: { select: { athletes: true } } }, orderBy: { name: 'asc' } }),
  ]);

  const totalEvents = events.length;
  const upcomingEvents = events.filter((e) => e.status === 'PUBLISHED' && e.startDateTime >= now).length;
  const totalTicketsSold = tickets.length;
  const totalAttendance = tickets.filter((t) => t.status === 'USED').length;
  const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);
  const attendanceRate = totalTicketsSold > 0 ? Math.round((totalAttendance / totalTicketsSold) * 100) : 0;

  // 1. Ticket Sales Over Time
  const salesMap = new Map<string, number>();
  for (const t of tickets) {
    const day = t.order.createdAt.toISOString().slice(0, 10);
    salesMap.set(day, (salesMap.get(day) || 0) + 1);
  }
  const salesOverTime = Array.from(salesMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, count]) => ({ day, count }));

  // 2. Revenue Per Event & 3. Attendance Against Tickets Sold
  const eventMetrics = events.map((ev) => {
    const rev = payments
      .filter((p) => p.order?.eventId === ev.id || p.registration?.race?.eventId === ev.id)
      .reduce((s, p) => s + p.amount, 0);
    const sold = tickets.filter((t) => t.order.eventId === ev.id).length;
    const attended = tickets.filter((t) => t.order.eventId === ev.id && t.status === 'USED').length;
    return {
      name: ev.eventName.length > 22 ? ev.eventName.slice(0, 22) + '…' : ev.eventName,
      revenue: rev,
      sold,
      attended,
    };
  });

  // 4. Ticket Sales by Category
  const catNames: Record<string, string> = { REGULAR: 'Regular Stand', VIP: 'VIP Pavilion', GROUP: 'Group Pass' };
  const catCounts = new Map<string, number>();
  for (const t of tickets) {
    const label = catNames[t.ticketType] || t.ticketType;
    catCounts.set(label, (catCounts.get(label) || 0) + 1);
  }
  const ticketByCategory = Array.from(catCounts.entries()).map(([name, value]) => ({ name, value }));

  // 5. Revenue by Payment Method
  const methodNames: Record<string, string> = {
    MTN_MOMO: 'MTN MoMo',
    AIRTEL_MONEY: 'Airtel Money',
    BANK_CARD: 'Bank Card',
  };
  const methodSums = new Map<string, number>();
  for (const p of payments) {
    const label = methodNames[p.method] || p.method;
    methodSums.set(label, (methodSums.get(label) || 0) + p.amount);
  }
  const revenueByMethod = Array.from(methodSums.entries()).map(([name, value]) => ({ name, value }));

  // 6. Athlete Participation by Race
  const participationByRace = races
    .map((r) => ({ name: `${r.raceName} (${r.category})`, entries: r.registrations.length }))
    .sort((a, b) => b.entries - a.entries)
    .slice(0, 8);

  // 7. Race Results & Performance Statistics
  const disciplines = ['TRACK', 'FIELD', 'ROAD'];
  const resultsStats = disciplines.map((d) => ({
    discipline: d.charAt(0) + d.slice(1).toLowerCase(),
    results: results.filter((r) => r.registration.race.discipline === d).length,
    pbs: results.filter((r) => r.registration.race.discipline === d && r.isPersonalBest).length,
    records: results.filter((r) => r.registration.race.discipline === d && r.isRecord).length,
  }));

  return {
    kpis: {
      totalEvents,
      upcomingEvents,
      totalTicketsSold,
      totalAttendance,
      attendanceRate,
      totalRevenue,
      totalAthletes,
      totalRaces: races.length,
    },
    charts: {
      salesOverTime,
      eventMetrics,
      ticketByCategory,
      revenueByMethod,
      participationByRace,
      resultsStats,
    },
    leaderboard: results.slice(0, 12),
    topClubs: clubs
      .map((c) => ({ id: c.id, name: c.name, city: c.city, athletes: c._count.athletes }))
      .sort((a, b) => b.athletes - a.athletes)
      .slice(0, 5),
  };
}
