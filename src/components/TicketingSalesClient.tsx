'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Building2, CalendarDays, MapPin, ShieldCheck, Ticket as TicketIcon } from 'lucide-react';

export function TicketingSalesClient({
  isAdmin,
  demoTicket,
  tickets,
  orders,
  payments,
  webhooks,
}: {
  isAdmin: boolean;
  demoTicket: {
    ticketCode: string;
    holderName: string;
    ticketType: string;
    vestSize?: string;
    vestCollected?: boolean;
    price: number;
    eventName: string;
    eventDate: string;
    bannerImage: string;
    venueName: string;
    venueLocation: string;
    hostName: string;
    hostContact: string;
    signedPayload: string;
    qrDataUrl: string;
  };
  tickets: {
    id: string;
    ticketCode: string;
    holderName: string;
    ticketType: string;
    vestSize?: string;
    vestCollected?: boolean;
    price: number;
    status: string;
    eventName: string;
    signedPayload: string;
    qrDataUrl: string;
  }[];
  orders: {
    id: string;
    orderCode: string;
    buyerName: string;
    eventName: string;
    promoCode: string;
    subtotal: number;
    discount: number;
    totalAmount: number;
    status: string;
    createdAt: string;
  }[];
  payments: {
    id: string;
    providerReference: string;
    source: string;
    method: string;
    provider: string;
    amount: number;
    status: string;
    paidAt: string;
  }[];
  webhooks: {
    id: string;
    provider: string;
    eventType: string;
    reference: string;
    processed: boolean;
    receivedAt: string;
  }[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'tickets' | 'orders' | 'payments' | 'webhooks'>('tickets');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showDemo, setShowDemo] = useState(tickets.length === 0);

  async function issueRefund(paymentId: string) {
    if (!confirm('Issue refund? Linked order and QR tickets will be marked REFUNDED.')) return;
    setBusyId(paymentId);
    await fetch('/api/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId, action: 'refund' }),
    });
    setBusyId(null);
    router.refresh();
  }

  async function simulateWebhookConfirm(reference: string, provider: string) {
    setBusyId(reference);
    await fetch('/api/webhooks/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-trackhub-provider': provider },
      body: JSON.stringify({ providerReference: reference, status: 'SUCCESSFUL', event: 'charge.completed' }),
    });
    setBusyId(null);
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex bg-[#E8EDF4] p-1 rounded-xl gap-1 overflow-x-auto max-w-full">
          <button onClick={() => setTab('tickets')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${tab === 'tickets' ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600'}`}>
            QR Tickets ({tickets.length})
          </button>
          <button onClick={() => setTab('orders')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${tab === 'orders' ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600'}`}>
            Orders ({orders.length})
          </button>
          {isAdmin && (
            <>
              <button onClick={() => setTab('payments')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${tab === 'payments' ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600'}`}>
                Payments &amp; Refunds ({payments.length})
              </button>
              <button onClick={() => setTab('webhooks')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${tab === 'webhooks' ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600'}`}>
                Webhook Log ({webhooks.length})
              </button>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              setTab('tickets');
              setShowDemo((prev) => !prev);
            }}
            className="th-btn-outline py-2 px-3.5 text-xs whitespace-nowrap"
          >
            {showDemo ? 'Hide Demo Ticket' : 'View Demo Ticket'}
          </button>
          <Link href="/" className="th-btn-outline py-2 px-4 text-xs whitespace-nowrap">Browse Events</Link>
        </div>
      </div>

      {tab === 'tickets' && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {showDemo && (
            <div className="rounded-2xl overflow-hidden flex flex-col bg-white shadow-lg border border-slate-200 ring-2 ring-[#F2542D]/30">
              {/* Top Stadium Banner Header */}
              <div className="relative bg-[#0E1A2B] text-white p-5 overflow-hidden">
                <div
                  className="absolute inset-0 bg-cover bg-center opacity-25"
                  style={{ backgroundImage: `url('${demoTicket.bannerImage}')` }}
                />
                <div className="absolute inset-0 bg-gradient-to-br from-[#0E1A2B]/95 via-[#0E1A2B]/80 to-[#F2542D]/30" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-200">
                      <TicketIcon className="w-3.5 h-3.5 text-[#F2542D]" />
                      TrackHub Official E-Pass
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#F2542D] text-white">
                      Demo Preview
                    </span>
                  </div>
                  <h4 className="font-heading font-extrabold text-xl uppercase text-white leading-tight">
                    {demoTicket.eventName}
                  </h4>
                  <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-200 bg-white/10 backdrop-blur px-2.5 py-1 rounded-lg">
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Hosted by {demoTicket.hostName}</span>
                  </div>
                </div>
              </div>

              {/* Competition & Venue Details */}
              <div className="px-5 pt-4 pb-3 space-y-2.5 text-xs bg-white">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                      <CalendarDays className="w-3 h-3 text-[#F2542D]" />
                      Date &amp; Time
                    </div>
                    <div className="font-semibold text-[#0E1A2B] leading-snug">
                      {new Date(demoTicket.eventDate).toLocaleString('en-UG', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-0.5">
                      <MapPin className="w-3 h-3 text-[#1D6FE8]" />
                      Venue
                    </div>
                    <div className="font-semibold text-[#0E1A2B] leading-snug truncate" title={demoTicket.venueName}>
                      {demoTicket.venueName}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{demoTicket.venueLocation}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] px-1 pt-0.5 text-slate-600">
                  <span>Host Contact: <strong className="text-[#0E1A2B]">{demoTicket.hostContact}</strong></span>
                  <span className="font-mono font-bold text-[#F2542D]">{demoTicket.ticketCode}</span>
                </div>
              </div>

              {/* Perforated Ticket Tear Line */}
              <div className="relative flex items-center py-1 bg-white">
                <div className="w-4 h-7 bg-[#F3F5F8] rounded-r-full border-r border-y border-slate-200 -ml-px" />
                <div className="flex-1 border-t-2 border-dashed border-slate-200 mx-2" />
                <div className="w-4 h-7 bg-[#F3F5F8] rounded-l-full border-l border-y border-slate-200 -mr-px" />
              </div>

              {/* QR Stub & Holder Info */}
              <div className="px-5 pt-2 pb-5 flex-1 flex flex-col bg-white">
                <div className="flex items-center gap-4 bg-slate-50 border border-slate-200 rounded-xl p-3 mb-3">
                  <div className="bg-white p-1.5 rounded-lg border border-slate-200 shrink-0">
                    <img src={demoTicket.qrDataUrl} alt="Demo QR Pass" className="w-24 h-24" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Pass Holder</div>
                      <div className="font-bold text-[#0E1A2B] truncate">{demoTicket.holderName}</div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Tier</div>
                        <span className="th-badge th-badge-navy mt-0.5">{demoTicket.ticketType} STAND</span>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Value</div>
                        <div className="font-heading font-extrabold text-sm text-[#F2542D]">
                          UGX {Math.round(demoTicket.price).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-semibold pt-0.5">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>HMAC-SHA256 Offline Gate Ready</span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3 leading-relaxed">
                  <strong>Sample Preview:</strong> Not valid for stadium entry. Book a ticket on any published competition to issue your official signed QR pass.
                </p>

                <Link href="/" className="th-btn-primary w-full py-2.5 text-xs text-center mt-auto">
                  Explore Events &amp; Book Official Pass
                </Link>
              </div>
            </div>
          )}
          {tickets.map((t) => (
            <div key={t.id} className="th-card overflow-hidden flex flex-col">
              <div className="bg-[#0E1A2B] text-white p-4 flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-slate-400">{t.ticketCode}</div>
                  <h4 className="text-lg uppercase text-white leading-tight mt-0.5">{t.eventName}</h4>
                </div>
                <span className={`th-badge ${t.status === 'VALID' ? 'th-badge-success' : t.status === 'USED' ? 'th-badge-blue' : 'th-badge-warning'}`}>
                  {t.status}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-3 text-center mb-3">
                  <img src={t.qrDataUrl} alt={t.ticketCode} className="w-36 h-36 mx-auto" />
                  <div className="text-[10px] font-mono text-slate-500 mt-1 break-all">{t.signedPayload}</div>
                </div>
                <div className="text-xs space-y-1 mb-4">
                  <div className="flex justify-between"><span className="text-slate-500">Holder</span><span className="font-semibold">{t.holderName}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Category</span><span>{t.ticketType}</span></div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Running Vest</span>
                    <span className="font-semibold">
                      Size {t.vestSize || 'M'} &bull;{' '}
                      <span className={t.vestCollected ? 'text-emerald-700' : 'text-amber-600'}>
                        {t.vestCollected ? 'Collected' : 'Pickup at Gate'}
                      </span>
                    </span>
                  </div>
                  <div className="flex justify-between"><span className="text-slate-500">Price</span><span className="font-bold">UGX {Math.round(t.price).toLocaleString()}</span></div>
                </div>
                <a href={`/api/tickets/${t.id}/pdf`} className="th-btn-navy w-full py-2 text-xs mt-auto">Download Official PDF Pass</a>
              </div>
            </div>
          ))}
          {tickets.length === 0 && !showDemo && (
            <div className="col-span-full th-card p-10 text-center text-slate-400">No QR tickets issued yet.</div>
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="th-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Buyer</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Promo</th>
                  <th className="py-3 px-4">Total (UGX)</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 px-4 font-mono text-xs font-bold">{o.orderCode}</td>
                    <td className="py-3 px-4">{o.buyerName}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{o.eventName}</td>
                    <td className="py-3 px-4 text-xs">{o.promoCode || '—'}</td>
                    <td className="py-3 px-4 font-bold">{Math.round(o.totalAmount).toLocaleString()}</td>
                    <td className="py-3 px-4"><span className={`th-badge ${o.status === 'COMPLETED' ? 'th-badge-success' : 'th-badge-warning'}`}>{o.status}</span></td>
                  </tr>
                ))}
                {orders.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-slate-400">No orders yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'payments' && isAdmin && (
        <div className="th-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Amount (UGX)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-mono text-xs">{p.providerReference}</td>
                    <td className="py-3 px-4 text-xs font-semibold">{p.source}</td>
                    <td className="py-3 px-4 text-xs flex items-center gap-2">
                      <img
                        src={p.method === 'MTN_MOMO' ? '/images/mtn-14-1024x690.webp' : p.method === 'AIRTEL_MONEY' ? '/images/67356e4160cbfbe604d71050bbf3526e.webp' : '/images/partner-stanbic.webp'}
                        alt={p.method}
                        className="h-5 w-8 object-cover rounded border border-slate-200"
                      />
                      {p.method}
                    </td>
                    <td className="py-3 px-4 font-bold">{Math.round(p.amount).toLocaleString()}</td>
                    <td className="py-3 px-4"><span className={`th-badge ${p.status === 'COMPLETED' ? 'th-badge-success' : p.status === 'PENDING' ? 'th-badge-blue' : 'th-badge-danger'}`}>{p.status}</span></td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {p.status === 'PENDING' && (
                        <button disabled={busyId === p.providerReference} onClick={() => simulateWebhookConfirm(p.providerReference, p.provider)} className="th-btn-primary py-1 px-2.5 text-xs">
                          Settle Webhook
                        </button>
                      )}
                      {p.status === 'COMPLETED' && (
                        <button disabled={busyId === p.id} onClick={() => issueRefund(p.id)} className="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50">
                          Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-slate-400">No payment records yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'webhooks' && isAdmin && (
        <div className="th-card p-5">
          <div className="mb-4 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
            Async Webhook Endpoint: <code className="font-mono font-bold text-[#0E1A2B]">POST /api/webhooks/payments</code> &mdash; verifies Flutterwave <code>verif-hash</code> / Pesapal IPN and idempotently settles Mobile Money orders.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-y border-slate-200">
                <tr><th className="py-2.5 px-3">Provider</th><th className="py-2.5 px-3">Event</th><th className="py-2.5 px-3">Reference</th><th className="py-2.5 px-3">Processed</th><th className="py-2.5 px-3">Received</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {webhooks.map((w) => (
                  <tr key={w.id}>
                    <td className="py-2.5 px-3 font-semibold text-xs">{w.provider}</td>
                    <td className="py-2.5 px-3 text-xs">{w.eventType}</td>
                    <td className="py-2.5 px-3 font-mono text-xs">{w.reference}</td>
                    <td className="py-2.5 px-3"><span className={`th-badge ${w.processed ? 'th-badge-success' : 'th-badge-warning'}`}>{w.processed ? 'Processed' : 'Queued'}</span></td>
                    <td className="py-2.5 px-3 text-xs text-slate-500">{w.receivedAt}</td>
                  </tr>
                ))}
                {webhooks.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-slate-400">No webhook events logged yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
