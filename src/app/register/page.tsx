'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = searchParams.get('role')?.toUpperCase() === 'ATHLETE' ? 'ATHLETE' : 'FAN';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState<'FAN' | 'ATHLETE'>(initialRole);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [verificationMsg, setVerificationMsg] = useState('');
  const [resendInfo, setResendInfo] = useState('');

  useEffect(() => {
    const param = searchParams.get('role')?.toUpperCase();
    if (param === 'ATHLETE' || param === 'FAN') {
      setRole(param);
    }
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, email, phoneNumber, role, password }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || 'Registration failed.');
      return;
    }
    if (data.requiresVerification) {
      setVerificationMsg(data.message || `We sent a verification link to ${email}.`);
      return;
    }
    router.push('/console');
    router.refresh();
  }

  async function handleResend() {
    setResendInfo('');
    const res = await fetch('/api/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    setResendInfo(data.message || data.error || 'Verification email requested.');
  }

  return (
    <div className="th-card max-w-lg w-full p-8 sm:p-10">
      <Link href="/" className="inline-flex items-center gap-2 mb-5">
        <span className="w-7 h-7 rounded-lg bg-[#F2542D] text-white flex items-center justify-center">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M4 19h16" />
            <path d="M5 15l4-8 4 5 3-4 3 7" />
          </svg>
        </span>
        <span className="font-heading font-semibold text-xl text-[#0E1A2B]">TrackHub</span>
      </Link>

      {verificationMsg ? (
        <div className="space-y-4">
          <span className="th-badge th-badge-success">Check Your Inbox</span>
          <h1 className="text-2xl">Verify Your Email Address</h1>
          <p className="text-sm text-slate-600 leading-relaxed">{verificationMsg}</p>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Didn&apos;t receive the email? Check your spam folder or request a fresh link below.
          </div>
          <button type="button" onClick={handleResend} className="th-btn-navy w-full py-2.5 text-xs">
            Resend Verification Email
          </button>
          {resendInfo && <p className="text-xs text-emerald-700 font-medium">{resendInfo}</p>}
          <Link href="/login" className="th-btn-outline w-full py-2.5 text-xs">
            Go to Sign In
          </Link>
        </div>
      ) : (
        <>
          <h1 className="text-3xl mb-1">{role === 'ATHLETE' ? 'Athlete Sign Up' : 'Fan Sign Up'}</h1>
          <p className="text-sm text-slate-500 mb-6">
            {role === 'ATHLETE'
              ? 'Create your athlete profile with your real email to register for races, receive bib numbers, and track personal bests.'
              : 'Create your fan wallet with your real email to purchase UGX QR tickets and follow official Ugandan athletics results.'}
          </p>

          {error && <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold">{error}</div>}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-slate-100">
              <button
                type="button"
                onClick={() => setRole('ATHLETE')}
                className={`py-2 rounded-full text-xs font-semibold transition-all ${role === 'ATHLETE' ? 'bg-[#0E1A2B] text-white shadow-sm' : 'text-slate-600'}`}
              >
                Athlete Account
              </button>
              <button
                type="button"
                onClick={() => setRole('FAN')}
                className={`py-2 rounded-full text-xs font-semibold transition-all ${role === 'FAN' ? 'bg-[#F2542D] text-white shadow-sm' : 'text-slate-600'}`}
              >
                Fan Account
              </button>
            </div>

            <div>
              <label className="th-label">Full Name</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="th-input" required />
            </div>
            <div>
              <label className="th-label">Email Address</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" className="th-input" required />
            </div>
            <div>
              <label className="th-label">Phone Number (Uganda)</label>
              <input type="text" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+256 772 000000" className="th-input" />
            </div>
            <div>
              <label className="th-label">Password (min 8 chars)</label>
              <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="th-input" required />
            </div>
            <button type="submit" disabled={loading} className="th-btn-primary w-full py-3">
              {loading ? 'Creating Account…' : role === 'ATHLETE' ? 'Create Athlete Account' : 'Create Fan Account'}
            </button>
          </form>

          <p className="text-xs text-slate-500 text-center mt-5">
            Already registered? <Link href="/login" className="font-semibold text-[#F2542D]">Sign in</Link>
          </p>
        </>
      )}
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F7F8FA]">
      <Suspense fallback={<div className="th-card p-8 text-sm text-slate-500">Loading registration…</div>}>
        <RegisterForm />
      </Suspense>
    </div>
  );
}
