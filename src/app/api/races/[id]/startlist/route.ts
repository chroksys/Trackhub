import { NextResponse } from 'next/server';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER', 'REFEREE'].includes(user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { id } = await context.params;
  const race = await prisma.race.findUnique({
    where: { id },
    include: {
      event: { include: { venue: true } },
      registrations: {
        where: { status: 'CONFIRMED' },
        include: { athlete: { include: { user: true, club: true } } },
        orderBy: [{ heatNumber: 'asc' }, { laneNumber: 'asc' }, { bibNumber: 'asc' }],
      },
    },
  });

  if (!race) return NextResponse.json({ error: 'Race not found.' }, { status: 404 });

  const pdfDoc = await PDFDocument.create();
  let page = pdfDoc.addPage([595, 842]); // Portrait A4
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);

  page.drawRectangle({ x: 0, y: 762, width: 595, height: 80, color: rgb(0.055, 0.102, 0.169) });
  page.drawRectangle({ x: 0, y: 758, width: 595, height: 4, color: rgb(0.949, 0.329, 0.176) });
  page.drawText('TRACKHUB OFFICIAL CALL-ROOM START LIST', { x: 32, y: 810, size: 15, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText(`${race.event.eventName} — ${race.raceName} (${race.distance}, ${race.category})`, {
    x: 32,
    y: 788,
    size: 10,
    font: fontReg,
    color: rgb(0.85, 0.89, 0.94),
  });
  page.drawText(`Venue: ${race.event.venue.name} | Start: ${race.startTime} | Entries: ${race.registrations.length}`, {
    x: 32,
    y: 772,
    size: 8.5,
    font: fontReg,
    color: rgb(0.75, 0.8, 0.88),
  });

  let y = 732;
  const drawCols = () => {
    page.drawRectangle({ x: 32, y: y - 5, width: 531, height: 20, color: rgb(0.94, 0.96, 0.98) });
    page.drawText('HEAT', { x: 38, y: y + 1, size: 8.5, font: fontBold });
    page.drawText('LANE', { x: 78, y: y + 1, size: 8.5, font: fontBold });
    page.drawText('BIB', { x: 118, y: y + 1, size: 8.5, font: fontBold });
    page.drawText('ATHLETE', { x: 175, y: y + 1, size: 8.5, font: fontBold });
    page.drawText('CLUB', { x: 345, y: y + 1, size: 8.5, font: fontBold });
    page.drawText('KIT', { x: 475, y: y + 1, size: 8.5, font: fontBold });
    page.drawText('CALL', { x: 525, y: y + 1, size: 8.5, font: fontBold });
    y -= 24;
  };
  drawCols();

  for (const reg of race.registrations) {
    if (y < 52) {
      page = pdfDoc.addPage([595, 842]);
      y = 795;
      drawCols();
    }
    page.drawText(`H${reg.heatNumber}`, { x: 38, y, size: 9, font: fontBold });
    page.drawText(reg.laneNumber ? `L${reg.laneNumber}` : '-', { x: 78, y, size: 9, font: fontReg });
    page.drawText(`#${reg.bibNumber}`, { x: 118, y, size: 9, font: fontBold });
    page.drawText(reg.athlete.user.fullName.slice(0, 28), { x: 175, y, size: 9, font: fontReg });
    page.drawText((reg.athlete.club?.name || 'Independent').slice(0, 22), { x: 345, y, size: 8.5, font: fontReg });
    page.drawText(reg.kitCollected ? 'YES' : 'NO', { x: 475, y, size: 8.5, font: fontBold });
    page.drawRectangle({ x: 530, y: y - 1, width: 10, height: 10, borderWidth: 0.8, borderColor: rgb(0.3, 0.35, 0.4) });
    y -= 20;
  }

  const bytes = await pdfDoc.save();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="StartList_${race.raceName.replace(/\s+/g, '_')}.pdf"`,
    },
  });
}
