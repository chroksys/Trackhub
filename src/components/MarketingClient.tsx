'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';

export function MarketingClient({
  promos,
  announcements,
  events,
}: {
  promos: { id: string; code: string; description: string; discountType: string; discountValue: number; isActive: boolean; timesUsed: number; maxUses: number; validUntil: string }[];
  announcements: { id: string; title: string; message: string; audience: string; eventName: string; recipientsCount: number; sentAt: string }[];
  events: { id: string; eventName: string }[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'promos' | 'broadcasts'>('promos');
  const [drawer, setDrawer] = useState<null | 'promo' | 'broadcast'>(null);

  const [code, setCode] = useState('');
  const [desc, setDesc] = useState('');
  const [dType, setDType] = useState('PERCENT');
  const [dVal, setDVal] = useState('20');
  const [vFrom, setVFrom] = useState('');
  const [vUntil, setVUntil] = useState('');
  const [maxUses, setMaxUses] = useState('200');

  const [bTitle, setBTitle] = useState('');
  const [bMsg, setBMsg] = useState('');
  const [bAud, setBAud] = useState('ALL');
  const [bEventId, setBEventId] = useState('');

  async function createPromo(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/marketing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_promo', code, description: desc, discountType: dType, discountValue: Number(dVal), validFrom: vFrom, validUntil: vUntil, maxUses: Number(maxUses) }),
    });
    if (res.ok) {
      setCode('');
      setDrawer(null);
      router.refresh();
    }
  }

  async function togglePromo(promoId: string) {
    await fetch('/api/marketing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_promo', promoId }),
    });
    router.refresh();
  }

  async function sendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/marketing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'broadcast', title: bTitle, message: bMsg, audience: bAud, eventId: bEventId || null }),
    });
    if (res.ok) {
      setBTitle('');
      setBMsg('');
      setDrawer(null);
      router.refresh();
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex bg-[#E8EDF4] p-1 rounded-xl gap-1">
          <button onClick={() => setTab('promos')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${tab === 'promos' ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600'}`}>
            Promo Codes ({promos.length})
          </button>
          <button onClick={() => setTab('broadcasts')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${tab === 'broadcasts' ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600'}`}>
            Broadcasts ({announcements.length})
          </button>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setDrawer('promo')} className="th-btn-primary py-2 px-3 text-xs"><Plus className="w-4 h-4" /> New Promo</button>
          <button onClick={() => setDrawer('broadcast')} className="th-btn-navy py-2 px-3 text-xs"><Plus className="w-4 h-4" /> Queue Announcement</button>
        </div>
      </div>

      {tab === 'promos' && (
        <div className="th-card overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
              <tr><th className="py-3 px-4">Code</th><th className="py-3 px-4">Discount</th><th className="py-3 px-4">Usage</th><th className="py-3 px-4">Status</th><th className="py-3 px-4 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {promos.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4"><code className="font-bold">{p.code}</code><div className="text-xs text-slate-400">{p.description}</div></td>
                  <td className="py-3 px-4 font-semibold">{p.discountType === 'PERCENT' ? `${p.discountValue}%` : `UGX ${Math.round(p.discountValue).toLocaleString()}`}</td>
                  <td className="py-3 px-4 text-xs">{p.timesUsed} / {p.maxUses}</td>
                  <td className="py-3 px-4"><span className={`th-badge ${p.isActive ? 'th-badge-success' : 'th-badge-neutral'}`}>{p.isActive ? 'Active' : 'Inactive'}</span></td>
                  <td className="py-3 px-4 text-right"><button onClick={() => togglePromo(p.id)} className="th-btn-outline py-1 px-3 text-xs">{p.isActive ? 'Deactivate' : 'Activate'}</button></td>
                </tr>
              ))}
              {promos.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-slate-400">No promotional codes yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'broadcasts' && (
        <div className="th-card overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
              <tr><th className="py-3 px-4">Subject</th><th className="py-3 px-4">Audience</th><th className="py-3 px-4">Event</th><th className="py-3 px-4">Recipients</th><th className="py-3 px-4">Sent</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {announcements.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 px-4"><div className="font-semibold text-[#0E1A2B]">{a.title}</div><div className="text-xs text-slate-400">{a.message}</div></td>
                  <td className="py-3 px-4"><span className="th-badge th-badge-blue">{a.audience}</span></td>
                  <td className="py-3 px-4 text-xs text-slate-500">{a.eventName}</td>
                  <td className="py-3 px-4 font-bold">{a.recipientsCount}</td>
                  <td className="py-3 px-4 text-xs text-slate-400">{a.sentAt}</td>
                </tr>
              ))}
              {announcements.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-slate-400">No broadcasts sent yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {drawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200">
              <h3 className="text-2xl uppercase">{drawer === 'promo' ? 'New Promo Code' : 'Queue Announcement'}</h3>
              <button onClick={() => setDrawer(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            {drawer === 'promo' ? (
              <form onSubmit={createPromo} className="space-y-3.5">
                <div><label className="th-label">Code</label><input value={code} onChange={(e) => setCode(e.target.value)} placeholder="UGANDA20" className="th-input uppercase" required /></div>
                <div><label className="th-label">Description</label><input value={desc} onChange={(e) => setDesc(e.target.value)} className="th-input" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="th-label">Type</label><select value={dType} onChange={(e) => setDType(e.target.value)} className="th-input"><option value="PERCENT">Percent (%)</option><option value="FIXED">Fixed (UGX)</option></select></div>
                  <div><label className="th-label">Value</label><input type="number" value={dVal} onChange={(e) => setDVal(e.target.value)} className="th-input" required /></div>
                </div>
                <div><label className="th-label">Valid From</label><input type="datetime-local" value={vFrom} onChange={(e) => setVFrom(e.target.value)} className="th-input" required /></div>
                <div><label className="th-label">Valid Until</label><input type="datetime-local" value={vUntil} onChange={(e) => setVUntil(e.target.value)} className="th-input" required /></div>
                <div><label className="th-label">Max Uses</label><input type="number" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} className="th-input" required /></div>
                <button type="submit" className="th-btn-primary w-full py-3">Save Promo Code</button>
              </form>
            ) : (
              <form onSubmit={sendBroadcast} className="space-y-3.5">
                <div><label className="th-label">Subject</label><input value={bTitle} onChange={(e) => setBTitle(e.target.value)} className="th-input" required /></div>
                <div>
                  <label className="th-label">Audience</label>
                  <select value={bAud} onChange={(e) => setBAud(e.target.value)} className="th-input">
                    <option value="ALL">All Platform Users</option><option value="ATHLETES">Athletes</option><option value="TICKET_HOLDERS">Ticket Holders</option><option value="OFFICIALS">Officials</option>
                  </select>
                </div>
                <div>
                  <label className="th-label">Event (Optional)</label>
                  <select value={bEventId} onChange={(e) => setBEventId(e.target.value)} className="th-input">
                    <option value="">All Events</option>
                    {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.eventName}</option>)}
                  </select>
                </div>
                <div><label className="th-label">Message</label><textarea rows={4} value={bMsg} onChange={(e) => setBMsg(e.target.value)} className="th-input" required /></div>
                <p className="text-[11px] text-slate-500">Announcements are logged to the broadcast queue. Configure SMTP/SMS credentials in production for automatic email/SMS delivery.</p>
                <button type="submit" className="th-btn-navy w-full py-3">Log &amp; Queue Announcement</button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
