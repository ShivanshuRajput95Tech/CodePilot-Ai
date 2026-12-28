import { useState } from 'react';
import { Download, KeyRound, ShieldAlert, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';

export function ProfileView({ user, token, supabase, notify }) {
  const [fullName, setFullName] = useState(user.user_metadata?.full_name || '');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function saveName(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    const { error } = await supabase.auth.updateUser({ data: { full_name: fullName } });
    setBusy(false);
    setMessage(error ? error.message : 'Profile updated.');
  }

  async function changePassword(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    if (error) setMessage(error.message);
    else { setNewPassword(''); setMessage('Password changed.'); }
  }

  async function resendVerification() {
    setMessage('');
    const { error } = await supabase.auth.resend({ type: 'signup', email: user.email });
    setMessage(error ? error.message : 'Verification email sent.');
  }

  async function exportData() {
    try {
      const data = await apiRequest('/api/account/export', token);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'codepilot-account-export.json'; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { notify?.(e.message); }
  }

  async function deleteAccount() {
    if (!window.confirm('Permanently delete your account and all reviews? This cannot be undone.')) return;
    try { await apiRequest('/api/account', token, { method: 'DELETE' }); await supabase.auth.signOut(); }
    catch (e) { notify?.(e.message); }
  }

  return <section className="panel profile-panel">
    <div className="panel-head"><div className="panel-title"><div className="panel-icon"><KeyRound size={16} /></div><div><b>Profile settings</b><small>Manage your account and data</small></div></div></div>
    <div className="profile-form">
      {!user.email_confirmed_at && <div className="notice">Your email is not verified. <button className="link-btn" onClick={resendVerification}>Resend confirmation</button></div>}
      <form onSubmit={saveName} className="profile-inline"><label>Full name<input value={fullName} onChange={e => setFullName(e.target.value)} /></label>
        <label>Email<input value={user.email} disabled /></label><button className="primary small" disabled={busy}>Save profile</button></form>
      <form onSubmit={changePassword} className="profile-inline"><label>New password<input type="password" minLength="6" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 6 characters" /></label>
        <button className="secondary-btn" disabled={busy}>Change password</button></form>
      {message && <div className="notice">{message}</div>}
      <div className="profile-security"><ShieldAlert size={18} /><div><b>Your data</b><p>Export everything we store for your account, or delete your account and all associated reviews, findings, tags, and projects permanently.</p>
        <div className="result-actions" style={{ marginTop: 12 }}><button className="secondary-btn" onClick={exportData}><Download size={14} /> Export my data</button>
          <button className="danger-btn" onClick={deleteAccount}><Trash2 size={14} /> Delete account</button></div></div></div>
    </div>
  </section>;
}
