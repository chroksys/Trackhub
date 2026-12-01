'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

interface InviteDetails {
  email: string;
  fullName: string;
  role: string;
  invitedByName: string;
}

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [invite, setInvite] = useState<InviteDetails | null>(null);
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [inviteError, setInviteError] = useState('');

  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setInviteError('Missing invitation token.');
      setLoadingInvite(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/users/invite?token=${encodeURIComponent(token)}`);
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.valid) {
          setInvite(data);
          setFullName(data.fullName || '');
        } else {
          setInviteError(data.error || 'This invitation link is invalid or has expired.');
        }
      } catch {
        if (!active) return;
        setInviteError('Network error while checking your invitation.');
      } finally {
        if (active) setLoadingInvite(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError('');
    if (password !== confirmPassword) {
      setSubmitError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/users/accept-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, fullName, phoneNumber, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Could not activate account.');
        return;
      }
      router.push('/console');
      router.refresh();
    } catch {
      setSubmitError('Network error while activating account.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="th-card max-w-md w-full p-8">
      <Link href="/" className="inline-flex items-center gap-2 mb-6">
        <span className="w-7 h-7 rounded-lg bg-[#F2542D] text-white flex items-center justify-center">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M4 19h16" />
            <path d="M5 15l4-8 4 5 3-4 3 7" />
          </svg>
        </span>
        <span className="font-heading font-semibold text-xl text-[#0E1A2B]">TrackHub</span>
      </Link>

      {loadingInvite ? (
        <p className="text-sm text-slate-500">Checking your invitation…</p>
      ) : inviteError || !invite ? (
        <div className="space-y-4">
          <h1 className="text-2xl">Invitation Unavailable</h1>
          <p className="text-sm text-red-600">{inviteError}</p>
          <p className="text-xs text-slate-500">Ask your TrackHub Administrator to send you a fresh invite link.</p>
          <Link href="/login" className="th-btn-navy w-full py-2.5 text-xs">Go to Sign In</Link>
        </div>
      ) : (
        <div>
          <span className="th-badge th-badge-blue mb-2">{invite.role.replace('_', ' ')} Invitation</span>
          <h1 className="text-2xl mb-1">Join TrackHub Team</h1>
          <p className="text-xs text-slate-500 mb-5">
            Invited by <strong>{invite.invitedByName}</strong> for <strong>{invite.email}</strong>. Set your password below to activate your account.
          </p>

          {submitError && <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold">{submitError}</div>}

          <form onSubmit={handleAccept} className="space-y-3.5">
            <div>
              <label className="th-label">Email Address</label>
              <input type="email" value={invite.email} disabled className="th-input bg-slate-100 text-slate-500" />
            </div>
            <div>
              <label className="th-label">Full Name</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="th-input" required />
            </div>
            <div>
              <label className="th-label">Phone Number (Optional)</label>
              <input type="text" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+256 772 000000" className="th-input" />
            </div>
            <div>
              <label className="th-label">Create Password (min 8 chars)</label>
              <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="th-input" required />
            </div>
            <div>
              <label className="th-label">Confirm Password</label>
              <input type="password" minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="th-input" required />
            </div>
            <button type="submit" disabled={submitting} className="th-btn-primary w-full py-3">
              {submitting ? 'Activating Account…' : 'Activate Account & Sign In'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F7F8FA]">
      <Suspense fallback={<div className="th-card p-8 text-sm text-slate-500">Loading invitation…</div>}>
        <AcceptInviteContent />
      </Suspense>
    </div>
  );
}
