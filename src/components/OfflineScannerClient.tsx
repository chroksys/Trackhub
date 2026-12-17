'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, CloudDownload, RefreshCw, Shirt, Wifi, WifiOff } from 'lucide-react';

interface ManifestTicket {
  id: string;
  ticketCode: string;
  holderName: string;
  ticketType: string;
  qrToken: string;
  qrSignature: string;
  status: string;
  eventId?: string;
  eventName: string;
}

interface PendingSyncItem {
  qrCode: string;
  eventId?: string;
  offlineCheckedInAt: string;
}

interface PendingVestHandover {
  id: string;
  ticketCode: string;
  holderName: string;
  eventName: string;
  vestSize: string;
  vestCollected: boolean;
}

const VEST_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
const MANIFEST_KEY = 'trackhub_offline_manifest_v2';
const QUEUE_KEY = 'trackhub_offline_sync_queue_v2';

export function OfflineScannerClient({
  events,
  initialVestStock = {},
  recentScans: initialScans,
}: {
  events: { id: string; eventName: string }[];
  initialVestStock?: Record<string, number>;
  recentScans: {
    id?: string;
    ticketCode: string;
    holderName: string;
    eventName: string;
    vestSize?: string;
    vestCollected?: boolean;
    checkedInAt: string;
    officer: string;
  }[];
}) {
  const [selectedEvent, setSelectedEvent] = useState(events[0]?.id || '');
  const [manualQr, setManualQr] = useState('');
  const [isOnline, setIsOnline] = useState(true);
  const [manifestCount, setManifestCount] = useState(0);
  const [queuedCount, setQueuedCount] = useState(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [scanResult, setScanResult] = useState<{ ok: boolean; title: string; detail?: string } | null>(null);
  const [scans, setScans] = useState(initialScans);
  const [vestStock, setVestStock] = useState<Record<string, number>>(initialVestStock);
  const [pendingVest, setPendingVest] = useState<PendingVestHandover | null>(null);
  const [chosenVestSize, setChosenVestSize] = useState<string>('M');
  const [issuingVest, setIssuingVest] = useState(false);
  const [vestFeedback, setVestFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const onOnline = () => { setIsOnline(true); syncOfflineQueue(); };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const saved = localStorage.getItem(MANIFEST_KEY);
    if (saved) {
      try { setManifestCount(JSON.parse(saved).length); } catch {}
    }
    const q = localStorage.getItem(QUEUE_KEY);
    if (q) {
      try { setQueuedCount(JSON.parse(q).length); } catch {}
    }
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  async function downloadOfflineManifest() {
    const url = selectedEvent ? `/api/tickets/scan?eventId=${selectedEvent}` : '/api/tickets/scan';
    const res = await fetch(url);
    const data = await res.json();
    if (res.ok) {
      localStorage.setItem(MANIFEST_KEY, JSON.stringify(data.manifest || []));
      setManifestCount(data.count || 0);
      setScanResult({ ok: true, title: `Synced ${data.count} ticket(s) for offline stadium gate validation.` });
    }
  }

  async function syncOfflineQueue() {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return;
    const queue: PendingSyncItem[] = JSON.parse(raw);
    if (queue.length === 0) return;

    const remaining: PendingSyncItem[] = [];
    let synced = 0;
    let conflicts = 0;

    for (const item of queue) {
      try {
        const res = await fetch('/api/tickets/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item),
        });
        if (res.ok) {
          synced += 1;
        } else if (res.status === 409 || res.status === 400 || res.status === 404) {
          // Server definitively rejected (duplicate/forged/wrong event) — drop from queue and alert staff
          conflicts += 1;
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }
    localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
    setQueuedCount(remaining.length);

    if (conflicts > 0) {
      setScanResult({
        ok: false,
        title: `Offline Sync Completed with ${conflicts} Conflict(s)`,
        detail: `${synced} check-in(s) confirmed; ${conflicts} scan(s) were rejected as duplicate or invalid on the server.`,
      });
    } else if (synced > 0) {
      setScanResult({
        ok: true,
        title: `Synced ${synced} Offline Gate Admission(s)`,
        detail: remaining.length > 0 ? `${remaining.length} still pending retry.` : 'All queued admissions confirmed.',
      });
    }
  }

  async function validateQr(rawToken: string) {
    const clean = rawToken.trim();
    if (!clean) return;
    setManualQr(clean);

    // Offline-first fallback when stadium 4G drops
    if (!navigator.onLine) {
      const saved = localStorage.getItem(MANIFEST_KEY);
      const manifest: ManifestTicket[] = saved ? JSON.parse(saved) : [];
      const parts = clean.split('.');
      if (parts.length !== 2 || !parts[0] || !parts[1]) {
        setScanResult({ ok: false, title: 'OFFLINE REJECTED — Signed QR payload (TOKEN.SIGNATURE) is required.' });
        return;
      }
      const [tokenPart, sigPart] = parts;
      const found = manifest.find((m) => m.qrToken === tokenPart);

      if (!found) {
        setScanResult({ ok: false, title: 'OFFLINE REJECTED — Ticket not found in local manifest.' });
        return;
      }
      if (found.qrSignature.toUpperCase() !== sigPart.toUpperCase()) {
        setScanResult({ ok: false, title: 'OFFLINE FORGERY REJECTED — HMAC signature mismatch.' });
        return;
      }
      if (selectedEvent && found.eventId && found.eventId !== selectedEvent) {
        setScanResult({ ok: false, title: `OFFLINE WRONG EVENT — Pass belongs to ${found.eventName}.` });
        return;
      }
      if (found.status === 'USED') {
        setScanResult({ ok: false, title: `DUPLICATE SCAN REJECTED (OFFLINE) — ${found.holderName} already admitted.` });
        return;
      }
      if (found.status !== 'VALID') {
        setScanResult({ ok: false, title: `OFFLINE REJECTED — Ticket status is ${found.status}.` });
        return;
      }

      found.status = 'USED';
      localStorage.setItem(MANIFEST_KEY, JSON.stringify(manifest));
      const queue: PendingSyncItem[] = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
      const ts = new Date().toISOString();
      queue.push({ qrCode: clean, eventId: selectedEvent || undefined, offlineCheckedInAt: ts });
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
      setQueuedCount(queue.length);
      setScanResult({
        ok: true,
        title: 'OFFLINE ACCESS GRANTED (Queued for Sync)',
        detail: `${found.ticketCode} — ${found.holderName} (${found.eventName})`,
      });
      return;
    }

    // Online atomic HMAC validation
    setVestFeedback(null);
    const res = await fetch('/api/tickets/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qrCode: clean, eventId: selectedEvent || undefined }),
    });
    const data = await res.json();
    if (data.valid) {
      setScanResult({
        ok: true,
        title: data.message,
        detail: `${data.ticket.ticketCode} — ${data.ticket.holderName} (${data.ticket.eventName})`,
      });
      setScans((prev) => [
        {
          id: data.ticket.id,
          ticketCode: data.ticket.ticketCode,
          holderName: data.ticket.holderName,
          eventName: data.ticket.eventName,
          vestSize: data.ticket.vestSize,
          vestCollected: data.ticket.vestCollected,
          checkedInAt: new Date(data.ticket.checkedInAt).toLocaleTimeString(),
          officer: data.ticket.checkedInBy,
        },
        ...prev,
      ]);
      if (data.ticket.id && !data.ticket.vestCollected) {
        setPendingVest({
          id: data.ticket.id,
          ticketCode: data.ticket.ticketCode,
          holderName: data.ticket.holderName,
          eventName: data.ticket.eventName,
          vestSize: data.ticket.vestSize || 'M',
          vestCollected: false,
        });
        setChosenVestSize(data.ticket.vestSize || 'M');
      } else {
        setPendingVest(null);
      }
    } else {
      setScanResult({ ok: false, title: data.message || 'Ticket rejected.' });
      // Even if already checked in at the gate, allow vest pickup if not yet collected
      if (data.code === 'ALREADY_USED' && data.ticket?.id && !data.ticket.vestCollected) {
        setPendingVest({
          id: data.ticket.id,
          ticketCode: data.ticket.ticketCode,
          holderName: data.ticket.holderName,
          eventName: data.ticket.eventName,
          vestSize: data.ticket.vestSize || 'M',
          vestCollected: false,
        });
        setChosenVestSize(data.ticket.vestSize || 'M');
      } else {
        setPendingVest(null);
      }
    }
  }

  async function confirmVestHandover() {
    if (!pendingVest || issuingVest) return;
    setIssuingVest(true);
    setVestFeedback(null);
    try {
      const res = await fetch('/api/tickets/scan', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: pendingVest.id, vestSize: chosenVestSize }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVestFeedback({ ok: false, text: data.error || 'Could not issue running vest.' });
        return;
      }

      setVestFeedback({ ok: true, text: data.message });
      if (data.inventory) {
        setVestStock((prev) => ({
          ...prev,
          [chosenVestSize]: Math.max(0, (prev[chosenVestSize] ?? data.inventory.quantityAvailable + 1) - 1),
        }));
      }
      setScans((prev) =>
        prev.map((s) =>
          s.ticketCode === pendingVest.ticketCode
            ? { ...s, vestSize: chosenVestSize, vestCollected: true }
            : s
        )
      );
      setPendingVest(null);
    } catch {
      setVestFeedback({ ok: false, text: 'Network error while updating vest stock.' });
    } finally {
      setIssuingVest(false);
    }
  }

  async function startCamera() {
    const { Html5Qrcode } = await import('html5-qrcode');
    const html5Qr = new Html5Qrcode('th-qr-reader');
    scannerRef.current = html5Qr;
    setCameraActive(true);
    try {
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decoded) => validateQr(decoded),
        () => {}
      );
    } catch {
      setCameraActive(false);
      setScanResult({ ok: false, title: 'Camera unavailable on this device. Use manual token verification below.' });
    }
  }

  async function stopCamera() {
    if (scannerRef.current) {
      await scannerRef.current.stop();
      scannerRef.current = null;
      setCameraActive(false);
    }
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-6 space-y-5">
        {/* Offline Manifest Sync Bar */}
        <div className="th-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              {isOnline ? <Wifi className="w-4 h-4 text-emerald-600" /> : <WifiOff className="w-4 h-4 text-amber-600" />}
              <span className="text-xs font-bold uppercase text-slate-700">
                {isOnline ? 'Online Mode (Atomic DB Lock)' : 'Offline Mode (Local HMAC Manifest)'}
              </span>
            </div>
            <span className="th-badge th-badge-navy">{manifestCount} Cached &bull; {queuedCount} Queued</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <select value={selectedEvent} onChange={(e) => setSelectedEvent(e.target.value)} className="th-input text-xs py-2 flex-1">
              <option value="">All Events</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.eventName}</option>)}
            </select>
            <button type="button" onClick={downloadOfflineManifest} className="th-btn-navy py-2 px-3 text-xs">
              <CloudDownload className="w-4 h-4" /> Sync Offline Manifest
            </button>
            {queuedCount > 0 && isOnline && (
              <button type="button" onClick={syncOfflineQueue} className="th-btn-primary py-2 px-3 text-xs">
                <RefreshCw className="w-4 h-4" /> Push Queue ({queuedCount})
              </button>
            )}
          </div>
        </div>

        {/* Camera & Manual Scanner */}
        <div className="th-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xl uppercase">Live HMAC QR Scanner</h3>
            {!cameraActive ? (
              <button onClick={startCamera} className="th-btn-primary py-1.5 px-3 text-xs">Start Camera</button>
            ) : (
              <button onClick={stopCamera} className="th-btn-outline py-1.5 px-3 text-xs">Stop Camera</button>
            )}
          </div>

          <div id="th-qr-reader" className="w-full min-h-[210px] rounded-xl bg-[#0E1A2B] flex items-center justify-center text-slate-400 text-xs mb-4 overflow-hidden">
            {!cameraActive && 'Click "Start Camera" to scan HMAC-signed QR passes'}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); validateQr(manualQr); }} className="flex gap-2">
            <input value={manualQr} onChange={(e) => setManualQr(e.target.value)} placeholder="Paste QR payload (TH-XXXX.SIGNATURE)" className="th-input text-xs" />
            <button type="submit" className="th-btn-navy px-4 text-xs shrink-0">Verify</button>
          </form>

          {scanResult && (
            <div className={`mt-4 p-4 rounded-xl border text-xs ${scanResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>
              <div className="font-bold uppercase">{scanResult.title}</div>
              {scanResult.detail && <div className="mt-1 text-slate-700">{scanResult.detail}</div>}
            </div>
          )}

          {vestFeedback && (
            <div className={`mt-3 p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${vestFeedback.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
              {vestFeedback.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{vestFeedback.text}</span>
            </div>
          )}

          {/* Step 2: Confirm Holder Name & Hand Over Running Vest (Auto-Deducts Stock) */}
          {pendingVest && (
            <div className="mt-4 p-4 rounded-2xl border-2 border-[#F2542D] bg-[#FFF8F6] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Shirt className="w-5 h-5 text-[#F2542D]" />
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#F2542D]">
                      Step 2 &bull; Running Vest Handover
                    </div>
                    <div className="font-heading font-bold text-lg uppercase text-[#0E1A2B] leading-tight">
                      Confirm Holder: {pendingVest.holderName}
                    </div>
                  </div>
                </div>
                <span className="th-badge th-badge-navy">{pendingVest.ticketCode}</span>
              </div>

              <p className="text-xs text-slate-600">
                Pre-selected vest size: <strong className="text-[#0E1A2B]">{pendingVest.vestSize}</strong>. Confirm or adjust size below — stock updates automatically on handover.
              </p>

              <div className="grid grid-cols-6 gap-1.5">
                {VEST_SIZES.map((sz) => {
                  const hasStock = Object.keys(vestStock).length > 0;
                  const qty = vestStock[sz];
                  const out = hasStock && qty !== undefined && qty <= 0;
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={out}
                      onClick={() => setChosenVestSize(sz)}
                      className={`py-2 rounded-lg border text-center transition-colors ${
                        chosenVestSize === sz
                          ? 'border-[#F2542D] bg-[#F2542D] text-white font-extrabold'
                          : out
                            ? 'border-slate-200 bg-slate-100 text-slate-300 cursor-not-allowed line-through'
                            : 'border-slate-200 bg-white text-[#0E1A2B] hover:border-slate-400 font-semibold'
                      }`}
                    >
                      <div className="text-xs">{sz}</div>
                      {hasStock && qty !== undefined && (
                        <div className={`text-[9px] ${chosenVestSize === sz ? 'text-white/80' : 'text-slate-400'}`}>
                          {qty} left
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={issuingVest}
                  onClick={confirmVestHandover}
                  className="th-btn-primary flex-1 py-2.5 text-xs"
                >
                  {issuingVest
                    ? 'Updating Stock...'
                    : `Confirm Name & Issue Vest (${chosenVestSize})`}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingVest(null)}
                  className="th-btn-outline px-3 py-2.5 text-xs"
                >
                  Skip
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-6 th-card p-5">
        <h3 className="text-xl uppercase mb-4">Recent Gate Admissions</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-y border-slate-200">
              <tr><th className="py-2.5 px-3">Ticket</th><th className="py-2.5 px-3">Holder</th><th className="py-2.5 px-3">Vest</th><th className="py-2.5 px-3">Time</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scans.map((s, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-3 font-mono text-xs">{s.ticketCode}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold">{s.holderName}</div>
                    <div className="text-[11px] text-slate-400">{s.eventName}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    {s.vestCollected ? (
                      <span className="th-badge th-badge-success">Size {s.vestSize || 'M'} Issued</span>
                    ) : (
                      <span className="th-badge th-badge-warning">Size {s.vestSize || 'M'} Pending</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-500">{s.checkedInAt}</td>
                </tr>
              ))}
              {scans.length === 0 && (
                <tr><td colSpan={4} className="py-10 text-center text-slate-400">No admissions recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
