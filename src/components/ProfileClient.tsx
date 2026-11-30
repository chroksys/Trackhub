'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function ProfileClient({
  user,
  athlete,
  clubs,
}: {
  user: { fullName: string; email: string; phoneNumber: string; role: string; createdAt: string; organizationName: string };
  athlete: { gender: string; dateOfBirth: string; clubId: string } | null;
  clubs: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(user.fullName);
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber);
  const [gender, setGender] = useState(athlete?.gender || 'MALE');
  const [dateOfBirth, setDateOfBirth] = useState(athlete?.dateOfBirth || '');
  const [clubId, setClubId] = useState(athlete?.clubId || '');
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, phoneNumber, gender, dateOfBirth, clubId }),
    });
    const data = await res.json();
    setSavingProfile(false);
    setProfileMsg({ ok: res.ok, text: data.message || data.error || 'Updated.' });
    if (res.ok) router.refresh();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg(null);
    if (newPassword !== confirmPassword) {
      setPwdMsg({ ok: false, text: 'New passwords do not match.' });
      return;
    }
    setSavingPwd(true);
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'change_password', currentPassword, newPassword }),
    });
    const data = await res.json();
    setSavingPwd(false);
    setPwdMsg({ ok: res.ok, text: data.message || data.error || 'Updated.' });
    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-6">
        <form onSubmit={saveProfile} className="th-card p-6 space-y-4">
          <h2 className="text-2xl uppercase">Personal Details</h2>
          {profileMsg && (
            <div className={`p-3 rounded-xl text-xs font-semibold ${profileMsg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
              {profileMsg.text}
            </div>
          )}

          <div>
            <label className="th-label">Full Name</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="th-input" required />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="th-label">Email Address</label>
              <input value={user.email} disabled className="th-input bg-slate-50 text-slate-500" />
            </div>
            <div>
              <label className="th-label">Phone Number</label>
              <input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+256 772 000000" className="th-input" />
            </div>
          </div>

          {user.role === 'ATHLETE' && (
            <div className="pt-4 border-t border-slate-100 grid sm:grid-cols-3 gap-4">
              <div>
                <label className="th-label">Date of Birth</label>
                <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="th-input" />
              </div>
              <div>
                <label className="th-label">Gender</label>
                <select value={gender} onChange={(e) => setGender(e.target.value)} className="th-input">
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="th-label">Athletics Club</label>
                <select value={clubId} onChange={(e) => setClubId(e.target.value)} className="th-input">
                  <option value="">Independent</option>
                  {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
          )}

          <button type="submit" disabled={savingProfile} className="th-btn-primary">
            {savingProfile ? 'Saving…' : 'Save Profile Changes'}
          </button>
        </form>

        <form onSubmit={changePassword} className="th-card p-6 space-y-4">
          <h2 className="text-2xl uppercase">Change Password</h2>
          {pwdMsg && (
            <div className={`p-3 rounded-xl text-xs font-semibold ${pwdMsg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
              {pwdMsg.text}
            </div>
          )}
          <div>
            <label className="th-label">Current Password</label>
            <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="th-input" required />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="th-label">New Password (min 8 chars)</label>
              <input type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="th-input" required />
            </div>
            <div>
              <label className="th-label">Confirm New Password</label>
              <input type="password" minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="th-input" required />
            </div>
          </div>
          <button type="submit" disabled={savingPwd} className="th-btn-navy">
            {savingPwd ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-5">
        <div className="th-card p-6 space-y-3 text-sm">
          <h3 className="text-2xl uppercase">Account Summary</h3>
          <div className="flex justify-between py-2 border-b border-slate-100">
            <span className="text-slate-500">Assigned Role</span>
            <span className="th-badge th-badge-blue">{user.role.replace('_', ' ')}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-100">
            <span className="text-slate-500">Organization</span>
            <span className="font-semibold text-[#0E1A2B]">{user.organizationName}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-100">
            <span className="text-slate-500">Member Since</span>
            <span>{user.createdAt}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-slate-500">Status</span>
            <span className="th-badge th-badge-success">Active</span>
          </div>
        </div>
      </div>
    </div>
  );
}
