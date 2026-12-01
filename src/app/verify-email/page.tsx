'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(token ? 'Verifying your email address…' : 'Missing verification token.');
  const [resendEmail, setResendEmail] = useState('');
  const [resendStatus, setResendStatus] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.ok) {
          setStatus('success');
          setMessage(data.message || 'Email verified! Redirecting to your console…');
          setTimeout(() => {
            router.push('/console');
            router.refresh();
          }, 1200);
        } else {
          setStatus('error');
          setMessage(data.error || 'Verification link is invalid or expired.');
        }
      } catch {
        if (!active) return;
        setStatus('error');
        setMessage('Network error while verifying your email.');
      }
    })();
    return () => {
      active = false;
    };
  }, [token, router]);

  async function handleResend(e: React.FormEvent) {
    e.preventDefault();
    setResendStatus('');
    const res = await fetch('/api/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: resendEmail }),
    });
    const data = await res.json();
    setResendStatus(data.message || data.error || 'Done.');
  }

  return (
    <div className="th-card max-w-md w-full p-8 text-center">
      <Link href="/" className="inline-flex items-center gap-2 mb-6">
        <span className="w-7 h-7 rounded-lg bg-[#F2542D] text-white flex items-center justify-center">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M4 19h16" />
            <path d="M5 15l4-8 4 5 3-4 3 7" />
          </svg>
        </span>
        <span className="font-heading font-semibold text-xl text-[#0E1A2B]">TrackHub</span>
      </Link>

      <h1 className="text-2xl mb-2">
        {status === 'verifying' ? 'Verifying Email' : status === 'success' ? 'Email Verified' : 'Verification Issue'}
      </h1>
      <p className={`text-sm mb-6 ${status === 'error' ? 'text-red-600' : 'text-slate-600'}`}>{message}</p>

      {status === 'success' && (
        <Link href="/console" className="th-btn-primary w-full py-3">
          Open TrackHub Console
        </Link>
      )}

      {status === 'error' && (
        <form onSubmit={handleResend} className="space-y-3 text-left mt-4 pt-4 border-t border-slate-200">
          <label className="th-label">Need a new verification link?</label>
          <input
            type="email"
            value={resendEmail}
            onChange={(e) => setResendEmail(e.target.value)}
            placeholder="you@example.com"
            className="th-input"
            required
          />
          <button type="submit" className="th-btn-navy w-full py-2.5 text-xs">
            Resend Verification Email
          </button>
          {resendStatus && <p className="text-xs text-slate-600 mt-1">{resendStatus}</p>}
        </form>
      )}

      <p className="text-xs text-slate-500 mt-6">
        <Link href="/login" className="font-semibold text-[#F2542D]">Back to Sign In</Link>
      </p>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F7F8FA]">
      <Suspense fallback={<div className="th-card p-8 text-sm text-slate-500">Loading verification…</div>}>
        <VerifyEmailContent />
      </Suspense>
    </div>
  );
}
