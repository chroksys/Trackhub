import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getInitials, getSessionUser } from '@/lib/auth';
import { getDashboardAnalytics } from '@/lib/analytics';
import { ConsoleShell } from '@/components/ConsoleShell';
import { BentoRevenueBars, BentoSalesTrend } from '@/components/ConsoleBentoCharts';

export const dynamic = 'force-dynamic';

export default async function ConsoleDashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const shellUser = {
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    initials: getInitials(user.fullName),
  };

  // ADMIN / ORGANIZER BENTO CONTROL CENTER
  if (user.role === 'ADMIN' || user.role === 'ORGANIZER') {
    const orgId = user.role === 'ORGANIZER' && user.organizationId ? user.organizationId : undefined;
    const [analytics, recentOrders] = await Promise.all([
      getDashboardAnalytics(undefined, orgId),
      prisma.order.findMany({
        where: orgId ? { event: { organizationId: orgId } } : {},
        include: { user: true, event: true },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
    ]);

    return (
      <ConsoleShell user={shellUser} title="Organizer Control Center" subtitle="Live ticketing, attendance, revenue, and competition telemetry">
        <section className="rounded-3xl bg-gradient-to-br from-[#5A6E85] via-[#41546A] to-[#16253A] p-6 text-white mb-7">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-2xl sm:text-3xl uppercase text-white mb-0.5">Athletics Operations Overview</h2>
              <p className="text-xs text-slate-200/80">Real-time database telemetry across Ugandan events, ticket sales, and gate admissions.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/console/events" className="th-btn-primary py-2.5 px-4 text-xs whitespace-nowrap">Manage Competitions</Link>
              <Link
                href="/console/reports"
                className="inline-flex items-center justify-center text-center bg-white text-[#0E1A2B] font-semibold text-xs px-5 py-2.5 rounded-full hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Export Reports
              </Link>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-4">
            {/* Editorial Athlete Card */}
            <div className="lg:col-span-4 relative rounded-2xl overflow-hidden min-h-[290px] bg-[#0E1A2B]">
              <img src="/images/pexels-mikhail-nilov-8454953.webp" alt="Competition Control" className="w-full h-full object-cover object-top absolute inset-0" />
              <div className="relative z-10 h-full flex flex-col justify-end p-5 bg-gradient-to-t from-[#0E1A2B]/90 via-[#0E1A2B]/25 to-transparent">
                <h3 className="text-2xl uppercase text-white mb-2">Competition Control</h3>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {['Track', 'Field', 'Road', 'HMAC QR', 'UGX'].map((tag) => (
                    <span key={tag} className="bg-white/20 backdrop-blur text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-2.5 border-t border-white/20 text-xs">
                  <span className="text-slate-300">Upcoming Events</span>
                  <span className="font-heading font-extrabold text-lg">{analytics.kpis.upcomingEvents} Published</span>
                </div>
              </div>
            </div>

            {/* Center 400m Track Telemetry + Sales Trend */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              <div className="bg-white text-slate-900 rounded-2xl p-4 shadow-md">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h4 className="text-lg uppercase leading-none">400m Track Telemetry</h4>
                    <span className="text-[11px] text-slate-500">Active races &amp; stadium check-in</span>
                  </div>
                  <span className="th-badge th-badge-blue">{analytics.kpis.attendanceRate}% In</span>
                </div>
                <svg viewBox="0 0 360 154" className="w-full max-h-36">
                  <rect x="6" y="6" width="348" height="142" rx="71" fill="#4E6580" stroke="#CBD5E1" strokeWidth="2" />
                  <rect x="18" y="18" width="324" height="118" rx="59" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" strokeDasharray="4 3" />
                  <rect x="30" y="30" width="300" height="94" rx="47" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
                  <rect x="44" y="44" width="272" height="66" rx="33" fill="#3B506B" stroke="#FFFFFF" strokeWidth="1.5" />
                  <line x1="252" y1="6" x2="252" y2="44" stroke="#F2542D" strokeWidth="3" />
                  <text x="180" y="74" textAnchor="middle" fill="#FFFFFF" fontWeight="800" fontSize="22">{analytics.kpis.totalRaces} RACES</text>
                  <text x="180" y="94" textAnchor="middle" fill="#CBD5E1" fontSize="10">{analytics.kpis.totalAthletes} REGISTERED ATHLETES</text>
                </svg>
              </div>

              <div className="bg-white text-slate-900 rounded-2xl p-4 shadow-md flex-1">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="text-lg uppercase">Ticket Sales Trend</h4>
                  <Link href="/console/analytics" className="text-xs font-semibold text-[#F2542D]">7 Charts</Link>
                </div>
                <BentoSalesTrend data={analytics.charts.salesOverTime} />
              </div>
            </div>

            {/* Right KPI Tiles + Active Clubs */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white text-slate-900 rounded-2xl p-4 shadow-md">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Revenue</div>
                  <div className="font-heading font-extrabold text-2xl text-[#F2542D] mt-1">
                    UGX {Math.round(analytics.kpis.totalRevenue).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-400">Completed only</div>
                </div>
                <div className="bg-white text-slate-900 rounded-2xl p-4 shadow-md">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tickets Sold</div>
                  <div className="font-heading font-extrabold text-3xl text-[#0E1A2B] mt-1">{analytics.kpis.totalTicketsSold}</div>
                  <div className="text-[11px] text-slate-400">{analytics.kpis.totalAttendance} attended</div>
                </div>
                <div className="bg-white text-slate-900 rounded-2xl p-4 shadow-md">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Events</div>
                  <div className="font-heading font-extrabold text-3xl text-[#0E1A2B] mt-1">{analytics.kpis.totalEvents}</div>
                  <div className="text-[11px] text-slate-400">{analytics.kpis.upcomingEvents} published</div>
                </div>
                <div className="bg-white text-slate-900 rounded-2xl p-4 shadow-md">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Attendance</div>
                  <div className="font-heading font-extrabold text-3xl text-[#1D6FE8] mt-1">{analytics.kpis.attendanceRate}%</div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
                    <div className="h-full bg-[#1D6FE8]" style={{ width: `${analytics.kpis.attendanceRate}%` }} />
                  </div>
                </div>
              </div>

              <div className="bg-white text-slate-900 rounded-2xl p-4 shadow-md flex-1">
                <h4 className="text-lg uppercase mb-2">Most Active Clubs</h4>
                {analytics.topClubs.length > 0 ? (
                  <div className="space-y-2.5">
                    {analytics.topClubs.map((c) => (
                      <div key={c.id}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-slate-800">{c.name}</span>
                          <span className="font-bold">{c.athletes}</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#F2542D]" style={{ width: `${Math.min(100, Math.max(8, c.athletes * 12))}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No athletics clubs added yet. Add clubs under Competitions.</p>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 th-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-xl sm:text-2xl">Recent Ticket Orders</h3>
              <Link href="/console/tickets" className="th-btn-outline py-1.5 px-4 text-xs whitespace-nowrap shrink-0">View Sales</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Order</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Event</th>
                    <th className="py-2.5 px-3">Total (UGX)</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 px-3 font-mono text-xs font-bold">{o.orderCode}</td>
                      <td className="py-3 px-3">{o.user?.fullName || o.guestEmail || 'Guest Fan'}</td>
                      <td className="py-3 px-3 text-xs text-slate-500">{o.event.eventName}</td>
                      <td className="py-3 px-3 font-bold">{Math.round(o.totalAmount).toLocaleString()}</td>
                      <td className="py-3 px-3">
                        <span className={`th-badge ${o.status === 'COMPLETED' ? 'th-badge-success' : o.status === 'REFUNDED' ? 'th-badge-warning' : 'th-badge-danger'}`}>
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {recentOrders.length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-slate-400">No ticket orders yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 th-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-2xl uppercase">Revenue Per Event (UGX)</h3>
              <Link href="/console/analytics" className="text-xs font-semibold text-[#1D6FE8]">Full Analytics</Link>
            </div>
            <BentoRevenueBars data={analytics.charts.eventMetrics} />
          </div>
        </div>
      </ConsoleShell>
    );
  }

  // GATE STAFF DASHBOARD
  if (user.role === 'GATE_STAFF') {
    const recentScans = await prisma.ticket.findMany({
      where: { checkedInById: user.id, status: 'USED' },
      include: { order: { include: { event: true } } },
      orderBy: { checkedInAt: 'desc' },
      take: 15,
    });
    return (
      <ConsoleShell user={shellUser} title="Gate Operations" subtitle="Offline-first HMAC QR ticket validation">
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 th-card bg-[#0E1A2B] text-white p-6">
            <span className="th-badge th-badge-orange mb-3">Offline-First Ready</span>
            <h2 className="text-3xl uppercase text-white mb-2">Launch Gate QR Scanner</h2>
            <p className="text-sm text-slate-300 mb-6">
              Sync event manifests before gates open so scans verify in under 10ms even if stadium cellular data drops.
            </p>
            <div className="font-heading font-extrabold text-5xl text-white mb-1">{recentScans.length}</div>
            <div className="text-xs text-slate-400 mb-6">Tickets Checked In by You</div>
            <Link href="/console/scanner" className="th-btn-primary w-full py-3">Open Camera Scanner</Link>
          </div>
          <div className="lg:col-span-7 th-card p-6">
            <h3 className="text-2xl uppercase mb-4">Recent Gate Admissions</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-y border-slate-200">
                  <tr><th className="py-2 px-3">Ticket</th><th className="py-2 px-3">Holder</th><th className="py-2 px-3">Event</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentScans.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 px-3 font-mono text-xs">{t.ticketCode}</td>
                      <td className="py-2.5 px-3 font-semibold">{t.holderName}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-500">{t.order.event.eventName}</td>
                    </tr>
                  ))}
                  {recentScans.length === 0 && (
                    <tr><td colSpan={3} className="py-8 text-center text-slate-400">No check-ins recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </ConsoleShell>
    );
  }

  // REFEREE DASHBOARD
  if (user.role === 'REFEREE') {
    const races = await prisma.race.findMany({
      include: { event: true, _count: { select: { registrations: true } } },
      orderBy: { startTime: 'asc' },
    });
    return (
      <ConsoleShell user={shellUser} title="Referee Officiating Panel" subtitle="Manual timing & FinishLynx / Chip-Timing CSV import">
        <div className="th-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl uppercase">Scheduled Races</h2>
            <Link href="/console/results" className="th-btn-primary text-xs">Open Timing &amp; CSV Import</Link>
          </div>
          <div className="space-y-3">
            {races.map((r) => (
              <div key={r.id} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#0E1A2B]">{r.raceName} ({r.distance})</div>
                  <div className="text-xs text-slate-500">{r.event.eventName} &bull; {r.startTime} &bull; {r._count.registrations} entries</div>
                </div>
                <Link href="/console/results" className="th-btn-outline text-xs py-1.5 px-3">Record Marks</Link>
              </div>
            ))}
            {races.length === 0 && <p className="text-sm text-slate-400">No races scheduled yet.</p>}
          </div>
        </div>
      </ConsoleShell>
    );
  }

  // ATHLETE / FAN DASHBOARD
  const [myTickets, myRegs, publishedEvents] = await Promise.all([
    prisma.ticket.findMany({
      where: { order: { userId: user.id } },
      include: { order: { include: { event: true } } },
      orderBy: { id: 'desc' },
    }),
    user.athleteProfile
      ? prisma.registration.findMany({
          where: { athleteId: user.athleteProfile.id },
          include: { race: { include: { event: true } }, result: true },
        })
      : Promise.resolve([]),
    prisma.event.findMany({
      where: { status: 'PUBLISHED' },
      include: {
        venue: true,
        _count: { select: { races: true } },
      },
      orderBy: { startDateTime: 'asc' },
      take: 6,
    }),
  ]);

  return (
    <ConsoleShell user={shellUser} title={user.role === 'ATHLETE' ? 'Athlete Performance Hub' : 'Fan Ticket Wallet'} subtitle="Your QR passes, race entries, and official marks">
      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <div className="th-card p-5">
          <div className="text-xs font-bold uppercase text-slate-500">My QR Tickets</div>
          <div className="font-heading font-extrabold text-4xl text-[#0E1A2B] mt-1">{myTickets.length}</div>
          <Link href="/console/tickets" className="text-xs font-semibold text-[#F2542D]">Open QR Wallet</Link>
        </div>
        {user.role === 'ATHLETE' && (
          <div className="th-card p-5">
            <div className="text-xs font-bold uppercase text-slate-500">Race Entries</div>
            <div className="font-heading font-extrabold text-4xl text-[#1D6FE8] mt-1">{myRegs.length}</div>
            <Link href="/console/races/register" className="text-xs font-semibold text-[#1D6FE8]">Register for Races</Link>
          </div>
        )}
        <div className="th-card p-5">
          <div className="text-xs font-bold uppercase text-slate-500">Published Events</div>
          <div className="font-heading font-extrabold text-4xl text-[#0E1A2B] mt-1">{publishedEvents.length}</div>
          <Link
            href={user.role === 'ATHLETE' ? '/console/races/register' : '/'}
            className="text-xs font-semibold text-[#F2542D]"
          >
            {user.role === 'ATHLETE' ? 'Browse & Register' : 'Explore Events'}
          </Link>
        </div>
      </div>

      {/* Upcoming Published Events */}
      <div className="th-card p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-2xl uppercase">Upcoming Events</h3>
            <p className="text-xs text-slate-500">
              {user.role === 'ATHLETE'
                ? 'Select any published competition below to view races and register.'
                : 'Published Uganda athletics competitions open for spectator tickets.'}
            </p>
          </div>
          <Link
            href={user.role === 'ATHLETE' ? '/console/races/register' : '/'}
            className="th-btn-primary py-2 px-3.5 text-xs"
          >
            {user.role === 'ATHLETE' ? 'View All Events & Races' : 'Explore Calendar'}
          </Link>
        </div>
        {publishedEvents.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {publishedEvents.map((ev) => (
              <div key={ev.id} className="rounded-xl border border-slate-200 overflow-hidden flex flex-col bg-white">
                <div className="relative h-28 bg-[#0E1A2B]">
                  <img src={ev.bannerImage} alt={ev.eventName} className="w-full h-full object-cover opacity-70" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0E1A2B]/90 via-[#0E1A2B]/30 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="th-badge th-badge-orange">{ev._count.races} Races</span>
                    <span className="text-[11px] font-semibold text-white">
                      {new Date(ev.startDateTime).toLocaleDateString('en-UG', { dateStyle: 'medium' })}
                    </span>
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="font-heading font-bold text-lg uppercase text-[#0E1A2B] leading-tight">
                      {ev.eventName}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">{ev.venue.name}</p>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    {user.role === 'ATHLETE' ? (
                      <Link
                        href={`/console/races/register?event=${ev.id}`}
                        className="th-btn-primary py-1.5 px-3 text-xs flex-1 text-center"
                      >
                        Register for Races
                      </Link>
                    ) : (
                      <Link
                        href={`/events/${ev.id}`}
                        className="th-btn-primary py-1.5 px-3 text-xs flex-1 text-center"
                      >
                        View Event
                      </Link>
                    )}
                    <Link href={`/events/${ev.id}`} className="th-btn-outline py-1.5 px-3 text-xs">
                      Details
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400 py-4 text-center">No published events are open yet.</p>
        )}
      </div>

      {myRegs.length > 0 && (
        <div className="th-card p-6">
          <h3 className="text-2xl uppercase mb-4">My Race Entries &amp; Results</h3>
          <div className="space-y-2">
            {myRegs.map((reg) => (
              <div key={reg.id} className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-mono text-xs font-bold text-[#F2542D] mr-2">BIB #{reg.bibNumber}</span>
                  <span className="font-semibold text-sm">{reg.race.raceName}</span>
                  <div className="text-xs text-slate-500">{reg.race.event.eventName}</div>
                </div>
                <div className="text-right">
                  {reg.result ? (
                    <span className="th-badge th-badge-navy">#{reg.result.position} — {reg.result.performance}</span>
                  ) : (
                    <span className="th-badge th-badge-success">{reg.status}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </ConsoleShell>
  );
}
