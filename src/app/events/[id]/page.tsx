import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { generateQrDataUrl } from '@/lib/qr';
import { PublicNav } from '@/components/PublicNav';
import { StippleFooter } from '@/components/StippleFooter';
import { TicketCheckoutPanel } from '@/components/TicketCheckoutPanel';

export const dynamic = 'force-dynamic';

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [user, event] = await Promise.all([
    getSessionUser(),
    prisma.event.findUnique({
      where: { id },
      include: {
        venue: true,
        organization: true,
        createdBy: { select: { fullName: true } },
        races: { include: { _count: { select: { registrations: true } } }, orderBy: { startTime: 'asc' } },
        orders: { include: { tickets: { where: { status: { in: ['VALID', 'USED'] } }, select: { id: true } } } },
      },
    }),
  ]);

  if (!event) notFound();

  // H3: Prevent public access to DRAFT or CANCELLED events (only Admin or owning Organizer may preview)
  const isStaffViewer =
    user &&
    (user.role === 'ADMIN' ||
      (user.role === 'ORGANIZER' && (!user.organizationId || event.organizationId === user.organizationId)));
  if ((event.status === 'DRAFT' || event.status === 'CANCELLED') && !isStaffViewer) {
    notFound();
  }
  const isAthleteEligible = Boolean(user && ['ATHLETE', 'ADMIN', 'ORGANIZER'].includes(user.role));
  const myRaceIds = new Set(
    user?.athleteProfile
      ? (
          await prisma.registration.findMany({
            where: { athleteId: user.athleteProfile.id, race: { eventId: event.id } },
            select: { raceId: true },
          })
        ).map((r) => r.raceId)
      : []
  );

  const sold = event.orders.reduce((s, o) => s + o.tickets.length, 0);
  const remaining = Math.max(0, event.ticketLimit - sold);
  const shareText = encodeURIComponent(`${event.eventName} — Book official QR tickets on TrackHub Uganda`);
  const sampleQrDataUrl = await generateQrDataUrl(`TH-DEMO0001.${event.id.slice(0, 8).toUpperCase()}.PREVIEW-ONLY`);

  const vestItems = await prisma.inventoryItem.findMany({
    where: {
      category: 'VEST',
      OR: [{ eventId: event.id }, { eventId: null }],
    },
    select: { size: true, quantityAvailable: true },
  });
  const vestStockBySize: Record<string, number> = {};
  for (const vi of vestItems) {
    vestStockBySize[vi.size] = (vestStockBySize[vi.size] || 0) + vi.quantityAvailable;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNav user={user ? { fullName: user.fullName, role: user.role } : null} />

      <section className="relative bg-[#0E1A2B] text-white py-14 overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center opacity-25" style={{ backgroundImage: `url('${event.bannerImage}')` }} />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E1A2B]/95 to-[#0E1A2B]/65" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap gap-2 mb-3">
            <span className="th-badge th-badge-orange">{event.status}</span>
            <span className="th-badge th-badge-blue">
              {new Date(event.startDateTime).toLocaleString('en-UG', { dateStyle: 'full', timeStyle: 'short' })}
            </span>
          </div>
          <h1 className="font-heading font-extrabold text-4xl sm:text-5xl uppercase text-white mb-2">{event.eventName}</h1>
          <p className="text-slate-300 text-sm sm:text-base mb-5">
            {event.venue.name} &mdash; {event.venue.location} (Capacity: {event.venue.capacity.toLocaleString()})
          </p>
          <div className="flex flex-wrap gap-2">
            <a href={`https://wa.me/?text=${shareText}`} target="_blank" rel="noopener noreferrer" className="bg-white text-[#0E1A2B] text-xs font-bold px-3.5 py-2 rounded-lg">
              Share on WhatsApp
            </a>
            <a href={`https://www.facebook.com/sharer/sharer.php?u=https://trackhub.ug/events/${event.id}`} target="_blank" rel="noopener noreferrer" className="border border-white/30 text-white text-xs font-semibold px-3.5 py-2 rounded-lg">
              Share on Facebook
            </a>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          <div className="th-card p-6">
            <h2 className="text-2xl uppercase mb-2">About This Competition</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{event.description}</p>
          </div>

          <div className="th-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-2xl uppercase">Race Schedule &amp; Entries</h2>
              <div className="flex items-center gap-2">
                <span className="th-badge th-badge-navy">{event.races.length} Races</span>
                {event.status === 'PUBLISHED' && (
                  <Link
                    href={isAthleteEligible ? `/console/races/register?event=${event.id}` : '/register'}
                    className="th-btn-primary py-1.5 px-3 text-xs"
                  >
                    {isAthleteEligible ? 'Register as Athlete' : 'Athlete Sign Up'}
                  </Link>
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Race</th>
                    <th className="py-2.5 px-3">Discipline</th>
                    <th className="py-2.5 px-3">Fee (UGX)</th>
                    <th className="py-2.5 px-3">Spots</th>
                    <th className="py-2.5 px-3 text-right">Entry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {event.races.map((r) => {
                    const spotsLeft = Math.max(0, r.maxEntries - r._count.registrations);
                    const alreadyRegistered = myRaceIds.has(r.id);
                    return (
                      <tr key={r.id}>
                        <td className="py-3 px-3 font-semibold">{r.startTime}</td>
                        <td className="py-3 px-3 font-semibold text-[#0E1A2B]">
                          {r.raceName} <span className="text-xs text-slate-400">({r.distance} &bull; {r.category})</span>
                        </td>
                        <td className="py-3 px-3"><span className="th-badge th-badge-blue">{r.discipline}</span></td>
                        <td className="py-3 px-3 font-semibold">{Math.round(r.entryFee).toLocaleString()}</td>
                        <td className="py-3 px-3">{spotsLeft} / {r.maxEntries}</td>
                        <td className="py-3 px-3 text-right">
                          {event.status !== 'PUBLISHED' ? (
                            <span className="text-xs text-slate-400">Closed</span>
                          ) : alreadyRegistered ? (
                            <span className="th-badge th-badge-success">Registered</span>
                          ) : spotsLeft <= 0 ? (
                            <span className="th-badge th-badge-danger">Full</span>
                          ) : (
                            <Link
                              href={isAthleteEligible ? `/console/races/register?event=${event.id}` : '/register'}
                              className="text-xs font-bold text-[#F2542D] hover:underline"
                            >
                              Register &rarr;
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {event.races.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400">No races scheduled yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4">
          <TicketCheckoutPanel
            event={{
              id: event.id,
              eventName: event.eventName,
              startDateTime: event.startDateTime.toISOString(),
              bannerImage: event.bannerImage,
              venueName: event.venue.name,
              venueLocation: event.venue.location,
              hostName: event.organization?.name || event.createdBy.fullName,
              hostContact: event.organization?.contactEmail || 'events@trackhub.ug',
              regularPrice: event.regularPrice,
              vipPrice: event.vipPrice,
              groupPrice: event.groupPrice,
              remaining,
              status: event.status,
            }}
            user={user ? { fullName: user.fullName, role: user.role } : null}
            sampleQrDataUrl={sampleQrDataUrl}
            vestStockBySize={vestStockBySize}
          />
        </div>
      </main>

      <StippleFooter />
    </div>
  );
}
