'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function AthleteRaceRegisterClient({
  races,
  registeredIds,
}: {
  races: {
    id: string;
    raceName: string;
    eventName: string;
    venueName: string;
    discipline: string;
    category: string;
    distance: string;
    entryFee: number;
    startTime: string;
    spotsLeft: number;
  }[];
  registeredIds: string[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  async function registerRace(raceId: string, method: string) {
    setBusyId(raceId);
    setMsg('');
    const res = await fetch('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ raceId, paymentMethod: method }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setMsg(data.error || 'Could not register.');
      return;
    }
    setMsg(`Confirmed! Assigned Bib #${data.registration.bibNumber}.`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {msg && <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">{msg}</div>}
      {races.map((r) => {
        const already = registeredIds.includes(r.id);
        return (
          <div key={r.id} className="th-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex gap-2 mb-1">
                <span className="th-badge th-badge-blue">{r.discipline}</span>
                <span className="th-badge th-badge-neutral">{r.category}</span>
                <span className="text-xs text-slate-500">{r.startTime}</span>
              </div>
              <h3 className="text-xl uppercase">{r.raceName} ({r.distance})</h3>
              <p className="text-xs text-slate-500">{r.eventName} &mdash; {r.venueName}</p>
              <p className="text-xs font-semibold text-[#0E1A2B] mt-1">
                Entry Fee: UGX {Math.round(r.entryFee).toLocaleString()} &bull; {r.spotsLeft} spots remaining
              </p>
            </div>
            <div>
              {already ? (
                <span className="th-badge th-badge-success">Registered</span>
              ) : r.spotsLeft <= 0 ? (
                <span className="th-badge th-badge-danger">Full</span>
              ) : (
                <div className="flex gap-2">
                  <button disabled={busyId === r.id} onClick={() => registerRace(r.id, 'MTN_MOMO')} className="th-btn-primary py-2 px-3 text-xs">
                    Register via MTN MoMo
                  </button>
                  <button disabled={busyId === r.id} onClick={() => registerRace(r.id, 'AIRTEL_MONEY')} className="th-btn-navy py-2 px-3 text-xs">
                    Airtel Money
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}
      {races.length === 0 && <div className="th-card p-10 text-center text-slate-400">No published races open for registration yet.</div>}
    </div>
  );
}
