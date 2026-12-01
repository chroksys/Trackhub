'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const urlToken = searchParams.get('token') || '';

  const [step, setStep] = useState<'request' | 'reset' | 'done'>(urlToken ? 'reset' : 'request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState(urlToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [info, setInfo] = useState(urlToken ? 'Enter your new password below to complete your reset.' : '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (urlToken) {
      setToken(urlToken);
      setStep('reset');
    }
  }, [urlToken]);

  async function requestReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || 'Request failed.');
      return;
    }
    if (data.devResetToken) {
      setToken(data.devResetToken);
      setInfo('Reset token generated (pre-filled below for local dev).');
    } else {
      setInfo(data.message);
    }
    setStep('reset');
  }

  async function completeReset(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, newPassword }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || 'Could not reset password.');
      return;
    }
    setStep('done');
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
        <span className="font-heading font-bold text-xl uppercase text-[#0E1A2B]">TrackHub</span>
      </Link>

      <h1 className="text-3xl uppercase mb-1">Reset Password</h1>
      <p className="text-sm text-slate-500 mb-6">Recover access to your TrackHub account securely.</p>

      {error && <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold">{error}</div>}
      {info && <div className="mb-4 p-3 rounded-xl bg-blue-50 text-blue-800 text-xs font-medium">{info}</div>}

      {step === 'request' && (
        <form onSubmit={requestReset} className="space-y-4">
          <div>
            <label className="th-label">Registered Email Address</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="th-input" placeholder="you@example.com" required />
          </div>
          <button type="submit" disabled={loading} className="th-btn-primary w-full py-3">
            {loading ? 'Sending Reset Link…' : 'Send Reset Email'}
          </button>
        </form>
      )}

      {step === 'reset' && (
        <form onSubmit={completeReset} className="space-y-4">
          <div>
            <label className="th-label">Reset Code</label>
            <input type="text" value={token} onChange={(e) => setToken(e.target.value)} className="th-input font-mono text-xs" required />
          </div>
          <div>
            <label className="th-label">New Password (min 8 chars)</label>
            <input type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="th-input" required />
          </div>
          <div>
            <label className="th-label">Confirm New Password</label>
            <input type="password" minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="th-input" required />
          </div>
          <button type="submit" disabled={loading} className="th-btn-primary w-full py-3">
            {loading ? 'Updating Password…' : 'Update Password'}
          </button>
        </form>
      )}

      {step === 'done' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            Your password has been updated. You can now sign in with your new credentials.
          </div>
          <Link href="/login" className="th-btn-primary w-full py-3">Return to Sign In</Link>
        </div>
      )}

      <p className="text-xs text-slate-500 text-center mt-6">
        Remembered your password? <Link href="/login" className="font-semibold text-[#F2542D]">Back to Sign In</Link>
      </p>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F3F5F8]">
      <Suspense fallback={<div className="th-card p-8 text-sm text-slate-500">Loading password reset…</div>}>
        <ForgotPasswordForm />
      </Suspense>
    </div>
  );
}
