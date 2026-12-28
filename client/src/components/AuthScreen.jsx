import { useState } from 'react';
import {
  ArrowLeft, ArrowRight, Code2, Eye, EyeOff, Lock, Mail, ShieldCheck,
  Sparkles, UserRound
} from 'lucide-react';
import { supabase } from '../lib/supabase';

export function AuthScreen({ recovery = false, onPasswordUpdated }) {
  const [mode, setMode] = useState(recovery ? 'new-password' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const isAuthMode = mode === 'login' || mode === 'signup';
  const title = mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Choose a new password';
  const subtitle = mode === 'login' ? 'Sign in to continue reviewing your code with Gemini.'
    : mode === 'signup' ? 'Start catching bugs, security issues, and improvements faster.'
      : mode === 'forgot' ? 'Enter your email and we will send you a reset link.'
        : 'Set a new password to secure your account.';
  const action = mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Update password';

  function switchMode(next) { setMode(next); setFeedback(null); }

  async function submit(e) {
    e.preventDefault(); setBusy(true); setFeedback(null);
    if (!supabase) { setFeedback({ text: 'Add your Supabase URL and anon key to client/.env, then restart Vite.', type: 'error' }); setBusy(false); return; }
    let result;
    if (mode === 'forgot') result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    else if (mode === 'new-password') result = await supabase.auth.updateUser({ password: newPassword });
    else if (mode === 'signup') result = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
    else result = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) setFeedback({ text: result.error.message, type: 'error' });
    else if (mode === 'signup' && !result.data.session) setFeedback({ text: 'Account created. Check your email to confirm, then sign in.', type: 'success' });
    else if (mode === 'forgot') setFeedback({ text: 'If an account exists for that email, a password-reset link has been sent.', type: 'success' });
    else if (mode === 'new-password') { setFeedback({ text: 'Password updated. You can now continue.', type: 'success' }); onPasswordUpdated?.(); }
  }

  return <div className="auth-wrap">
    <div className="au">
      <div className="au-brand">
        <div className="au-logo"><div className="au-logo-mark"><Code2 size={21} /></div><span>codepilot<span>.ai</span></span></div>
        <div className="au-brand-copy">
          <p className="au-eyebrow"><Sparkles size={12} style={{ verticalAlign: -2, marginRight: 6 }} /> AI-POWERED DEVELOPER TOOL</p>
          <h1>Review smarter.<br /><em>Ship cleaner code.</em></h1>
          <p>Paste a function or a whole project. Get clear findings, practical fixes, and a quality score in seconds.</p>
          <div className="au-features">
            <div className="au-feature"><span className="au-feature-icon"><ShieldCheck size={15} /></span> Bugs, security, and performance checks</div>
            <div className="au-feature"><span className="au-feature-icon"><Code2 size={15} /></span> One-click suggested fixes with diffs</div>
            <div className="au-feature"><span className="au-feature-icon"><Sparkles size={15} /></span> Full project context and review history</div>
          </div>
        </div>
        <div className="au-preview">
          <div className="au-preview-head"><span>auth.ts</span><span className="rv-chip mint">Score 92</span></div>
          <code>
            <span className="k">export async function</span> <span className="f">login</span>(email: string, password: string) {'{'}<br />
            {'  '}<span className="k">const</span> session = <span className="k">await</span> auth.<span className="f">signIn</span>({'{'} email, password {'}'});<br />
            {'  '}<span className="c">// Tokens stay server-side, never logged.</span><br />
            {'  '}<span className="k">return</span> session;<br />
            {'}'}
          </code>
          <div className="au-flag">✦ 1 suggestion · Add rate limiting on repeated failed attempts</div>
        </div>
      </div>

      <div className="auth-card au-card">
        <div className="au-mobile-brand"><div className="au-logo-mark" style={{ width: 32, height: 32, borderRadius: 9 }}><Code2 size={17} /></div><span>codepilot<span>.ai</span></span></div>
        {isAuthMode && <div className="au-tabs">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>Sign in</button>
          <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => switchMode('signup')}>Create account</button>
        </div>}
        {!isAuthMode && <button type="button" className="au-back" onClick={() => switchMode('login')}><ArrowLeft size={15} /> Back to sign in</button>}
        <h2 className="au-title">{title}</h2>
        <p className="au-subtitle">{subtitle}</p>

        <form onSubmit={submit} className="au-form">
          {mode === 'signup' && <div className="au-field"><label>Full name</label>
            <div className="au-input-wrap"><UserRound size={16} />
              <input className="au-input" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required /></div></div>}
          {mode !== 'new-password' && <div className="au-field"><label>Email address</label>
            <div className="au-input-wrap"><Mail size={16} />
              <input className="au-input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></div></div>}
          {mode === 'new-password'
            ? <div className="au-field"><label>New password</label>
              <div className="au-input-wrap"><Lock size={16} />
                <input className={`au-input ${showPassword ? 'has-toggle' : ''}`} type={showPassword ? 'text' : 'password'} minLength="6" autoComplete="new-password"
                  value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 6 characters" required />
                <button type="button" className="au-eye" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></div>
            : mode !== 'forgot' && <div className="au-field"><label>Password</label>
              <div className="au-input-wrap"><Lock size={16} />
                <input className={`au-input ${showPassword ? 'has-toggle' : ''}`} type={showPassword ? 'text' : 'password'} minLength="6"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)}
                  placeholder="At least 6 characters" required />
                <button type="button" className="au-eye" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></div>}
          {feedback && <div className={`au-notice ${feedback.type || 'error'}`}>{feedback.text}</div>}
          <button className="au-submit" type="submit" disabled={busy}>
            {busy ? <><span className="button-spinner" /> Please wait...</> : <>{action} <ArrowRight size={16} /></>}
          </button>
        </form>

        {mode === 'login' && <p className="au-switch">
          New to CodePilot? <button type="button" onClick={() => switchMode('signup')}>Create account</button>
          <button type="button" className="block" onClick={() => switchMode('forgot')}>Forgot password?</button>
        </p>}
        {mode === 'signup' && <p className="au-switch">Already have an account? <button type="button" onClick={() => switchMode('login')}>Sign in</button></p>}
        <div className="au-foot"><ShieldCheck size={14} /> Secured with Supabase Authentication</div>
      </div>
    </div>
  </div>;
}
