import { useState } from 'react';
import { ArrowRight, Code2, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

// Authentication screen: sign-in, sign-up, forgot password, and password recovery.
export function AuthScreen({ recovery = false, onPasswordUpdated }) {
  const [mode, setMode] = useState(recovery ? 'new-password' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    if (!supabase) { setMessage('Add your Supabase URL and anon key to client/.env, then restart Vite.'); setBusy(false); return; }
    let result;
    if (mode === 'forgot') result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    else if (mode === 'new-password') result = await supabase.auth.updateUser({ password: newPassword });
    else if (mode === 'signup') result = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
    else result = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else if (mode === 'signup' && !result.data.session) setMessage('Account created. Check your email to confirm, then sign in.');
    else if (mode === 'forgot') setMessage('If an account exists for that email, a password-reset link has been sent.');
    else if (mode === 'new-password') { setMessage('Password updated. You can now continue.'); onPasswordUpdated?.(); }
  }

  const title = mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Choose a new password';
  const action = mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Update password';

  return <div className="auth-wrap"><div className="auth-card">
    <div className="brand-mark"><Code2 size={22} /></div>
    <p className="eyebrow">AI-POWERED DEVELOPER TOOL</p>
    <h1>{title}</h1>
    <p className="muted">Review smarter. Ship cleaner code.</p>
    <form onSubmit={submit} className="auth-form">
      {mode === 'signup' && <label>Full name<input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required /></label>}
      {mode !== 'new-password' && <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></label>}
      {mode === 'new-password'
        ? <label>New password<input type="password" minLength="6" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 6 characters" required /></label>
        : !['forgot'].includes(mode) && <label>Password<input type="password" minLength="6" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" required /></label>}
      {message && <div className="notice">{message}</div>}
      <button className="primary full" disabled={busy}>{busy ? 'Please wait...' : action} <ArrowRight size={16} /></button>
    </form>
    <p className="switch-auth">{mode === 'login'
      ? <>New to CodePilot? <button onClick={() => { setMode('signup'); setMessage(''); }}>Create account</button><br /><button onClick={() => { setMode('forgot'); setMessage(''); }}>Forgot password?</button></>
      : <button onClick={() => { setMode('login'); setMessage(''); }}>Back to sign in</button>}</p>
    <div className="auth-foot"><ShieldCheck size={14} /> Secured with Supabase Authentication</div>
  </div></div>;
}
