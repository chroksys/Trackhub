import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { PublicNav } from '@/components/PublicNav';
import { StippleFooter } from '@/components/StippleFooter';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [user, events, recentWinners, totalAthletes, totalRaces, totalTickets] = await Promise.all([
    getSessionUser(),
    prisma.event.findMany({
      where: { status: 'PUBLISHED' },
      include: {
        venue: true,
        _count: { select: { races: true } },
        orders: { include: { tickets: { where: { status: { in: ['VALID', 'USED'] } }, select: { id: true } } } },
      },
      orderBy: { startDateTime: 'asc' },
    }),
    prisma.raceResult.findMany({
      where: { position: 1 },
      include: {
        registration: {
          include: {
            athlete: { include: { user: true, club: true } },
            race: { include: { event: true } },
          },
        },
      },
      orderBy: { recordedAt: 'desc' },
      take: 5,
    }),
    prisma.athlete.count(),
    prisma.race.count(),
    prisma.ticket.count({ where: { status: { in: ['VALID', 'USED'] } } }),
  ]);

  const partners = [
    { src: '/images/mtn-14-1024x690.webp', alt: 'MTN MoMo' },
    { src: '/images/67356e4160cbfbe604d71050bbf3526e.webp', alt: 'Airtel Money' },
    { src: '/images/partner-stanbic.webp', alt: 'Stanbic Bank Uganda' },
    { src: '/images/partner-equity.webp', alt: 'Equity Bank Uganda' },
    { src: '/images/partner-uba.webp', alt: 'UBA Uganda' },
    { src: '/images/partner-ura.webp', alt: 'Uganda Revenue Authority' },
    { src: '/images/partner-mofped.webp', alt: 'MoFPED Uganda' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNav user={user ? { fullName: user.fullName, role: user.role } : null} />

      {/* Hero Section */}
      <section className="relative bg-[#0E1A2B] text-white overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25"
          style={{ backgroundImage: "url('/images/pexels-ansey-30144519.webp')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E1A2B]/95 via-[#0E1A2B]/80 to-[#0E1A2B]/55" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <span className="th-badge th-badge-orange mb-4">Uganda Athletics Event Platform</span>
              <h1 className="font-heading font-extrabold uppercase text-white text-5xl sm:text-6xl leading-[1.02] mb-4">
                Connecting Athletes, Events and Fans.
              </h1>
              <p className="text-slate-300 text-base sm:text-lg max-w-xl mb-7 leading-relaxed">
                Enterprise athletics management for Uganda&apos;s track &amp; field meets, road races, and marathons. Book cryptographically signed QR tickets in UGX and track verified results live.
              </p>
              <div className="flex flex-wrap gap-3">
                <a href="#catalog" className="th-btn-primary px-6 py-3">Browse Competitions</a>
                <Link href="/results" className="inline-flex items-center justify-center px-6 py-3 rounded-xl border border-white/25 text-white font-semibold text-sm hover:bg-white/10 transition-colors">
                  Official Results
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-10 pt-7 border-t border-white/15">
                <div>
                  <div className="font-heading font-extrabold text-3xl text-white">{events.length}</div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Published Events</div>
                </div>
                <div>
                  <div className="font-heading font-extrabold text-3xl text-white">{totalAthletes}</div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Athletes</div>
                </div>
                <div>
                  <div className="font-heading font-extrabold text-3xl text-white">{totalRaces}</div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Scheduled Races</div>
                </div>
                <div>
                  <div className="font-heading font-extrabold text-3xl text-[#F2542D]">{totalTickets}</div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Signed QR Passes</div>
                </div>
              </div>
            </div>

            <div className="hidden lg:block lg:col-span-5">
              <div className="rounded-2xl bg-white/10 backdrop-blur border border-white/15 p-4">
                <img
                  src="/images/pexels-gaby-lopez-301814849-18618746.webp"
                  alt="Sprinter in starting blocks"
                  className="w-full h-64 object-cover rounded-xl mb-3"
                />
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">Next Official Meet</div>
                    <div className="font-heading font-bold text-xl text-white uppercase">
                      {events[0] ? events[0].eventName : 'Ready for Your First Event'}
                    </div>
                  </div>
                  {events[0] ? (
                    <Link href={`/events/${events[0].id}`} className="th-btn-primary py-2 px-3.5 text-xs">
                      Tickets
                    </Link>
                  ) : (
                    <Link href="/login" className="th-btn-primary py-2 px-3.5 text-xs">
                      Admin Login
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Eventbrite-Style Published Events Catalog */}
      <section id="catalog" className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <span className="th-badge th-badge-blue mb-2">Season Calendar</span>
            <h2 className="text-3xl sm:text-4xl uppercase">Upcoming Athletics Events</h2>
          </div>
          {user && (
            <Link href="/console/events" className="th-btn-outline text-xs">Manage Competitions</Link>
          )}
        </div>

        {events.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((ev) => {
              const sold = ev.orders.reduce((acc, o) => acc + o.tickets.length, 0);
              const remaining = Math.max(0, ev.ticketLimit - sold);
              return (
                <div key={ev.id} className="th-card overflow-hidden flex flex-col hover:-translate-y-0.5 transition-transform">
                  <img src={ev.bannerImage} alt={ev.eventName} className="w-full h-48 object-cover" />
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                      <span className="th-badge th-badge-success">{ev.status}</span>
                      <span className="text-xs text-slate-500 font-medium">
                        {new Date(ev.startDateTime).toLocaleDateString('en-UG', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                    <h3 className="text-2xl uppercase mb-1 leading-tight">{ev.eventName}</h3>
                    <p className="text-xs text-slate-500 mb-4">{ev.venue.name} &mdash; {ev.venue.location}</p>
                    <div className="grid grid-cols-3 gap-2 text-center border-t border-slate-100 pt-3 mt-auto">
                      <div>
                        <div className="font-bold text-sm text-[#0E1A2B]">{ev._count.races}</div>
                        <div className="text-[11px] text-slate-500">Races</div>
                      </div>
                      <div className="border-x border-slate-100">
                        <div className="font-bold text-sm text-[#0E1A2B]">{remaining.toLocaleString()}</div>
                        <div className="text-[11px] text-slate-500">Seats Left</div>
                      </div>
                      <div>
                        <div className="font-bold text-sm text-[#0E1A2B]">UGX {Math.round(ev.regularPrice).toLocaleString()}</div>
                        <div className="text-[11px] text-slate-500">From</div>
                      </div>
                    </div>
                  </div>
                  <div className="bg-[#F2542D] text-white px-5 py-3 flex items-center justify-between">
                    <span className="text-xs font-semibold">HMAC QR Ticketing Open</span>
                    <Link href={`/events/${ev.id}`} className="bg-white text-[#0E1A2B] text-xs font-bold px-3.5 py-1.5 rounded-lg hover:bg-slate-50">
                      View Event
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="th-card p-10 text-center">
            <h3 className="text-2xl uppercase mb-2">No Published Competitions Yet</h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
              Your database is clean and ready for live data. Sign in as Administrator to add your first Ugandan stadium, athletics event, and races.
            </p>
            <Link href={user ? '/console/events' : '/login'} className="th-btn-primary">
              {user ? 'Create First Event' : 'Sign In as Administrator'}
            </Link>
          </div>
        )}

        {/* Recent Official Winners (if any) */}
        {recentWinners.length > 0 && (
          <div className="th-card p-6 mt-10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-2xl uppercase">Latest Official Winners</h3>
              <Link href="/results" className="text-xs font-semibold text-[#F2542D]">View All Results</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Athlete</th>
                    <th className="py-2.5 px-3">Club</th>
                    <th className="py-2.5 px-3">Race</th>
                    <th className="py-2.5 px-3">Mark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentWinners.map((w) => (
                    <tr key={w.id}>
                      <td className="py-3 px-3 font-semibold text-[#0E1A2B]">{w.registration.athlete.user.fullName}</td>
                      <td className="py-3 px-3 text-slate-500">{w.registration.athlete.club?.name || 'Independent'}</td>
                      <td className="py-3 px-3">{w.registration.race.raceName}</td>
                      <td className="py-3 px-3 font-bold text-[#0E1A2B]">{w.performance}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Official Uganda Partners & Payment Rails — Borderless Left-to-Right Marquee */}
        <div className="mt-16 pt-10 border-t border-slate-200/70">
          <div className="text-center mb-8">
            <span className="th-badge th-badge-neutral mb-2">Uganda Ecosystem</span>
            <h2 className="text-2xl sm:text-3xl uppercase">Official Partners &amp; Payment Rails</h2>
            <p className="text-xs text-slate-500 mt-1">Trusted mobile money &amp; institutional settlement across Uganda</p>
          </div>
          <div className="th-marquee-shell py-4">
            <div className="th-marquee-track">
              {[...partners, ...partners].map((p, idx) => (
                <div key={`${p.alt}-${idx}`} className="flex items-center justify-center shrink-0 px-2">
                  <img src={p.src} alt={p.alt} className="th-partner-logo" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <StippleFooter />
    </div>
  );
}
