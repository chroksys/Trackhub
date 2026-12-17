'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarDays, MapPin } from 'lucide-react';

interface RaceOption {
  id: string;
  raceName: string;
  discipline: string;
  category: string;
  distance: string;
  entryFee: number;
  startTime: string;
  maxEntries: number;
  spotsLeft: number;
}

interface EventWithRaces {
  id: string;
  eventName: string;
  description: string;
  startDateTime: string;
  bannerImage: string;
  venueName: string;
  venueLocation: string;
  races: RaceOption[];
}

export function AthleteRaceRegisterClient({
  events,
  registeredIds,
  initialEventId = '',
}: {
  events: EventWithRaces[];
  registeredIds: string[];
  initialEventId?: string;
}) {
  const router = useRouter();
  const [selectedEventId, setSelectedEventId] = useState(
    initialEventId && events.some((e) => e.id === initialEventId) ? initialEventId : 'ALL'
  );
  const [disciplineFilter, setDisciplineFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function registerRace(raceId: string, method: string) {
    setBusyId(raceId);
    setFeedback(null);
    try {
      const res = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ raceId, paymentMethod: method }),
      });
      const data = await res.json();
      setBusyId(null);
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Could not register.' });
        return;
      }
      setFeedback({
        type: 'success',
        text: `Registered! Assigned Bib #${data.registration.bibNumber} (${data.registration.status}).`,
      });
      router.refresh();
    } catch {
      setBusyId(null);
      setFeedback({ type: 'error', text: 'Network error. Please try again.' });
    }
  }

  const visibleEvents = events.filter((ev) => selectedEventId === 'ALL' || ev.id === selectedEventId);

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span>{feedback.text}</span>
          {feedback.type === 'error' && /gender|Male|Female|age|Youth|Masters/i.test(feedback.text) && (
            <Link href="/console/profile" className="underline font-bold">
              Update Athlete Profile &rarr;
            </Link>
          )}
        </div>
      )}

      {events.length > 0 && (
        <div className="th-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedEventId('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                selectedEventId === 'ALL'
                  ? 'bg-[#0E1A2B] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Events ({events.length})
            </button>
            {events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEventId(ev.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  selectedEventId === ev.id
                    ? 'bg-[#F2542D] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {ev.eventName} ({ev.races.length})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {['ALL', 'TRACK', 'FIELD', 'ROAD'].map((disc) => (
              <button
                key={disc}
                type="button"
                onClick={() => setDisciplineFilter(disc)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase transition-colors ${
                  disciplineFilter === disc
                    ? 'bg-[#1D6FE8] text-white'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                {disc}
              </button>
            ))}
          </div>
        </div>
      )}

      {visibleEvents.map((ev) => {
        const filteredRaces = ev.races.filter(
          (r) => disciplineFilter === 'ALL' || r.discipline === disciplineFilter
        );

        return (
          <section key={ev.id} className="th-card overflow-hidden">
            {/* Event Header */}
            <div className="relative bg-[#0E1A2B] text-white p-5 sm:p-6">
              <div
                className="absolute inset-0 bg-cover bg-center opacity-20"
                style={{ backgroundImage: `url('${ev.bannerImage}')` }}
              />
              <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="th-badge th-badge-orange">Published Event</span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-200">
                      <CalendarDays className="w-3.5 h-3.5" />
                      {new Date(ev.startDateTime).toLocaleString('en-UG', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                      <MapPin className="w-3.5 h-3.5" />
                      {ev.venueName}
                    </span>
                  </div>
                  <h2 className="font-heading font-extrabold text-2xl sm:text-3xl uppercase text-white">
                    {ev.eventName}
                  </h2>
                  <p className="text-xs text-slate-300 mt-1 max-w-2xl line-clamp-2">{ev.description}</p>
                </div>
                <Link
                  href={`/events/${ev.id}`}
                  className="bg-white/15 hover:bg-white/25 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap"
                >
                  Event Details &rarr;
                </Link>
              </div>
            </div>

            {/* Event Races */}
            <div className="p-4 sm:p-5 divide-y divide-slate-100">
              {filteredRaces.map((r) => {
                const already = registeredIds.includes(r.id);
                return (
                  <div
                    key={r.id}
                    className="py-4 first:pt-1 last:pb-1 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="th-badge th-badge-blue">{r.discipline}</span>
                        <span className="th-badge th-badge-neutral">{r.category}</span>
                        <span className="text-xs text-slate-500">Start: {r.startTime}</span>
                      </div>
                      <h3 className="text-lg sm:text-xl uppercase font-heading font-bold text-[#0E1A2B]">
                        {r.raceName} <span className="text-slate-400">({r.distance})</span>
                      </h3>
                      <p className="text-xs font-semibold text-slate-600 mt-0.5">
                        {r.entryFee > 0
                          ? `Entry Fee: UGX ${Math.round(r.entryFee).toLocaleString()}`
                          : 'Free Entry'}{' '}
                        &bull; {r.spotsLeft} / {r.maxEntries} spots remaining
                      </p>
                    </div>
                    <div>
                      {already ? (
                        <span className="th-badge th-badge-success">Registered</span>
                      ) : r.spotsLeft <= 0 ? (
                        <span className="th-badge th-badge-danger">Full</span>
                      ) : r.entryFee === 0 ? (
                        <button
                          disabled={busyId === r.id}
                          onClick={() => registerRace(r.id, 'MTN_MOMO')}
                          className="th-btn-primary py-2 px-4 text-xs"
                        >
                          {busyId === r.id ? 'Registering...' : 'Register Free'}
                        </button>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <button
                            disabled={busyId === r.id}
                            onClick={() => registerRace(r.id, 'MTN_MOMO')}
                            className="th-btn-primary py-2 px-3 text-xs"
                          >
                            {busyId === r.id ? 'Processing...' : 'Register via MTN MoMo'}
                          </button>
                          <button
                            disabled={busyId === r.id}
                            onClick={() => registerRace(r.id, 'AIRTEL_MONEY')}
                            className="th-btn-navy py-2 px-3 text-xs"
                          >
                            Airtel Money
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {ev.races.length === 0 && (
                <div className="py-6 text-center text-xs text-slate-500">
                  Races for this event haven&apos;t been scheduled yet. Check back soon.
                </div>
              )}

              {ev.races.length > 0 && filteredRaces.length === 0 && (
                <div className="py-6 text-center text-xs text-slate-500">
                  No {disciplineFilter.toLowerCase()} races in this event.
                </div>
              )}
            </div>
          </section>
        );
      })}

      {events.length === 0 && (
        <div className="th-card p-10 text-center text-slate-400">
          No published events are open for registration yet.
        </div>
      )}
    </div>
  );
}
