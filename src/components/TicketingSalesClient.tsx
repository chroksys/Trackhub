'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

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
    price: number;
    eventName: string;
    signedPayload: string;
    qrDataUrl: string;
  };
  tickets: {
    id: string;
    ticketCode: string;
    holderName: string;
    ticketType: string;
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
            <div className="th-card overflow-hidden flex flex-col border-2 border-dashed border-[#F2542D]/50">
              <div className="bg-gradient-to-r from-[#0E1A2B] to-[#1E3350] text-white p-4 flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-amber-300">{demoTicket.ticketCode} &bull; SAMPLE</div>
                  <h4 className="text-lg uppercase text-white leading-tight mt-0.5">{demoTicket.eventName}</h4>
                </div>
                <span className="th-badge th-badge-orange">DEMO PREVIEW</span>
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <div className="bg-amber-50/60 border border-dashed border-amber-300 rounded-xl p-3 text-center mb-3">
                  <img src={demoTicket.qrDataUrl} alt="Demo QR Pass" className="w-36 h-36 mx-auto" />
                  <div className="text-[10px] font-mono text-slate-500 mt-1 break-all">{demoTicket.signedPayload}</div>
                </div>
                <div className="text-xs space-y-1 mb-3">
                  <div className="flex justify-between"><span className="text-slate-500">Holder</span><span className="font-semibold">{demoTicket.holderName}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Category</span><span>{demoTicket.ticketType}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Price</span><span className="font-bold">UGX {Math.round(demoTicket.price).toLocaleString()}</span></div>
                </div>
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 mb-3 leading-relaxed">
                  Sample preview of an official TrackHub QR pass. Not valid for stadium gate entry — purchase a ticket on any published event to issue a verified pass.
                </p>
                <Link href="/" className="th-btn-primary w-full py-2 text-xs text-center mt-auto">
                  Browse Published Events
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
