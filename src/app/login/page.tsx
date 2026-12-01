'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendMsg, setResendMsg] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setNeedsVerification(false);
    setResendMsg('');
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || 'Invalid credentials.');
      if (data.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
      }
      return;
    }
    router.push('/console');
    router.refresh();
  }

  async function handleResendVerification() {
    setResendMsg('');
    const res = await fetch('/api/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    setResendMsg(data.message || data.error || 'Verification email sent.');
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F3F5F8]">
      <div className="th-card overflow-hidden max-w-4xl w-full grid md:grid-cols-12">
        <div className="hidden md:block md:col-span-5 relative bg-[#0E1A2B]">
          <img src="/images/pexels-runffwpu-6504853.webp" alt="Sprinters in starting blocks" className="w-full h-full object-cover opacity-80" />
          <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-[#0E1A2B] via-[#0E1A2B]/80 to-transparent text-white">
            <h2 className="text-3xl uppercase text-white mb-1">TrackHub Console</h2>
            <p className="text-xs text-slate-300">Unified sign-in for Administrators, Organizers, Athletes, Fans, Referees, and Gate Staff.</p>
          </div>
        </div>

        <div className="md:col-span-7 p-8 sm:p-10">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <span className="w-7 h-7 rounded-lg bg-[#F2542D] text-white flex items-center justify-center">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M4 19h16" />
                <path d="M5 15l4-8 4 5 3-4 3 7" />
              </svg>
            </span>
            <span className="font-heading font-extrabold text-xl uppercase text-[#0E1A2B]">TrackHub</span>
          </Link>

          <h1 className="text-3xl uppercase mb-1">Sign In</h1>
          <p className="text-sm text-slate-500 mb-6">Enter your registered email and password to open your role workspace.</p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold space-y-2">
              <div>{error}</div>
              {needsVerification && (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  className="underline font-bold text-[#0E1A2B] hover:text-[#F2542D]"
                >
                  Resend verification email
                </button>
              )}
              {resendMsg && <div className="text-emerald-700 font-medium">{resendMsg}</div>}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="th-label">Email Address</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="th-input" placeholder="you@example.com" required />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="th-label mb-0">Password</label>
                <Link href="/forgot-password" className="text-xs font-semibold text-[#F2542D] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="th-input" placeholder="••••••••" required />
            </div>
            <button type="submit" disabled={loading} className="th-btn-primary w-full py-3">
              {loading ? 'Signing In…' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Staff &amp; Organizers join via email invitation from an Administrator under <strong>Users &amp; Settings</strong>. Fans &amp; Athletes can self-register below.
          </div>

          <p className="text-xs text-slate-500 text-center mt-5">
            New Fan or Athlete? <Link href="/register" className="font-semibold text-[#F2542D]">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
