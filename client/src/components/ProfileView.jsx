import { useState } from 'react';
import {
  AlertCircle, CheckCircle2, Download, KeyRound, Mail, MailCheck, ShieldAlert,
  ShieldCheck, Trash2, UserRound
} from 'lucide-react';
import { apiRequest } from '../lib/api';

export function ProfileView({ user, token, supabase, notify }) {
  const [fullName, setFullName] = useState(user.user_metadata?.full_name || '');
  const [newPassword, setNewPassword] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const verified = Boolean(user.email_confirmed_at);
  const displayName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Developer';

  function show(message, isError = false) { setFeedback({ message, isError }); }

  async function saveName(e) {
    e.preventDefault(); setBusy(true); setFeedback(null);
    const { error } = await supabase.auth.updateUser({ data: { full_name: fullName.trim() } });
    setBusy(false);
    show(error ? error.message : 'Profile updated successfully.', Boolean(error));
  }

  async function changePassword(e) {
    e.preventDefault(); setBusy(true); setFeedback(null);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    if (error) show(error.message, true);
    else { setNewPassword(''); show('Password changed successfully.'); }
  }

  async function resendVerification() {
    setFeedback(null);
    const { error } = await supabase.auth.resend({ type: 'signup', email: user.email });
    show(error ? error.message : 'Confirmation email sent.', Boolean(error));
  }

  async function exportData() {
    try {
      const data = await apiRequest('/api/account/export', token);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'codepilot-account-export.json'; a.click();
      URL.revokeObjectURL(url);
      show('Account data exported.');
    } catch (e) { notify?.(e.message); }
  }

  async function deleteAccount() {
    if (!window.confirm('Permanently delete your account and all reviews? This cannot be undone.')) return;
    try { await apiRequest('/api/account', token, { method: 'DELETE' }); await supabase.auth.signOut(); }
    catch (e) { notify?.(e.message); }
  }

  return <div className="pfv">
    <div className="pfv-hero">
      <div className="pfv-avatar">{(user.email || 'U')[0].toUpperCase()}</div>
      <div className="pfv-hero-info">
        <div className="pfv-hero-name"><b>{displayName}</b>
          {verified
            ? <span className="pfv-verified"><CheckCircle2 size={12} /> Verified</span>
            : <span className="pfv-unverified"><AlertCircle size={12} /> Email not verified</span>}
        </div>
        <div className="pfv-hero-email"><Mail size={14} /> {user.email}</div>
      </div>
      <div className="pfv-hero-stats">
        <span className="rv-chip mono">Joined {user.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}</span>
        <span className="rv-chip mint"><ShieldCheck size={13} /> Supabase Auth</span>
      </div>
    </div>

    {!verified && <div className="pfv-notice error">
      <AlertCircle size={16} /> Please confirm your email address to secure your account.
      <button onClick={resendVerification}>Resend confirmation</button>
    </div>}
    {feedback && <div className={`pfv-notice ${feedback.isError ? 'error' : ''}`}>
      {feedback.isError ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />} {feedback.message}
    </div>}

    <div className="pfv-grid">
      <div className="rv-panel pfv-card">
        <div className="pfv-card-head"><div className="pfv-card-icon"><UserRound size={17} /></div>
          <div><b>Personal information</b><small>Update the name shown across your workspace.</small></div></div>
        <form className="pfv-form" onSubmit={saveName}>
          <div className="pfv-form-row">
            <div className="pfv-field"><label>Full name</label>
              <input className="pfv-input" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your name" /></div>
            <div className="pfv-field"><label>Email address</label>
              <input className="pfv-input" value={user.email || ''} disabled /></div>
          </div>
          <button className="rv-btn primary" type="submit" disabled={busy}>Save profile</button>
        </form>
      </div>

      <div className="rv-panel pfv-card">
        <div className="pfv-card-head"><div className="pfv-card-icon mint"><KeyRound size={17} /></div>
          <div><b>Security</b><small>Keep your password strong and up to date.</small></div></div>
        <form className="pfv-form" onSubmit={changePassword}>
          <div className="pfv-field"><label>New password</label>
            <input className="pfv-input" type="password" minLength="6" value={newPassword}
              onChange={e => setNewPassword(e.target.value)} placeholder="At least 6 characters" /></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button className="rv-btn" type="submit" disabled={busy || newPassword.length < 6}>Change password</button>
            <span style={{ color: 'var(--cp-text-3)', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <MailCheck size={13} /> Forgot password? Use “Forgot password?” on sign in.
            </span>
          </div>
        </form>
      </div>

      <div className="rv-panel pfv-card wide">
        <div className="pfv-card-head"><div className="pfv-card-icon coral"><ShieldAlert size={17} /></div>
          <div><b>Data & privacy</b><small>You own your code and review history.</small></div></div>
        <div className="pfv-danger">
          <div className="pfv-danger-text"><b>Export or delete your data</b>
            <p>Download a JSON copy of your profile, projects, reviews, findings, and comments, or permanently delete your account and all associated data.</p></div>
          <div className="pfv-danger-actions">
            <button className="rv-btn" onClick={exportData}><Download size={14} /> Export my data</button>
            <button className="rv-btn danger" onClick={deleteAccount}><Trash2 size={14} /> Delete account</button>
          </div>
        </div>
      </div>
    </div>
  </div>;
}
