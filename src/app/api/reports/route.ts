import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { generateReportExcelBuffer, generateReportPdfBytes } from '@/lib/reports';

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'financial';
  const eventId = searchParams.get('eventId') || undefined;
  const format = searchParams.get('format') || 'json';

  // H2: Tenant scoping for Organizers
  const orgId = user.role === 'ORGANIZER' && user.organizationId ? user.organizationId : undefined;
  const eventScope = {
    ...(eventId ? { id: eventId } : {}),
    ...(orgId ? { organizationId: orgId } : {}),
  };
  const hasEventScope = Boolean(eventId || orgId);

  let title = 'Financial Revenue Report (Completed Payments Only)';
  let headers: string[] = [];
  let rows: string[][] = [];

  if (type === 'events') {
    title = 'Events Summary Report';
    const events = await prisma.event.findMany({
      where: hasEventScope ? eventScope : {},
      include: { venue: true, orders: { include: { tickets: true } } },
    });
    headers = ['Event Name', 'Venue', 'Date', 'Status', 'Ticket Limit', 'Sold', 'Checked In'];
    rows = events.map((e) => {
      const allTickets = e.orders.flatMap((o) => o.tickets);
      const sold = allTickets.filter((t) => t.status === 'VALID' || t.status === 'USED').length;
      const used = allTickets.filter((t) => t.status === 'USED').length;
      return [e.eventName, e.venue.name, e.startDateTime.toISOString().slice(0, 16), e.status, String(e.ticketLimit), String(sold), String(used)];
    });
  } else if (type === 'tickets') {
    title = 'Ticket Sales Report';
    const tickets = await prisma.ticket.findMany({
      where: hasEventScope ? { order: { event: eventScope } } : {},
      include: { order: { include: { event: true } } },
    });
    headers = ['Ticket ID', 'Order', 'Event', 'Holder', 'Category', 'Price (UGX)', 'Status'];
    rows = tickets.map((t) => [
      t.ticketCode, t.order.orderCode, t.order.event.eventName, t.holderName, t.ticketType, String(Math.round(t.price)), t.status,
    ]);
  } else if (type === 'attendance') {
    title = 'Gate Attendance Report';
    const tickets = await prisma.ticket.findMany({
      where: { status: 'USED', ...(hasEventScope ? { order: { event: eventScope } } : {}) },
      include: { order: { include: { event: true } }, checkedInBy: true },
    });
    headers = ['Ticket ID', 'Event', 'Holder', 'Category', 'Checked In At', 'Gate Staff'];
    rows = tickets.map((t) => [
      t.ticketCode,
      t.order.event.eventName,
      t.holderName,
      t.ticketType,
      t.checkedInAt ? t.checkedInAt.toISOString().slice(0, 19).replace('T', ' ') : '-',
      t.checkedInBy?.fullName || '-',
    ]);
  } else if (type === 'performance') {
    title = 'Athlete Performance Report';
    const results = await prisma.raceResult.findMany({
      where: hasEventScope ? { registration: { race: { event: eventScope } } } : {},
      include: {
        registration: {
          include: {
            athlete: { include: { user: true, club: true } },
            race: { include: { event: true } },
          },
        },
      },
      orderBy: { position: 'asc' },
    });
    headers = ['Athlete', 'Club', 'Event', 'Race', 'Pos', 'Mark', 'PB', 'Record'];
    rows = results.map((r) => [
      r.registration.athlete.user.fullName,
      r.registration.athlete.club?.name || 'Independent',
      r.registration.race.event.eventName,
      r.registration.race.raceName,
      `#${r.position}`,
      r.performance,
      r.isPersonalBest ? 'Yes' : 'No',
      r.isRecord ? 'Yes' : 'No',
    ]);
  } else {
    const payments = await prisma.payment.findMany({
      where: {
        status: 'COMPLETED',
        ...(hasEventScope
          ? { OR: [{ order: { event: eventScope } }, { registration: { race: { event: eventScope } } }] }
          : {}),
      },
      include: { order: { include: { event: true } }, registration: { include: { race: { include: { event: true } } } } },
    });
    headers = ['Reference', 'Source', 'Event', 'Method', 'Provider', 'Amount (UGX)', 'Paid At'];
    let total = 0;
    rows = payments.map((p) => {
      total += p.amount;
      const evName = p.order?.event.eventName || p.registration?.race.event.eventName || '-';
      const src = p.order ? p.order.orderCode : `BIB-${p.registration?.bibNumber || ''}`;
      return [p.providerReference, src, evName, p.method, p.provider, String(Math.round(p.amount)), p.paidAt?.toISOString().slice(0, 16) || '-'];
    });
    rows.push(['TOTAL COMPLETED REVENUE', '', '', '', '', `UGX ${Math.round(total).toLocaleString('en-UG')}`, '']);
  }

  if (format === 'pdf') {
    const pdfBytes = await generateReportPdfBytes(title, headers, rows);
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="TrackHub_${type}_report.pdf"`,
      },
    });
  }

  if (format === 'excel') {
    const xlsxBuf = await generateReportExcelBuffer(title, headers, rows);
    return new NextResponse(new Uint8Array(xlsxBuf), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="TrackHub_${type}_report.xlsx"`,
      },
    });
  }

  return NextResponse.json({ title, headers, rows });
}
