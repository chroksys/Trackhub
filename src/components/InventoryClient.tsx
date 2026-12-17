'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Package, Plus, Shirt, Sparkles, X } from 'lucide-react';

interface InventoryRow {
  id: string;
  name: string;
  category: string;
  size: string;
  sku: string;
  eventName: string;
  quantityTotal: number;
  quantityIssued: number;
  quantityAvailable: number;
  lowStockThreshold: number;
  notes: string;
}

interface MovementRow {
  id: string;
  itemName: string;
  size: string;
  sku: string;
  type: string;
  quantityDelta: number;
  reason: string;
  ticketRef: string;
  actor: string;
  createdAt: string;
}

const VEST_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;

export function InventoryClient({
  items,
  events,
  reservedByVestSize,
  movements,
}: {
  items: InventoryRow[];
  events: { id: string; eventName: string }[];
  reservedByVestSize: Record<string, number>;
  movements: MovementRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'ALL' | 'VEST' | 'GEAR' | 'LOG'>('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Add Item Form
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'VEST' | 'BIB' | 'MEDAL' | 'TIMING_CHIP' | 'ACCESSORY' | 'OTHER'>('VEST');
  const [size, setSize] = useState('M');
  const [sku, setSku] = useState('');
  const [eventId, setEventId] = useState('');
  const [quantity, setQuantity] = useState('50');
  const [threshold, setThreshold] = useState('10');
  const [notes, setNotes] = useState('');

  const vestItems = items.filter((i) => i.category === 'VEST');
  const totalVestsAvailable = vestItems.reduce((s, i) => s + i.quantityAvailable, 0);
  const totalIssued = items.reduce((s, i) => s + i.quantityIssued, 0);
  const lowStockItems = items.filter((i) => i.quantityAvailable <= i.lowStockThreshold);

  async function seedDefaultVests() {
    setBusyId('seed');
    setMsg(null);
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'seed_vests', defaultQuantity: 50 }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setMsg({ ok: false, text: data.error || 'Could not initialize vest stock.' });
      return;
    }
    setMsg({
      ok: true,
      text:
        data.count > 0
          ? `Initialized ${data.count} running vest size(s) (XS–XXL) with 50 units each.`
          : 'All default running vest sizes (XS–XXL) already exist.',
    });
    router.refresh();
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    setBusyId('add');
    setMsg(null);
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        category,
        size: category === 'VEST' ? size : 'ONE_SIZE',
        sku: sku.trim() || undefined,
        eventId: eventId || undefined,
        quantity: Number(quantity),
        lowStockThreshold: Number(threshold),
        notes,
      }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setMsg({ ok: false, text: data.error || 'Failed to add item.' });
      return;
    }
    setShowAdd(false);
    setName('');
    setSku('');
    setNotes('');
    setMsg({ ok: true, text: `Added "${data.item.name}" (${data.item.size}) to inventory.` });
    router.refresh();
  }

  async function adjustStock(id: string, action: 'restock' | 'issue', amount: number) {
    setBusyId(id);
    setMsg(null);
    const res = await fetch('/api/inventory', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, amount }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!res.ok) {
      setMsg({ ok: false, text: data.error || 'Stock update failed.' });
      return;
    }
    setMsg({
      ok: true,
      text: `${action === 'restock' ? 'Restocked' : 'Issued'} ${amount} unit(s) — ${data.item.quantityAvailable} remaining.`,
    });
    router.refresh();
  }

  const filteredItems =
    tab === 'VEST'
      ? vestItems
      : tab === 'GEAR'
        ? items.filter((i) => i.category !== 'VEST')
        : items;

  return (
    <div className="space-y-6">
      {msg && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold ${
            msg.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="th-card p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Running Vests In Stock</div>
          <div className="font-heading font-extrabold text-4xl text-[#0E1A2B] mt-1">{totalVestsAvailable}</div>
          <div className="text-xs text-slate-500 mt-0.5">{vestItems.length} size SKU(s) tracked</div>
        </div>
        <div className="th-card p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Gear SKUs</div>
          <div className="font-heading font-extrabold text-4xl text-[#1D6FE8] mt-1">{items.length}</div>
          <div className="text-xs text-slate-500 mt-0.5">Vests, bibs, medals &amp; chips</div>
        </div>
        <div className="th-card p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Issued / Handed Out</div>
          <div className="font-heading font-extrabold text-4xl text-emerald-700 mt-1">{totalIssued}</div>
          <div className="text-xs text-slate-500 mt-0.5">Auto-deducted at QR gate scan</div>
        </div>
        <div className="th-card p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Low Stock Alerts</div>
          <div className={`font-heading font-extrabold text-4xl mt-1 ${lowStockItems.length > 0 ? 'text-[#F2542D]' : 'text-slate-400'}`}>
            {lowStockItems.length}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Items at or below threshold</div>
        </div>
      </div>

      {/* Running Vest Size Matrix */}
      <div className="th-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Shirt className="w-5 h-5 text-[#F2542D]" />
            <div>
              <h3 className="text-xl uppercase leading-none">Running Vest Stock by Size</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Live stock remaining vs. uncollected pre-selections from paid tickets
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {vestItems.length < 6 && (
              <button
                type="button"
                disabled={busyId === 'seed'}
                onClick={seedDefaultVests}
                className="th-btn-navy py-2 px-3.5 text-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {busyId === 'seed' ? 'Initializing...' : 'Initialize Default Vests (XS–XXL)'}
              </button>
            )}
            <button type="button" onClick={() => setShowAdd(true)} className="th-btn-primary py-2 px-3.5 text-xs">
              <Plus className="w-4 h-4" /> Add Stock Item
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {VEST_SIZES.map((sz) => {
            const matching = vestItems.filter((i) => i.size === sz);
            const avail = matching.reduce((s, i) => s + i.quantityAvailable, 0);
            const issued = matching.reduce((s, i) => s + i.quantityIssued, 0);
            const reserved = reservedByVestSize[sz] || 0;
            const isLow = matching.length > 0 && avail <= (matching[0]?.lowStockThreshold ?? 10);

            return (
              <div
                key={sz}
                className={`rounded-xl border p-3.5 ${
                  matching.length === 0
                    ? 'border-dashed border-slate-200 bg-slate-50/70'
                    : isLow
                      ? 'border-amber-300 bg-amber-50/60'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-heading font-extrabold text-xl text-[#0E1A2B]">{sz}</span>
                  {isLow && <AlertTriangle className="w-4 h-4 text-[#F2542D]" />}
                </div>
                <div className="text-2xl font-heading font-extrabold text-[#1D6FE8]">{avail}</div>
                <div className="text-[11px] text-slate-500">in stock</div>
                <div className="mt-2 pt-2 border-t border-slate-200/70 flex justify-between text-[10px] text-slate-500">
                  <span>Reserved: <strong className="text-slate-700">{reserved}</strong></span>
                  <span>Issued: <strong className="text-emerald-700">{issued}</strong></span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabs & Table */}
      <div className="th-card overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex bg-[#E8EDF4] p-1 rounded-xl gap-1 overflow-x-auto">
            {[
              { id: 'ALL', label: `All Inventory (${items.length})` },
              { id: 'VEST', label: `Running Vests (${vestItems.length})` },
              { id: 'GEAR', label: `Other Running Gear (${items.length - vestItems.length})` },
              { id: 'LOG', label: `Stock Movement Log (${movements.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'ALL' | 'VEST' | 'GEAR' | 'LOG')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  tab === t.id ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab !== 'LOG' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Item &amp; SKU</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-4">Scope</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Issued</th>
                  <th className="py-3 px-4 text-right">Available</th>
                  <th className="py-3 px-4 text-right">Quick Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((it) => {
                  const low = it.quantityAvailable <= it.lowStockThreshold;
                  return (
                    <tr key={it.id}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0E1A2B]">{it.name}</div>
                        <div className="text-[11px] font-mono text-slate-400">{it.sku}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="th-badge th-badge-blue">{it.category}</span>
                      </td>
                      <td className="py-3 px-4 font-bold">{it.size}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">{it.eventName}</td>
                      <td className="py-3 px-4 text-right font-medium">{it.quantityTotal}</td>
                      <td className="py-3 px-4 text-right text-emerald-700 font-semibold">{it.quantityIssued}</td>
                      <td className="py-3 px-4 text-right">
                        <span className={`font-extrabold ${low ? 'text-[#F2542D]' : 'text-[#0E1A2B]'}`}>
                          {it.quantityAvailable}
                        </span>
                        {low && <span className="ml-1.5 th-badge th-badge-warning">Low</span>}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === it.id}
                            onClick={() => adjustStock(it.id, 'restock', 10)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold hover:bg-emerald-100"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            disabled={busyId === it.id}
                            onClick={() => adjustStock(it.id, 'restock', 50)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 text-[#0E1A2B] text-xs font-bold hover:bg-slate-200"
                          >
                            +50
                          </button>
                          <button
                            type="button"
                            disabled={busyId === it.id || it.quantityAvailable <= 0}
                            onClick={() => adjustStock(it.id, 'issue', 1)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 disabled:opacity-40"
                          >
                            -1
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredItems.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      <Package className="w-7 h-7 mx-auto mb-2 opacity-50" />
                      No inventory items yet. Click &ldquo;Initialize Default Vests (XS–XXL)&rdquo; or &ldquo;Add Stock Item&rdquo;.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Delta</th>
                  <th className="py-3 px-4">Ticket / Holder</th>
                  <th className="py-3 px-4">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {new Date(m.createdAt).toLocaleString('en-UG', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0E1A2B]">{m.itemName} ({m.size})</div>
                      <div className="text-[11px] text-slate-400">{m.reason}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`th-badge ${m.type === 'RESTOCK' ? 'th-badge-success' : m.type === 'ISSUE' ? 'th-badge-orange' : 'th-badge-neutral'}`}>
                        {m.type}
                      </span>
                    </td>
                    <td className={`py-3 px-4 font-mono font-bold ${m.quantityDelta > 0 ? 'text-emerald-700' : 'text-[#F2542D]'}`}>
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{m.ticketRef}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{m.actor}</td>
                  </tr>
                ))}
                {movements.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">No stock movements recorded yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Inventory Item Drawer */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full p-6 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-2xl uppercase">Add Running Gear / Stock</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={addItem} className="space-y-4">
              <div>
                <label className="th-label">Item Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Official TrackHub Running Vest, Finisher Medal, Timing Chip"
                  className="th-input"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="th-label">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as typeof category)}
                    className="th-input"
                  >
                    <option value="VEST">Running Vest</option>
                    <option value="BIB">Race Bibs</option>
                    <option value="MEDAL">Finisher Medals</option>
                    <option value="TIMING_CHIP">Timing Chips</option>
                    <option value="ACCESSORY">Accessories (Cap / Bottle)</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="th-label">Size</label>
                  <select value={category === 'VEST' ? size : 'ONE_SIZE'} onChange={(e) => setSize(e.target.value)} className="th-input" disabled={category !== 'VEST'}>
                    {category === 'VEST' ? (
                      VEST_SIZES.map((s) => <option key={s} value={s}>{s}</option>)
                    ) : (
                      <option value="ONE_SIZE">One Size</option>
                    )}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="th-label">Initial Stock Quantity</label>
                  <input type="number" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} className="th-input" required />
                </div>
                <div>
                  <label className="th-label">Low Stock Alert At</label>
                  <input type="number" min={0} value={threshold} onChange={(e) => setThreshold(e.target.value)} className="th-input" required />
                </div>
              </div>
              <div>
                <label className="th-label">SKU (Optional — auto-generated if blank)</label>
                <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. VEST-M or MEDAL-2026" className="th-input uppercase" />
              </div>
              <div>
                <label className="th-label">Event Scope (Optional)</label>
                <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="th-input">
                  <option value="">All Events (General Warehouse Stock)</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>{ev.eventName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="th-label">Notes</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Color, supplier, or kit bundle notes" className="th-input" />
              </div>
              <button type="submit" disabled={busyId === 'add'} className="th-btn-primary w-full py-3">
                {busyId === 'add' ? 'Saving...' : 'Save to Inventory'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
