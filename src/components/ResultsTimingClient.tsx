'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileDown, Upload } from 'lucide-react';

interface EntryRow {
  registrationId: string;
  bibNumber: string;
  heatNumber: number;
  laneNumber: string;
  kitCollected: boolean;
  athleteName: string;
  clubName: string;
  position: string;
  performance: string;
  numericScore: string;
  isPersonalBest: boolean;
  isRecord: boolean;
}

export function ResultsTimingClient({
  races,
  selectedRaceId,
  entries: initialEntries,
}: {
  races: { id: string; label: string }[];
  selectedRaceId: string;
  entries: EntryRow[];
}) {
  const router = useRouter();
  const [raceId, setRaceId] = useState(selectedRaceId);
  const [rows, setRows] = useState(initialEntries);
  const [csvText, setCsvText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  async function saveRow(row: EntryRow) {
    setStatusMsg('');
    await fetch('/api/registrations', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registrationId: row.registrationId,
        heatNumber: Number(row.heatNumber) || 1,
        laneNumber: row.laneNumber ? Number(row.laneNumber) : null,
        kitCollected: row.kitCollected,
      }),
    });

    if (row.performance.trim()) {
      await fetch('/api/results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registrationId: row.registrationId,
          position: Number(row.position) || 1,
          performance: row.performance,
          numericScore: Number(row.numericScore) || 0,
          isPersonalBest: row.isPersonalBest,
          isRecord: row.isRecord,
        }),
      });
    }
    setStatusMsg(`Saved heat/lane, kit status & mark for ${row.athleteName}.`);
    router.refresh();
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg('');
    const res = await fetch('/api/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'csv_import', raceId, csvText }),
    });
    const data = await res.json();
    setStatusMsg(data.message || data.error || 'Import complete.');
    if (res.ok) {
      setCsvText('');
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="th-card p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-bold uppercase text-slate-500">Select Race Heat:</span>
        <select
          value={raceId}
          onChange={(e) => {
            setRaceId(e.target.value);
            router.push(`/console/results?raceId=${e.target.value}`);
          }}
          className="th-input text-xs py-2 max-w-md"
        >
          {races.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          {races.length === 0 && <option value="">No races available</option>}
        </select>

        {raceId && (
          <a href={`/api/races/${raceId}/startlist`} className="th-btn-navy py-2 px-3.5 text-xs">
            <FileDown className="w-4 h-4" /> Download Start List PDF
          </a>
        )}
        {statusMsg && <span className="text-xs font-semibold text-emerald-700 ml-auto">{statusMsg}</span>}
      </div>

      {/* FinishLynx / Chip-Timing Bulk CSV Import */}
      <form onSubmit={handleCsvImport} className="th-card p-5">
        <div className="flex items-center gap-2 mb-2">
          <Upload className="w-4 h-4 text-[#F2542D]" />
          <h3 className="text-lg uppercase">FinishLynx / Hy-Tek / Chip-Timing CSV Import</h3>
        </div>
        <p className="text-xs text-slate-500 mb-3">
          Paste timing CSV lines: <code>bibNumber,position,performance,numericScore,isPB,isRecord</code>
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <textarea
            rows={2}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="bibNumber,position,performance,numericScore,isPB,isRecord"
            className="th-input text-xs font-mono flex-1"
          />
          <button type="submit" disabled={!raceId || !csvText.trim()} className="th-btn-navy px-5 text-xs shrink-0 self-start sm:self-stretch">
            Import Timing CSV
          </button>
        </div>
      </form>

      {/* Heats, Lanes, Kit Pickup & Official Timing Table */}
      <div className="th-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">Bib</th>
                <th className="py-3 px-3">Athlete</th>
                <th className="py-3 px-3">Heat</th>
                <th className="py-3 px-3">Lane</th>
                <th className="py-3 px-3">Kit</th>
                <th className="py-3 px-3">Pos</th>
                <th className="py-3 px-3">Mark</th>
                <th className="py-3 px-3">Flags</th>
                <th className="py-3 px-3 text-right">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, idx) => (
                <tr key={row.registrationId}>
                  <td className="py-3 px-3 font-mono text-xs font-bold">#{row.bibNumber}</td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-[#0E1A2B]">{row.athleteName}</div>
                    <div className="text-xs text-slate-400">{row.clubName}</div>
                  </td>
                  <td className="py-3 px-3 w-16">
                    <input type="number" min={1} value={row.heatNumber} onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, heatNumber: Number(e.target.value) || 1 } : x)))} className="th-input py-1 px-2 text-xs" />
                  </td>
                  <td className="py-3 px-3 w-16">
                    <input type="number" min={1} max={12} value={row.laneNumber} placeholder="-" onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, laneNumber: e.target.value } : x)))} className="th-input py-1 px-2 text-xs" />
                  </td>
                  <td className="py-3 px-3 text-xs">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={row.kitCollected} onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, kitCollected: e.target.checked } : x)))} />
                      <span>Picked</span>
                    </label>
                  </td>
                  <td className="py-3 px-3 w-16">
                    <input type="number" min={1} value={row.position} onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, position: e.target.value } : x)))} className="th-input py-1 px-2 text-xs" />
                  </td>
                  <td className="py-3 px-3 w-28">
                    <input value={row.performance} placeholder="10.24s" onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, performance: e.target.value } : x)))} className="th-input py-1 px-2 text-xs" />
                  </td>
                  <td className="py-3 px-3 text-xs space-x-2 whitespace-nowrap">
                    <label className="inline-flex items-center gap-1"><input type="checkbox" checked={row.isPersonalBest} onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, isPersonalBest: e.target.checked } : x)))} /> PB</label>
                    <label className="inline-flex items-center gap-1"><input type="checkbox" checked={row.isRecord} onChange={(e) => setRows((p) => p.map((x, i) => (i === idx ? { ...x, isRecord: e.target.checked } : x)))} /> Rec</label>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button onClick={() => saveRow(row)} className="th-btn-primary py-1.5 px-3 text-xs">Save</button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={9} className="py-10 text-center text-slate-400">No confirmed athlete entries for this race yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
