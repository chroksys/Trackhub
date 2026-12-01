'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, Mail, Plus, X } from 'lucide-react';

const ROLES = ['ADMIN', 'ORGANIZER', 'ATHLETE', 'FAN', 'REFEREE', 'GATE_STAFF'];

export function UsersSettingsClient({
  currentUserId,
  users,
  auditLogs,
  supabaseReady,
}: {
  currentUserId: string;
  users: { id: string; fullName: string; email: string; phoneNumber: string; role: string; isActive: boolean }[];
  auditLogs: { id: string; actorEmail: string; action: string; entityType: string; details: string; createdAt: string }[];
  supabaseReady: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'users' | 'audit' | 'settings'>('users');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState('REFEREE');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // Colleague email invite drawer state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('ADMIN');
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteResult, setInviteResult] = useState<{ url: string; note: string; sent: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  function openCreateDrawer() {
    setEditingUserId(null);
    setFullName('');
    setEmail('');
    setPhoneNumber('');
    setRole('REFEREE');
    setPassword('');
    setError('');
    setDrawerOpen(true);
  }

  function openInviteDrawer() {
    setInviteEmail('');
    setInviteName('');
    setInviteRole('ADMIN');
    setInviteError('');
    setInviteResult(null);
    setCopied(false);
    setInviteOpen(true);
  }

  function openEditDrawer(u: { id: string; fullName: string; email: string; phoneNumber: string; role: string }) {
    setEditingUserId(u.id);
    setFullName(u.fullName);
    setEmail(u.email);
    setPhoneNumber(u.phoneNumber);
    setRole(u.role);
    setPassword('');
    setError('');
    setDrawerOpen(true);
  }

  async function saveUser(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: editingUserId ? 'edit_user' : 'create_user',
        userId: editingUserId,
        fullName,
        email,
        phoneNumber,
        role,
        password,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not save user.');
      return;
    }
    setDrawerOpen(false);
    router.refresh();
  }

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteLoading(true);
    setInviteError('');
    setInviteResult(null);
    try {
      const res = await fetch('/api/users/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail, fullName: inviteName, role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInviteError(data.error || 'Could not send invitation.');
        return;
      }
      setInviteResult({ url: data.inviteUrl, note: data.emailNote, sent: Boolean(data.emailSent) });
      router.refresh();
    } catch {
      setInviteError('Network error while creating invitation.');
    } finally {
      setInviteLoading(false);
    }
  }

  async function copyInviteUrl() {
    if (!inviteResult?.url) return;
    await navigator.clipboard.writeText(inviteResult.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function updateRole(userId: string, newRole: string) {
    await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_role', userId, role: newRole }),
    });
    router.refresh();
  }

  async function toggleActive(userId: string) {
    await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_active', userId }),
    });
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex bg-[#E8EDF4] p-1 rounded-xl gap-1">
          <button onClick={() => setTab('users')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${tab === 'users' ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600'}`}>
            Users &amp; Roles ({users.length})
          </button>
          <button onClick={() => setTab('audit')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${tab === 'audit' ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600'}`}>
            Audit Log ({auditLogs.length})
          </button>
          <button onClick={() => setTab('settings')} className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${tab === 'settings' ? 'bg-white text-[#0E1A2B] shadow-sm' : 'text-slate-600'}`}>
            Supabase &amp; System Architecture
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={openInviteDrawer} className="th-btn-navy py-2 px-3.5 text-xs">
            <Mail className="w-4 h-4" /> Invite Colleague by Email
          </button>
          <button onClick={openCreateDrawer} className="th-btn-primary py-2 px-3.5 text-xs">
            <Plus className="w-4 h-4" /> Add Staff / User
          </button>
        </div>
      </div>

      {tab === 'users' && (
        <div className="th-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Account</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4 font-semibold text-[#0E1A2B]">{u.fullName}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{u.email}</td>
                    <td className="py-3 px-4">
                      <select value={u.role} onChange={(e) => updateRole(u.id, e.target.value)} className="rounded-lg border border-slate-200 text-xs px-2 py-1 bg-white">
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`th-badge ${u.isActive ? 'th-badge-success' : 'th-badge-danger'}`}>
                        {u.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button onClick={() => openEditDrawer(u)} className="th-btn-outline py-1 px-2.5 text-xs">
                        Edit
                      </button>
                      {u.id !== currentUserId ? (
                        <button onClick={() => toggleActive(u.id)} className="th-btn-outline py-1 px-2.5 text-xs">
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Current</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="th-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] uppercase text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">{a.createdAt}</td>
                    <td className="py-3 px-4 text-xs font-semibold">{a.actorEmail}</td>
                    <td className="py-3 px-4"><span className="th-badge th-badge-navy">{a.action}</span></td>
                    <td className="py-3 px-4 text-xs">{a.entityType}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{a.details}</td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr><td colSpan={5} className="py-10 text-center text-slate-400">No sensitive actions logged yet. Refunds, user edits, invites, and race result updates appear here automatically.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="th-card p-6 space-y-3 text-sm">
            <h3 className="text-2xl uppercase">Database &amp; Supabase Status</h3>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Supabase Client</span>
              <span className={`th-badge ${supabaseReady ? 'th-badge-success' : 'th-badge-blue'}`}>
                {supabaseReady ? 'Connected to Supabase' : 'Local Dev'}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Email Verification &amp; Invites</span>
              <span className="font-semibold">Resend / SMTP Ready</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">QR Cryptographic Signing</span>
              <span className="font-semibold">HMAC-SHA256</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-500">Async Payment Webhook</span>
              <code className="text-xs">POST /api/webhooks/payments</code>
            </div>
          </div>

          <div className="th-card p-6 space-y-2 text-xs text-slate-600">
            <h3 className="text-2xl uppercase text-[#0E1A2B]">Enterprise Safeguards</h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Bcrypt-12 password hashing &amp; signed HTTP-only JWT session cookies with session revocation.</li>
              <li>Real email verification on signup and 72-hour single-use colleague staff invitations.</li>
              <li>Idempotency keys &amp; row-level locks on checkout prevent duplicate charges and overselling.</li>
              <li>Offline-first Gate Scanner caches HMAC-signed manifests locally for congested stadiums.</li>
            </ul>
          </div>
        </div>
      )}

      {/* Invite Colleague by Email Drawer */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200">
              <h3 className="text-2xl uppercase">Invite Colleague</h3>
              <button onClick={() => setInviteOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>

            {inviteError && <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold">{inviteError}</div>}

            {inviteResult ? (
              <div className="space-y-4">
                <span className={`th-badge ${inviteResult.sent ? 'th-badge-success' : 'th-badge-blue'}`}>
                  {inviteResult.sent ? 'Invitation Email Sent' : 'One-Time Invite Link Ready'}
                </span>
                <p className="text-xs text-slate-600 leading-relaxed">{inviteResult.note}</p>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500 mb-1">Single-Use Invite Link (72h)</div>
                  <div className="font-mono text-[11px] break-all text-[#0E1A2B]">{inviteResult.url}</div>
                </div>
                <button type="button" onClick={copyInviteUrl} className="th-btn-primary w-full py-2.5 text-xs">
                  {copied ? <><Check className="w-4 h-4" /> Copied to Clipboard</> : <><Copy className="w-4 h-4" /> Copy Invite Link</>}
                </button>
                <button type="button" onClick={() => setInviteResult(null)} className="th-btn-outline w-full py-2.5 text-xs">
                  Invite Another Colleague
                </button>
              </div>
            ) : (
              <form onSubmit={sendInvite} className="space-y-3.5">
                <p className="text-xs text-slate-500">
                  Invite a colleague using their real email address. They will receive a secure 72-hour link to set their own password and join TrackHub.
                </p>
                <div>
                  <label className="th-label">Colleague Email</label>
                  <input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="colleague@gmail.com" className="th-input" required />
                </div>
                <div>
                  <label className="th-label">Full Name (Optional)</label>
                  <input type="text" value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="Jane Nakato" className="th-input" />
                </div>
                <div>
                  <label className="th-label">Assigned Role</label>
                  <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)} className="th-input">
                    {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <button type="submit" disabled={inviteLoading} className="th-btn-navy w-full py-3">
                  {inviteLoading ? 'Creating Invitation…' : 'Send Email Invitation'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Direct Add / Edit User Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200">
              <h3 className="text-2xl uppercase">{editingUserId ? 'Edit Staff / User' : 'Add Staff or User'}</h3>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>
            {error && <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold">{error}</div>}
            <form onSubmit={saveUser} className="space-y-3.5">
              <div><label className="th-label">Full Name</label><input value={fullName} onChange={(e) => setFullName(e.target.value)} className="th-input" required /></div>
              <div><label className="th-label">Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="th-input" required /></div>
              <div><label className="th-label">Phone Number</label><input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+256 772 000000" className="th-input" /></div>
              <div>
                <label className="th-label">Role</label>
                <select value={role} onChange={(e) => setRole(e.target.value)} className="th-input">
                  {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="th-label">{editingUserId ? 'Reset Password (optional, 8+ chars)' : 'Initial Password (8+ chars)'}</label>
                <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="th-input" required={!editingUserId} placeholder={editingUserId ? 'Leave blank to keep existing password' : ''} />
              </div>
              <button type="submit" className="th-btn-primary w-full py-3">{editingUserId ? 'Save Changes' : 'Create Account'}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
