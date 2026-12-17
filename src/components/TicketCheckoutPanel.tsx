'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, CalendarDays, MapPin, ShieldCheck, Ticket as TicketIcon } from 'lucide-react';

interface IssuedTicket {
  id: string;
  ticketCode: string;
  holderName: string;
  ticketType: string;
  signedPayload: string;
  qrDataUrl: string;
  pdfUrl: string;
}

interface CheckoutProps {
  event: {
    id: string;
    eventName: string;
    startDateTime: string;
    bannerImage: string;
    venueName: string;
    venueLocation: string;
    hostName: string;
    hostContact: string;
    regularPrice: number;
    vipPrice: number;
    groupPrice: number;
    remaining: number;
    status: string;
  };
  user: { fullName: string; role?: string } | null;
  sampleQrDataUrl?: string;
  vestStockBySize?: Record<string, number>;
}

const VEST_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;

const IS_SANDBOX = process.env.NEXT_PUBLIC_PAYMENTS_SANDBOX === 'true';

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function TicketCheckoutPanel({ event, user, sampleQrDataUrl, vestStockBySize = {} }: CheckoutProps) {
  const router = useRouter();
  const [showDemoPreview, setShowDemoPreview] = useState(false);
  const [ticketType, setTicketType] = useState<'REGULAR' | 'VIP' | 'GROUP'>('REGULAR');
  const [vestSize, setVestSize] = useState<(typeof VEST_SIZES)[number]>('M');
  const [quantity, setQuantity] = useState(1);
  const [holderName, setHolderName] = useState(user?.fullName || '');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [discount, setDiscount] = useState(0);
  const [promoMsg, setPromoMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'MTN_MOMO' | 'AIRTEL_MONEY' | 'BANK_CARD'>('MTN_MOMO');
  const [paymentProvider, setPaymentProvider] = useState<'FLUTTERWAVE' | 'PESAPAL'>('FLUTTERWAVE');
  const [simulateStatus, setSimulateStatus] = useState<'COMPLETED' | 'PENDING' | 'FAILED'>('COMPLETED');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingRef, setPendingRef] = useState('');
  const [issuedTickets, setIssuedTickets] = useState<IssuedTicket[]>([]);

  const unitPrice = ticketType === 'VIP' ? event.vipPrice : ticketType === 'GROUP' ? event.groupPrice : event.regularPrice;
  const subtotal = unitPrice * quantity;
  const total = Math.max(0, subtotal - Math.min(subtotal, discount));

  async function applyPromo() {
    setPromoMsg(null);
    if (!promoCode.trim()) {
      setDiscount(0);
      return;
    }
    const res = await fetch('/api/marketing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'validate_promo', code: promoCode, subtotal }),
    });
    const data = await res.json();
    if (res.ok && data.valid) {
      setDiscount(data.discount);
      setPromoMsg({ ok: true, text: data.message });
      setIdempotencyKey(generateIdempotencyKey());
    } else {
      setDiscount(0);
      setPromoMsg({ ok: false, text: data.message || 'Invalid promo code.' });
    }
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');
    setPendingRef('');
    try {
      const res = await fetch('/api/tickets/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: event.id,
          ticketType,
          vestSize,
          quantity,
          holderName,
          guestEmail,
          guestPhone,
          promoCode,
          paymentMethod,
          paymentProvider,
          ...(IS_SANDBOX ? { simulateStatus } : {}),
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Checkout failed.');
      } else if (data.payment?.status === 'PENDING') {
        setPendingRef(data.payment.providerReference || data.order?.orderCode || '');
        setIdempotencyKey(generateIdempotencyKey());
      } else if (user) {
        setIdempotencyKey(generateIdempotencyKey());
        router.push('/console/tickets');
        router.refresh();
      } else if (data.tickets && data.tickets.length > 0) {
        setIssuedTickets(data.tickets);
        setIdempotencyKey(generateIdempotencyKey());
      } else {
        setError('Payment did not complete. No tickets were issued.');
      }
    } catch {
      setError('Network error during checkout.');
    } finally {
      setLoading(false);
    }
  }

  if (event.status !== 'PUBLISHED' || event.remaining <= 0) {
    return (
      <div className="th-card p-6 text-center">
        <span className="th-badge th-badge-neutral mb-2">Sales Closed</span>
        <p className="text-sm text-slate-500">Ticket sales are currently closed for this event.</p>
      </div>
    );
  }

  if (pendingRef) {
    return (
      <div className="th-card p-6 space-y-4">
        <span className="th-badge th-badge-warning">Awaiting Mobile Money / Gateway Confirmation</span>
        <h3 className="text-2xl uppercase">Payment Pending</h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          Your order has been created with reference <span className="font-mono font-bold text-[#0E1A2B]">{pendingRef}</span>.
          Complete the Mobile Money / Card prompt on your phone — your signed QR pass will be issued automatically once the gateway confirms settlement.
        </p>
        <button type="button" onClick={() => setPendingRef('')} className="th-btn-outline w-full py-2 text-xs">
          Start Another Order
        </button>
      </div>
    );
  }

  // Instant Guest Ticket Receipt (Eventbrite style — no password required!)
  if (issuedTickets.length > 0) {
    return (
      <div className="th-card p-6 space-y-4">
        <span className="th-badge th-badge-success">Order Confirmed</span>
        <h3 className="text-2xl uppercase">Your Official QR Passes</h3>
        <p className="text-xs text-slate-500">Download your PDF passes now and present the QR code at the stadium gate.</p>
        <div className="space-y-4">
          {issuedTickets.map((t) => (
            <div key={t.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center space-y-2">
              <div className="text-xs font-mono font-bold text-[#0E1A2B]">{t.ticketCode} &mdash; {t.holderName}</div>
              <img src={t.qrDataUrl} alt={t.ticketCode} className="w-36 h-36 mx-auto rounded-lg bg-white p-1 border border-slate-200" />
              <div className="text-[10px] font-mono text-slate-500 break-all">{t.signedPayload}</div>
              <a href={t.pdfUrl} className="th-btn-navy w-full py-2 text-xs">Download Official PDF Pass</a>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setIssuedTickets([])} className="th-btn-outline w-full py-2 text-xs">
          Buy More Tickets
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleCheckout} className="th-card p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-2xl uppercase">Instant QR Checkout</h3>
        {!user && <span className="th-badge th-badge-blue">Guest Ready</span>}
      </div>

      {user?.role === 'ATHLETE' && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs leading-relaxed">
          <span className="font-bold">Event Package + Running Vest:</span> Every ticket includes an official TrackHub Running Vest (collected at the gate after QR scan). To also enroll in a race heat, use <span className="font-bold">Register as Athlete</span> in the Race Schedule.
        </div>
      )}

      {sampleQrDataUrl && (
        <div>
          <button
            type="button"
            onClick={() => setShowDemoPreview((prev) => !prev)}
            className="text-xs font-semibold text-[#1D6FE8] hover:underline"
          >
            {showDemoPreview ? 'Hide Sample QR Ticket' : 'Preview Sample QR Ticket →'}
          </button>
          {showDemoPreview && (
            <div className="mt-2.5 rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-md ring-2 ring-[#F2542D]/25">
              {/* Compact Stadium Header */}
              <div className="relative bg-[#0E1A2B] text-white p-4 overflow-hidden">
                <div
                  className="absolute inset-0 bg-cover bg-center opacity-25"
                  style={{ backgroundImage: `url('${event.bannerImage}')` }}
                />
                <div className="absolute inset-0 bg-gradient-to-br from-[#0E1A2B]/95 via-[#0E1A2B]/80 to-[#F2542D]/30" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-slate-200">
                      <TicketIcon className="w-3 h-3 text-[#F2542D]" />
                      TrackHub E-Pass
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-[#F2542D] text-white">
                      Sample Preview
                    </span>
                  </div>
                  <div className="font-heading font-extrabold text-base uppercase leading-tight text-white">
                    {event.eventName}
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-amber-200 bg-white/10 px-2 py-0.5 rounded-md">
                    <Building2 className="w-3 h-3 shrink-0" />
                    <span>Hosted by {event.hostName}</span>
                  </div>
                </div>
              </div>

              {/* Competition Details */}
              <div className="px-3.5 pt-3 pb-2 space-y-1.5 text-[11px]">
                <div className="flex items-center gap-1.5 text-slate-700">
                  <CalendarDays className="w-3.5 h-3.5 text-[#F2542D] shrink-0" />
                  <span className="font-semibold">
                    {new Date(event.startDateTime).toLocaleString('en-UG', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700">
                  <MapPin className="w-3.5 h-3.5 text-[#1D6FE8] shrink-0" />
                  <span className="truncate">{event.venueName} &bull; {event.venueLocation}</span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
                  <span>Host: {event.hostContact}</span>
                  <span className="font-mono font-bold text-[#F2542D]">TKT-DEMO01</span>
                </div>
              </div>

              {/* Perforated Divider */}
              <div className="relative flex items-center py-0.5">
                <div className="w-3 h-5 bg-slate-100 rounded-r-full border-r border-y border-slate-200 -ml-px" />
                <div className="flex-1 border-t-2 border-dashed border-slate-200 mx-1.5" />
                <div className="w-3 h-5 bg-slate-100 rounded-l-full border-l border-y border-slate-200 -mr-px" />
              </div>

              {/* QR Stub */}
              <div className="px-3.5 pt-1.5 pb-3.5 space-y-2">
                <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  <img src={sampleQrDataUrl} alt="Sample QR Ticket" className="w-20 h-20 rounded-lg bg-white p-1 border border-slate-200 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-1 text-[11px]">
                    <div className="font-bold text-[#0E1A2B] truncate">{holderName || user?.fullName || 'Sample Spectator'}</div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="th-badge th-badge-navy">{ticketType}</span>
                      <span className="th-badge th-badge-blue">VEST: {vestSize}</span>
                      <span className="font-heading font-extrabold text-xs text-[#F2542D]">
                        UGX {Math.round(unitPrice).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-semibold">
                      <ShieldCheck className="w-3 h-3 shrink-0" />
                      <span>HMAC-SHA256 Signed Pass</span>
                    </div>
                  </div>
                </div>
                <div className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-center">
                  Preview only (not valid for gate entry). Complete checkout below to issue your official pass.
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-xs font-medium">{error}</div>}

      <div className="grid grid-cols-3 gap-2">
        {(['REGULAR', 'VIP', 'GROUP'] as const).map((tier) => {
          const price = tier === 'VIP' ? event.vipPrice : tier === 'GROUP' ? event.groupPrice : event.regularPrice;
          return (
            <button
              type="button"
              key={tier}
              onClick={() => {
                setTicketType(tier);
                setDiscount(0);
                setIdempotencyKey(generateIdempotencyKey());
              }}
              className={`p-2.5 rounded-xl border-2 text-left transition-colors ${
                ticketType === tier ? 'border-[#F2542D] bg-[#FFF1ED]' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="text-[11px] font-bold uppercase text-slate-600">{tier}</div>
              <div className="text-xs font-extrabold text-[#0E1A2B]">UGX {Math.round(price).toLocaleString()}</div>
            </button>
          );
        })}
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="th-label mb-0">Running Vest Size (Included in Package)</label>
          <span className="text-[10px] font-semibold text-emerald-700">Free with ticket</span>
        </div>
        <div className="grid grid-cols-6 gap-1.5">
          {VEST_SIZES.map((sz) => {
            const hasStockData = Object.keys(vestStockBySize).length > 0;
            const stock = vestStockBySize[sz];
            const outOfStock = hasStockData && stock !== undefined && stock <= 0;
            return (
              <button
                type="button"
                key={sz}
                disabled={outOfStock}
                onClick={() => setVestSize(sz)}
                className={`py-2 rounded-lg border text-center transition-colors ${
                  vestSize === sz
                    ? 'border-[#F2542D] bg-[#FFF1ED] text-[#0E1A2B] font-extrabold'
                    : outOfStock
                      ? 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed line-through'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 font-semibold'
                }`}
              >
                <div className="text-xs">{sz}</div>
                {hasStockData && stock !== undefined && (
                  <div className="text-[9px] text-slate-400">{stock > 0 ? `${stock} left` : 'Out'}</div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="th-label">Quantity</label>
          <input
            type="number"
            min={1}
            max={Math.min(20, event.remaining)}
            value={quantity}
            onChange={(e) => {
              setQuantity(Number(e.target.value) || 1);
              setIdempotencyKey(generateIdempotencyKey());
            }}
            className="th-input"
            required
          />
        </div>
        <div>
          <label className="th-label">Holder Name</label>
          <input type="text" value={holderName} onChange={(e) => setHolderName(e.target.value)} placeholder="Full name" className="th-input" required />
        </div>
      </div>

      {!user && (
        <div>
        <div className="flex items-center justify-between mb-1">
          <label className="th-label mb-0">Running Vest Size (Included in Package)</label>
          <span className="text-[10px] font-semibold text-emerald-700">Free with ticket</span>
        </div>
        <div className="grid grid-cols-6 gap-1.5">
          {VEST_SIZES.map((sz) => {
            const hasStockData = Object.keys(vestStockBySize).length > 0;
            const stock = vestStockBySize[sz];
            const outOfStock = hasStockData && stock !== undefined && stock <= 0;
            return (
              <button
                type="button"
                key={sz}
                disabled={outOfStock}
                onClick={() => setVestSize(sz)}
                className={`py-2 rounded-lg border text-center transition-colors ${
                  vestSize === sz
                    ? 'border-[#F2542D] bg-[#FFF1ED] text-[#0E1A2B] font-extrabold'
                    : outOfStock
                      ? 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed line-through'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 font-semibold'
                }`}
              >
                <div className="text-xs">{sz}</div>
                {hasStockData && stock !== undefined && (
                  <div className="text-[9px] text-slate-400">{stock > 0 ? `${stock} left` : 'Out'}</div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="th-label">Email (for receipt)</label>
            <input type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} placeholder="fan@example.com" className="th-input" required />
          </div>
          <div>
            <label className="th-label">Phone (MoMo / SMS)</label>
            <input type="text" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} placeholder="+256 772 000000" className="th-input" required />
          </div>
        </div>
      )}

      <div>
        <label className="th-label">Promo Code (Optional)</label>
        <div className="flex gap-2">
          <input type="text" value={promoCode} onChange={(e) => setPromoCode(e.target.value)} placeholder="Enter code" className="th-input uppercase" />
          <button type="button" onClick={applyPromo} className="th-btn-navy px-3 text-xs shrink-0">Apply</button>
        </div>
        {promoMsg && <p className={`text-xs mt-1 font-medium ${promoMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{promoMsg.text}</p>}
      </div>

      <div>
        <label className="th-label">Payment Method (Uganda)</label>
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={() => setPaymentMethod('MTN_MOMO')} className={`p-2 rounded-xl border-2 text-center ${paymentMethod === 'MTN_MOMO' ? 'border-[#F2542D] bg-[#FFF1ED]' : 'border-slate-200'}`}>
            <img src="/images/mtn-14-1024x690.webp" alt="MTN MoMo" className="h-7 mx-auto rounded mb-1" />
            <div className="text-[11px] font-semibold">MTN MoMo</div>
          </button>
          <button type="button" onClick={() => setPaymentMethod('AIRTEL_MONEY')} className={`p-2 rounded-xl border-2 text-center ${paymentMethod === 'AIRTEL_MONEY' ? 'border-[#F2542D] bg-[#FFF1ED]' : 'border-slate-200'}`}>
            <img src="/images/67356e4160cbfbe604d71050bbf3526e.webp" alt="Airtel Money" className="h-7 mx-auto rounded mb-1" />
            <div className="text-[11px] font-semibold">Airtel Money</div>
          </button>
          <button type="button" onClick={() => setPaymentMethod('BANK_CARD')} className={`p-2 rounded-xl border-2 text-center ${paymentMethod === 'BANK_CARD' ? 'border-[#F2542D] bg-[#FFF1ED]' : 'border-slate-200'}`}>
            <img src="/images/partner-stanbic.webp" alt="Bank Card" className="h-7 mx-auto object-contain mb-1" />
            <div className="text-[11px] font-semibold">Bank Card</div>
          </button>
        </div>
      </div>

      <div className={`grid gap-2 ${IS_SANDBOX ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <select value={paymentProvider} onChange={(e) => setPaymentProvider(e.target.value as 'FLUTTERWAVE' | 'PESAPAL')} className="th-input text-xs py-2">
          <option value="FLUTTERWAVE">Flutterwave UG</option>
          <option value="PESAPAL">Pesapal UG</option>
        </select>
        {IS_SANDBOX && (
          <select value={simulateStatus} onChange={(e) => setSimulateStatus(e.target.value as 'COMPLETED' | 'PENDING' | 'FAILED')} className="th-input text-xs py-2">
            <option value="COMPLETED">Sandbox: Paid</option>
            <option value="PENDING">Sandbox: Pending Webhook</option>
            <option value="FAILED">Sandbox: Failed</option>
          </select>
        )}
      </div>

      <div className="border-t border-slate-200 pt-3 space-y-1 text-sm">
        <div className="flex justify-between text-slate-500"><span>Subtotal</span><span>UGX {Math.round(subtotal).toLocaleString()}</span></div>
        {discount > 0 && <div className="flex justify-between text-emerald-700 font-medium"><span>Discount</span><span>- UGX {Math.round(discount).toLocaleString()}</span></div>}
        <div className="flex justify-between items-center pt-1">
          <span className="font-bold uppercase text-xs">Total Payable</span>
          <span className="font-heading font-bold text-2xl text-[#F2542D]">UGX {Math.round(total).toLocaleString()}</span>
        </div>
      </div>

      <button type="submit" disabled={loading} className="th-btn-primary w-full py-3">
        {loading ? 'Processing…' : 'Complete Checkout & Issue QR'}
      </button>
    </form>
  );
}
