'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, X } from 'lucide-react';

interface EventItem {
  id: string;
  eventName: string;
  description: string;
  startDateTime: string;
  status: string;
  ticketLimit: number;
  venueId: string;
  venueName: string;
  bannerImage: string;
  regularPrice: number;
  vipPrice: number;
  groupPrice: number;
  racesCount: number;
  soldCount: number;
}

interface RaceItem {
  id: string;
  eventId: string;
  eventName: string;
  raceName: string;
  discipline: string;
  category: string;
  distance: string;
  entryFee: number;
  startTime: string;
  maxEntries: number;
  entriesCount: number;
  refereeName: string;
}

interface VenueItem {
  id: string;
  name: string;
  location: string;
  capacity: number;
  eventsCount: number;
}

interface ClubItem {
  id: string;
  name: string;
  city: string;
  athletesCount: number;
}

interface OrgItem {
  id: string;
  name: string;
  city: string;
  eventsCount: number;
  usersCount: number;
}

const BANNER_OPTIONS = [
  { value: '/images/pexels-ansey-30144519.webp', label: 'Track Curve Runners' },
  { value: '/images/pexels-runffwpu-5997872.webp', label: 'Stadium Sprinters' },
  { value: '/images/pexels-gaby-lopez-301814849-18618746.webp', label: 'Starting Blocks Sprint' },
  { value: '/images/pexels-uiliamnornberg-40136695.webp', label: 'Marathon Runner' },
  { value: '/images/pexels-bilge-467050998-37016171.webp', label: '1500m Track Line' },
  { value: '/images/pexels-mikhail-nilov-8455978.webp', label: 'Track Starting Line' },
];

export function CompetitionsClient({
  events,
  races,
  venues,
  clubs,
  organizations,
  referees,
}: {
  events: EventItem[];
  races: RaceItem[];
  venues: VenueItem[];
  clubs: ClubItem[];
  organizations: OrgItem[];
  referees: { id: string; fullName: string }[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'events' | 'races' | 'venues'>('events');
  const [drawer, setDrawer] = useState<null | 'event' | 'race' | 'venue' | 'club' | 'org'>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Event form state
  const [evName, setEvName] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evVenueId, setEvVenueId] = useState(venues[0]?.id || '');
  const [evLimit, setEvLimit] = useState('5000');
  const [evStatus, setEvStatus] = useState('PUBLISHED');
  const [evBanner, setEvBanner] = useState(BANNER_OPTIONS[0].value);
  const [evReg, setEvReg] = useState('25000');
  const [evVip, setEvVip] = useState('75000');
  const [evGrp, setEvGrp] = useState('100000');

  // Race form state
  const [rEventId, setREventId] = useState(events[0]?.id || '');
  const [rName, setRName] = useState('');
  const [rDisc, setRDisc] = useState('TRACK');
  const [rCat, setRCat] = useState('MEN');
  const [rDist, setRDist] = useState('100m');
  const [rFee, setRFee] = useState('30000');
  const [rTime, setRTime] = useState('14:00');
  const [rMax, setRMax] = useState('32');
  const [rRefId, setRRefId] = useState('');

  // Venue / Club / Org state
  const [vName, setVName] = useState('');
  const [vLoc, setVLoc] = useState('Kampala, Uganda');
  const [vCap, setVCap] = useState('20000');

  function openNewEvent() {
    setEditingEventId(null);
    setEvName('');
    setEvDesc('');
    setEvDate('');
    setEvVenueId(venues[0]?.id || '');
    setEvLimit('5000');
    setEvStatus('PUBLISHED');
    setEvBanner(BANNER_OPTIONS[0].value);
    setEvReg('25000');
    setEvVip('75000');
    setEvGrp('100000');
    setError('');
    setDrawer('event');
  }

  function openEditEvent(ev: EventItem) {
    setEditingEventId(ev.id);
    setEvName(ev.eventName);
    setEvDesc(ev.description);
    setEvDate(ev.startDateTime.slice(0, 16));
    setEvVenueId(ev.venueId);
    setEvLimit(String(ev.ticketLimit));
    setEvStatus(ev.status);
    setEvBanner(ev.bannerImage);
    setEvReg(String(ev.regularPrice));
    setEvVip(String(ev.vipPrice));
    setEvGrp(String(ev.groupPrice));
    setError('');
    setDrawer('event');
  }

  async function saveEvent(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    const res = await fetch('/api/events', {
      method: editingEventId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingEventId,
        eventName: evName,
        description: evDesc,
        startDateTime: evDate,
        venueId: evVenueId,
        ticketLimit: Number(evLimit),
        status: evStatus,
        bannerImage: evBanner,
        regularPrice: Number(evReg),
        vipPrice: Number(evVip),
        groupPrice: Number(evGrp),
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error || 'Failed to save event.');
      return;
    }
    setDrawer(null);
    router.refresh();
  }

  async function quickStatus(id: string, status: string) {
    await fetch('/api/events', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    router.refresh();
  }

  async function saveRace(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    const res = await fetch('/api/races', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: rEventId || events[0]?.id,
        raceName: rName,
        discipline: rDisc,
        category: rCat,
        distance: rDist,
        entryFee: Number(rFee),
        startTime: rTime,
        maxEntries: Number(rMax),
        assignedRefereeId: rRefId || null,
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error || 'Failed to add race.');
      return;
    }
    setRName('');
    setDrawer(null);
    router.refresh();
  }

  async function saveVenueOrClub(e: React.FormEvent, entity: 'venue' | 'club' | 'organization') {
    e.preventDefault();
    setSaving(true);
    setError('');
    const res = await fetch('/api/venues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity, name: vName, location: vLoc, city: vLoc, capacity: Number(vCap) }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error || 'Could not save record.');
      return;
    }
    setVName('');
    setDrawer(null);
    router.refresh();
  }

  return (
    <div>
      {/* Segmented Tab Bar + Contextual Primary CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex bg-[#E8EDF4] p-1 rounded-xl gap-1">
          {([
            ['events', `Events (${events.length})`],
            ['races', `Races (${races.length})`],
            ['venues', `Venues, Clubs & Orgs (${venues.length})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                tab === key ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600 hover:text-[#0E1A2B]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {tab === 'events' && (
            <button onClick={openNewEvent} className="th-btn-primary py-2 text-xs">
              <Plus className="w-4 h-4" /> New Event
            </button>
          )}
          {tab === 'races' && (
            <button onClick={() => { setError(''); setREventId(events[0]?.id || ''); setDrawer('race'); }} className="th-btn-primary py-2 text-xs">
              <Plus className="w-4 h-4" /> Add Race
            </button>
          )}
          {tab === 'venues' && (
            <>
              <button onClick={() => { setError(''); setVName(''); setVLoc('Kampala, Uganda'); setDrawer('venue'); }} className="th-btn-primary py-2 text-xs">
                <Plus className="w-4 h-4" /> Add Venue
              </button>
              <button onClick={() => { setError(''); setVName(''); setVLoc('Kampala'); setDrawer('club'); }} className="th-btn-navy py-2 text-xs">
                <Plus className="w-4 h-4" /> Add Club
              </button>
              <button onClick={() => { setError(''); setVName(''); setVLoc('Kampala'); setDrawer('org'); }} className="th-btn-outline py-2 text-xs">
                <Plus className="w-4 h-4" /> Add Organizer
              </button>
            </>
          )}
        </div>
      </div>

      {/* EVENTS TABLE */}
      {tab === 'events' && (
        <div className="th-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Venue</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Sold / Limit</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-3.5 px-4">
                      <Link href={`/events/${ev.id}`} className="font-semibold text-[#0E1A2B] hover:text-[#F2542D]">{ev.eventName}</Link>
                      <div className="text-xs text-slate-400">{ev.racesCount} race(s) &bull; Regular UGX {Math.round(ev.regularPrice).toLocaleString()}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">{ev.venueName}</td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">{new Date(ev.startDateTime).toLocaleString('en-UG', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    <td className="py-3.5 px-4 text-xs font-semibold">{ev.soldCount} / {ev.ticketLimit.toLocaleString()}</td>
                    <td className="py-3.5 px-4">
                      <select value={ev.status} onChange={(e) => quickStatus(ev.id, e.target.value)} className="rounded-lg border border-slate-200 text-xs px-2 py-1 bg-white">
                        <option value="DRAFT">DRAFT</option>
                        <option value="PUBLISHED">PUBLISHED</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button onClick={() => openEditEvent(ev)} className="th-btn-outline py-1 px-3 text-xs">Edit</button>
                    </td>
                  </tr>
                ))}
                {events.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      No events yet. Add a Venue first under the <strong>Venues</strong> tab, then click <strong>+ New Event</strong>.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RACES TABLE */}
      {tab === 'races' && (
        <div className="th-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Race</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Discipline</th>
                  <th className="py-3 px-4">Fee (UGX)</th>
                  <th className="py-3 px-4">Entries</th>
                  <th className="py-3 px-4">Referee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {races.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0E1A2B]">{r.raceName}</div>
                      <div className="text-xs text-slate-400">{r.distance} &bull; {r.category} &bull; {r.startTime}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">{r.eventName}</td>
                    <td className="py-3 px-4"><span className="th-badge th-badge-blue">{r.discipline}</span></td>
                    <td className="py-3 px-4 font-semibold">{Math.round(r.entryFee).toLocaleString()}</td>
                    <td className="py-3 px-4">{r.entriesCount} / {r.maxEntries}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{r.refereeName || 'Unassigned'}</td>
                  </tr>
                ))}
                {races.length === 0 && (
                  <tr><td colSpan={6} className="py-12 text-center text-slate-400">No races configured yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VENUES, CLUBS & ORGANIZERS */}
      {tab === 'venues' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 th-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 font-heading font-bold text-lg uppercase">Stadiums &amp; Venues ({venues.length})</div>
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr><th className="py-2.5 px-4">Venue</th><th className="py-2.5 px-4">Location</th><th className="py-2.5 px-4">Capacity</th><th className="py-2.5 px-4">Events</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {venues.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3 px-4 font-semibold text-[#0E1A2B]">{v.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{v.location}</td>
                    <td className="py-3 px-4 font-bold">{v.capacity.toLocaleString()}</td>
                    <td className="py-3 px-4"><span className="th-badge th-badge-navy">{v.eventsCount}</span></td>
                  </tr>
                ))}
                {venues.length === 0 && (
                  <tr><td colSpan={4} className="py-10 text-center text-slate-400">No venues added yet. Click &quot;+ Add Venue&quot;.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="th-card p-5">
              <h3 className="text-lg uppercase mb-3">Athletics Clubs ({clubs.length})</h3>
              <div className="space-y-2">
                {clubs.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm">{c.name}</div>
                      <div className="text-xs text-slate-400">{c.city}</div>
                    </div>
                    <span className="th-badge th-badge-blue">{c.athletesCount} Athletes</span>
                  </div>
                ))}
                {clubs.length === 0 && <p className="text-xs text-slate-400">No clubs added yet.</p>}
              </div>
            </div>

            <div className="th-card p-5">
              <h3 className="text-lg uppercase mb-3">Multi-Tenant Organizers ({organizations.length})</h3>
              <div className="space-y-2">
                {organizations.map((o) => (
                  <div key={o.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm">{o.name}</div>
                      <div className="text-xs text-slate-400">{o.city}</div>
                    </div>
                    <span className="th-badge th-badge-neutral">{o.eventsCount} Events</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SLIDE-OVER DRAWER MODAL */}
      {drawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200">
              <h3 className="text-2xl uppercase">
                {drawer === 'event' ? (editingEventId ? 'Edit Event' : 'Create Event') : drawer === 'race' ? 'Add Race' : drawer === 'venue' ? 'Add Venue' : drawer === 'club' ? 'Add Club' : 'Add Organizer'}
              </h3>
              <button onClick={() => setDrawer(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>

            {error && <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold">{error}</div>}

            {drawer === 'event' && (
              <form onSubmit={saveEvent} className="space-y-3.5">
                <div><label className="th-label">Event Name</label><input value={evName} onChange={(e) => setEvName(e.target.value)} className="th-input" required /></div>
                <div><label className="th-label">Description</label><textarea rows={3} value={evDesc} onChange={(e) => setEvDesc(e.target.value)} className="th-input" required /></div>
                <div><label className="th-label">Start Date &amp; Time</label><input type="datetime-local" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="th-input" required /></div>
                <div>
                  <label className="th-label">Venue (Capacity Enforced)</label>
                  <select value={evVenueId} onChange={(e) => setEvVenueId(e.target.value)} className="th-input" required>
                    <option value="">Select venue…</option>
                    {venues.map((v) => <option key={v.id} value={v.id}>{v.name} (Cap: {v.capacity.toLocaleString()})</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="th-label">Ticket Limit</label><input type="number" min={1} value={evLimit} onChange={(e) => setEvLimit(e.target.value)} className="th-input" required /></div>
                  <div>
                    <label className="th-label">Status</label>
                    <select value={evStatus} onChange={(e) => setEvStatus(e.target.value)} className="th-input">
                      <option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="th-label">Event Photography</label>
                  <select value={evBanner} onChange={(e) => setEvBanner(e.target.value)} className="th-input">
                    {BANNER_OPTIONS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div><label className="th-label">Regular</label><input type="number" value={evReg} onChange={(e) => setEvReg(e.target.value)} className="th-input" required /></div>
                  <div><label className="th-label">VIP</label><input type="number" value={evVip} onChange={(e) => setEvVip(e.target.value)} className="th-input" required /></div>
                  <div><label className="th-label">Group</label><input type="number" value={evGrp} onChange={(e) => setEvGrp(e.target.value)} className="th-input" required /></div>
                </div>
                <button type="submit" disabled={saving} className="th-btn-primary w-full py-3 mt-2">{saving ? 'Saving…' : 'Save Event'}</button>
              </form>
            )}

            {drawer === 'race' && (
              <form onSubmit={saveRace} className="space-y-3.5">
                <div>
                  <label className="th-label">Event</label>
                  <select value={rEventId} onChange={(e) => setREventId(e.target.value)} className="th-input" required>
                    <option value="">Select event…</option>
                    {events.map((e) => <option key={e.id} value={e.id}>{e.eventName}</option>)}
                  </select>
                </div>
                <div><label className="th-label">Race Name</label><input value={rName} onChange={(e) => setRName(e.target.value)} placeholder="e.g. 100m Men Final" className="th-input" required /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="th-label">Discipline</label><select value={rDisc} onChange={(e) => setRDisc(e.target.value)} className="th-input"><option value="TRACK">Track</option><option value="FIELD">Field</option><option value="ROAD">Road</option></select></div>
                  <div><label className="th-label">Category</label><select value={rCat} onChange={(e) => setRCat(e.target.value)} className="th-input"><option value="MEN">Men</option><option value="WOMEN">Women</option><option value="MIXED">Mixed</option><option value="YOUTH">Youth</option><option value="MASTERS">Masters</option></select></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="th-label">Distance</label><input value={rDist} onChange={(e) => setRDist(e.target.value)} className="th-input" required /></div>
                  <div><label className="th-label">Start Time</label><input type="time" value={rTime} onChange={(e) => setRTime(e.target.value)} className="th-input" required /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="th-label">Entry Fee (UGX)</label><input type="number" value={rFee} onChange={(e) => setRFee(e.target.value)} className="th-input" required /></div>
                  <div><label className="th-label">Max Entries</label><input type="number" min={1} value={rMax} onChange={(e) => setRMax(e.target.value)} className="th-input" required /></div>
                </div>
                <div>
                  <label className="th-label">Assigned Referee</label>
                  <select value={rRefId} onChange={(e) => setRRefId(e.target.value)} className="th-input">
                    <option value="">Unassigned</option>
                    {referees.map((ref) => <option key={ref.id} value={ref.id}>{ref.fullName}</option>)}
                  </select>
                </div>
                <button type="submit" disabled={saving} className="th-btn-primary w-full py-3">{saving ? 'Saving…' : 'Save Race'}</button>
              </form>
            )}

            {(drawer === 'venue' || drawer === 'club' || drawer === 'org') && (
              <form onSubmit={(e) => saveVenueOrClub(e, drawer === 'org' ? 'organization' : drawer)} className="space-y-4">
                <div><label className="th-label">Name</label><input value={vName} onChange={(e) => setVName(e.target.value)} className="th-input" required placeholder={drawer === 'venue' ? 'Mandela National Stadium, Namboole' : drawer === 'club' ? 'Kampala Athletics Club' : 'Uganda Athletics Federation'} /></div>
                <div><label className="th-label">{drawer === 'venue' ? 'Location' : 'City'}</label><input value={vLoc} onChange={(e) => setVLoc(e.target.value)} className="th-input" required /></div>
                {drawer === 'venue' && (
                  <div><label className="th-label">Maximum Capacity</label><input type="number" min={1} value={vCap} onChange={(e) => setVCap(e.target.value)} className="th-input" required /></div>
                )}
                <button type="submit" disabled={saving} className="th-btn-primary w-full py-3">{saving ? 'Saving…' : 'Save'}</button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
