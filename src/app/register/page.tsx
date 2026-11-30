'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState<'FAN' | 'ATHLETE'>('FAN');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
    router.push('/console');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F3F5F8]">
      <div className="th-card max-w-lg w-full p-8 sm:p-10">
        <Link href="/" className="inline-flex items-center gap-2 mb-5">
          <span className="w-7 h-7 rounded-lg bg-[#F2542D] text-white flex items-center justify-center">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M4 19h16" />
              <path d="M5 15l4-8 4 5 3-4 3 7" />
            </svg>
          </span>
          <span className="font-heading font-extrabold text-xl uppercase text-[#0E1A2B]">TrackHub</span>
        </Link>

        <h1 className="text-3xl uppercase mb-1">Create Account</h1>
        <p className="text-sm text-slate-500 mb-6">Join as a Fan for QR ticketing or as an Athlete to enter official races.</p>

        {error && <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs font-semibold">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="th-label">Full Name</label>
            <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="th-input" required />
          </div>
          <div>
            <label className="th-label">Email Address</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="th-input" required />
          </div>
          <div>
            <label className="th-label">Phone Number (Uganda)</label>
            <input type="text" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+256 772 000000" className="th-input" />
          </div>
          <div>
            <label className="th-label">Account Type</label>
            <select value={role} onChange={(e) => setRole(e.target.value as 'FAN' | 'ATHLETE')} className="th-input">
              <option value="FAN">Fan — Buy QR Tickets &amp; Follow Events</option>
              <option value="ATHLETE">Athlete — Register for Races &amp; Track Results</option>
            </select>
          </div>
          <div>
            <label className="th-label">Password (min 8 chars)</label>
            <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="th-input" required />
          </div>
          <button type="submit" disabled={loading} className="th-btn-primary w-full py-3">
            {loading ? 'Creating Account…' : 'Create Account'}
          </button>
        </form>

        <p className="text-xs text-slate-500 text-center mt-5">
          Already registered? <Link href="/login" className="font-semibold text-[#F2542D]">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
