import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

// POST /api/results -> Single referee result entry OR bulk FinishLynx/Chip-Timing CSV import
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !['REFEREE', 'ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Only authorized Referees can enter race results.' }, { status: 403 });
  }

  try {
    const body = await req.json();

    // Bulk FinishLynx / Chip-Timing CSV Import (columns: bibNumber,position,performance,numericScore,isPB,isRecord)
    if (body.mode === 'csv_import') {
      const raceId = String(body.raceId || '');
      const csvText = String(body.csvText || '').trim();
      if (!raceId || !csvText) {
        return NextResponse.json({ error: 'Select a race and paste or upload CSV timing lines.' }, { status: 400 });
      }

      const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let imported = 0;

      for (const line of lines) {
        if (line.toLowerCase().startsWith('bib')) continue; // skip header row
        const [bib, posStr, perf, scoreStr, pbStr, recStr] = line.split(',').map((c) => (c || '').trim());
        if (!bib || !posStr || !perf) continue;

        const reg = await prisma.registration.findFirst({ where: { raceId, bibNumber: bib } });
        if (!reg) continue;

        await prisma.raceResult.upsert({
          where: { registrationId: reg.id },
          update: {
            position: Number(posStr) || 1,
            performance: perf,
            numericScore: Number(scoreStr) || 0,
            isPersonalBest: pbStr?.toLowerCase() === 'true' || pbStr === '1',
            isRecord: recStr?.toLowerCase() === 'true' || recStr === '1',
            recordedById: user.id,
            recordedAt: new Date(),
          },
          create: {
            registrationId: reg.id,
            position: Number(posStr) || 1,
            performance: perf,
            numericScore: Number(scoreStr) || 0,
            isPersonalBest: pbStr?.toLowerCase() === 'true' || pbStr === '1',
            isRecord: recStr?.toLowerCase() === 'true' || recStr === '1',
            recordedById: user.id,
          },
        });
        imported++;
      }

      return NextResponse.json({ imported, message: `Imported ${imported} official timing result(s).` });
    }

    // Single result upsert
    const registrationId = String(body.registrationId || '');
    const position = Math.max(1, Number(body.position || 1));
    const performance = String(body.performance || '').trim();
    const numericScore = Number(body.numericScore || 0);
    const isPersonalBest = Boolean(body.isPersonalBest);
    const isRecord = Boolean(body.isRecord);

    if (!registrationId || !performance) {
      return NextResponse.json({ error: 'Registration and performance mark are required.' }, { status: 400 });
    }

    const result = await prisma.raceResult.upsert({
      where: { registrationId },
      update: { position, performance, numericScore, isPersonalBest, isRecord, recordedById: user.id, recordedAt: new Date() },
      create: { registrationId, position, performance, numericScore, isPersonalBest, isRecord, recordedById: user.id },
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'RESULT_RECORDED',
      entityType: 'RaceResult',
      entityId: result.id,
      details: `Pos #${position} — ${performance} (PB: ${isPersonalBest}, Record: ${isRecord})`,
    });

    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Failed to save result.' }, { status: 400 });
  }
}
