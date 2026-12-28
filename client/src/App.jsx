import { useEffect, useMemo, useState } from 'react';
import Editor from '@monaco-editor/react';
import { supabase } from './lib/supabase';
import { apiRequest } from './lib/api';
import { Activity, AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, Clock3, Code2, FileCode2, FileUp, FolderKanban, Gauge, History, KeyRound, LogOut, Menu, Moon, Search, ShieldCheck, Sparkles, Trash2, X, Zap } from 'lucide-react';

// Languages available in the editor/review dropdown.
const languages = ['javascript','typescript','python','java','cpp','c','go','rust','html','css','sql'];
// Default sample code shown in the editor when the app first loads.
const starterCode = `function calculateTotal(items) {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    total = total + items[i].price;
  }
  console.log("Total:", total);
  return total;
}

const users = ["Aarav", "Diya", "Kabir"];
console.log(calculateTotal([{ price: 100 }, { price: 250 }]));`;

// Authentication screen handles sign-in, sign-up, forgot-password, and recovery-password flows.
function AuthScreen({ recovery = false, onPasswordUpdated }) {
  // "mode" decides which auth form/action to show.
  const [mode, setMode] = useState(recovery ? 'new-password' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  // UI state for request progress and feedback messages.
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  // Submit handler routes to the correct Supabase auth action based on current mode.
  async function submit(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    if (!supabase) { setMessage('Add your Supabase URL and anon key to client/.env, then restart Vite.'); setBusy(false); return; }
    let result;
    if (mode === 'forgot') {
      // Sends a password reset email with a redirect back to this app.
      result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    } else if (mode === 'new-password') {
      // Updates password after the user opens the recovery link.
      result = await supabase.auth.updateUser({ password: newPassword });
    } else if (mode === 'signup') {
      // Creates an account and stores full name in user metadata.
      result = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
    } else {
      // Default: sign in with email/password.
      result = await supabase.auth.signInWithPassword({ email, password });
    }
    setBusy(false);

    // Show friendly feedback based on the outcome/mode.
    if (result.error) setMessage(result.error.message);
    else if (mode === 'signup' && !result.data.session) setMessage('Account created. Check your email to confirm, then sign in.');
    else if (mode === 'forgot') setMessage('If an account exists for that email, a password-reset link has been sent.');
    else if (mode === 'new-password') { setMessage('Password updated. You can now continue.'); onPasswordUpdated?.(); }
  }
  return <div className="auth-wrap"><div className="auth-card"><div className="brand-mark"><Code2 size={22}/></div><p className="eyebrow">AI-POWERED DEVELOPER TOOL</p><h1>{mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Choose a new password'}</h1><p className="muted">Review smarter. Ship cleaner code.</p><form onSubmit={submit} className="auth-form">
    {mode === 'signup' && <label>Full name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" required/></label>}
    {mode !== 'new-password' && <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/></label>}
    {mode === 'new-password' ? <label>New password<input type="password" minLength="6" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="At least 6 characters" required/></label> : !['forgot'].includes(mode) && <label>Password<input type="password" minLength="6" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" required/></label>}
    {message && <div className="notice">{message}</div>}
    <button className="primary full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Update password'} <ArrowRight size={16}/></button>
  </form><p className="switch-auth">{mode === 'login' ? <>New to CodePilot? <button onClick={()=>{setMode('signup');setMessage('')}}>Create account</button><br/><button onClick={()=>{setMode('forgot');setMessage('')}}>Forgot password?</button></> : <button onClick={()=>{setMode('login');setMessage('')}}>Back to sign in</button>}</p><div className="auth-foot"><ShieldCheck size={14}/> Secured with Supabase Authentication</div></div></div>;
}

function App() {
  // Auth/session state.
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  // Main navigation and editor state.
  const [page, setPage] = useState('review');
  const [code, setCode] = useState(starterCode);
  const [language, setLanguage] = useState('javascript');
  const [fileName, setFileName] = useState('example.js');
  const [projectFiles, setProjectFiles] = useState([]);

  // Review result/history and UI state.
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [historyLanguage, setHistoryLanguage] = useState('all');
  const [historySeverity, setHistorySeverity] = useState('all');
  const [mobileNav, setMobileNav] = useState(false);
  const [activeTab, setActiveTab] = useState('findings');
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [copied, setCopied] = useState(false);

  // Profile page state.
  const [profileName, setProfileName] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);

  // On load, restore any existing Supabase session and listen for auth changes.
  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    supabase.auth.getSession().then(({data})=>{setSession(data.session);setAuthReady(true)});
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event,next)=>{setSession(next); if(event==='PASSWORD_RECOVERY') setPasswordRecovery(true);});
    return ()=>subscription.unsubscribe();
  }, []);

  // Load the signed-in user's saved review history from the backend.
  async function loadHistory() {
    if (!session?.access_token) return;
    try { const data = await apiRequest('/api/reviews', session.access_token); setHistory(data.reviews || []); }
    catch (e) { setError(e.message); }
  }
  // When a session becomes available, prefill profile name and refresh history.
  useEffect(()=>{ if(session) { setProfileName(session.user?.user_metadata?.full_name || ''); loadHistory(); } },[session?.access_token]);

  // Submit the currently edited single file/snippet for review.
  async function reviewCode() {
    if (!code.trim()) { setError('Paste some code or upload a file first.'); return; }
    if (!session?.access_token) return;
    setBusy(true); setError(''); setResult(null);
    try {
      const data = await apiRequest('/api/reviews', session.access_token, {method:'POST',body:JSON.stringify({code,language,fileName})});
      setResult(data.review); setPage('review'); if (data.warning) setError(data.warning); await loadHistory();
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }

  // Submit the selected project files as one multi-file review request.
  async function reviewProject() {
    // Sync the currently open editor tab back into the projectFiles array before sending.
    const files = projectFiles.map(file => file.fileName === fileName ? { ...file, code } : file);
    if (files.length < 2) { setError('Add at least two files to run a project review.'); return; }
    if (files.reduce((sum, file) => sum + file.code.length, 0) > 60000) { setError('Combined project source must be 60 KB or less.'); return; }
    setBusy(true); setError(''); setResult(null);
    try {
      const data = await apiRequest('/api/reviews/project', session.access_token, { method: 'POST', body: JSON.stringify({ files }) });
      setResult(data.review); setPage('review'); if (data.warning) setError(data.warning); await loadHistory();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  // Load multiple local files into the project-review file list.
  async function uploadProjectFiles(fileList) {
    const selected = Array.from(fileList || []);
    if (!selected.length) return;
    const allowed = /\.(js|jsx|ts|tsx|py|java|cpp|c|go|rs|html|css|sql)$/i;
    if (selected.some(file => !allowed.test(file.name))) { setError('Please choose supported source files only.'); return; }
    if (selected.some(file => file.size > 60 * 1024)) { setError('Each file must be smaller than 60 KB.'); return; }

    // Read file contents in the browser and infer language from extension.
    const loaded = await Promise.all(selected.map(async file => {
      const ext = file.name.split('.').pop().toLowerCase();
      const map = { js:'javascript',jsx:'javascript',ts:'typescript',tsx:'typescript',py:'python',java:'java',cpp:'cpp',c:'c',go:'go',rs:'rust',html:'html',css:'css',sql:'sql' };
      return { fileName: file.name, language: map[ext] || 'javascript', code: await file.text() };
    }));

    // Replace same-named files and keep the rest; then open the first newly loaded file.
    const merged = [...projectFiles.filter(old => !loaded.some(next => next.fileName === old.fileName)), ...loaded];
    setProjectFiles(merged);
    setFileName(loaded[0].fileName); setLanguage(loaded[0].language); setCode(loaded[0].code); setError('');
  }

  // Switch the editor to another file in the project list, preserving current edits in memory.
  function selectProjectFile(file) {
    setProjectFiles(current => current.map(item => item.fileName === fileName ? { ...item, code } : item));
    setFileName(file.fileName); setLanguage(file.language); setCode(file.code);
  }

  // Open a saved review from history.
  async function openReview(id) {
    try { const data = await apiRequest(`/api/reviews/${id}`,session.access_token); setResult(data.review); setPage('review'); setSelectedHistory(id); }
    catch(e){setError(e.message)}
  }

  // Delete a saved review and update local UI state.
  async function deleteReview(id) {
    try { await apiRequest(`/api/reviews/${id}`,session.access_token,{method:'DELETE'}); setHistory(h=>h.filter(x=>x.id!==id)); if(result?.id===id)setResult(null); }
    catch(e){setError(e.message)}
  }

  // Load a single local source file into the editor.
  async function uploadFile(file) {
    if(!file)return;
    if(file.size>60*1024){setError('Please upload a source file smaller than 60 KB.');return;}
    const text=await file.text(); setCode(text); setFileName(file.name);
    const ext=file.name.split('.').pop().toLowerCase();
    const map={js:'javascript',jsx:'javascript',ts:'typescript',tsx:'typescript',py:'python',java:'java',cpp:'cpp',c:'c',go:'go',rs:'rust',html:'html',css:'css',sql:'sql'};
    setLanguage(map[ext]||'javascript'); setError('');
  }
  // Apply text/language/score filters to history list in memory.
  const filteredHistory = useMemo(()=>history.filter(r=>((r.file_name||'').toLowerCase().includes(query.toLowerCase())||(r.summary||'').toLowerCase().includes(query.toLowerCase())) && (historyLanguage==='all'||r.language===historyLanguage) && (historySeverity==='all'||(historySeverity==='high'?(r.overall_score??100)<60:historySeverity==='medium'?(r.overall_score??100)>=60&&(r.overall_score??100)<80:(r.overall_score??100)>=80))),[history,query,historyLanguage,historySeverity]);
  // Derived values used by the results UI.
  const findings = result?.findings || [];
  const counts = ['critical','high','medium','low','info'].map(s=>({severity:s,count:findings.filter(f=>f.severity===s).length}));
  const scoreColor = (result?.overall_score||0)>=80?'good':(result?.overall_score||0)>=60?'warn':'bad';

  if(!authReady)return <div className="loading-screen"><div className="spinner"/> Loading CodePilot…</div>;
  if(!session || passwordRecovery)return <AuthScreen recovery={passwordRecovery} onPasswordUpdated={()=>setPasswordRecovery(false)}/>;
  const user = session.user;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?'show':''}`}>
      <div className="brand"><div className="brand-mark"><Code2 size={20}/></div><span>codepilot<span className="brand-ai">.ai</span></span><button className="mobile-close icon-btn" onClick={()=>setMobileNav(false)}><X size={18}/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <button className={`nav-item ${page==='review'?'active':''}`} onClick={()=>{setPage('review');setMobileNav(false)}}><Sparkles size={17}/> Code review <span className="nav-dot"/></button>
      <button className={`nav-item ${page==='history'?'active':''}`} onClick={()=>{setPage('history');setMobileNav(false)}}><History size={17}/> Review history</button>
      <button className={`nav-item ${page==='profile'?'active':''}`} onClick={()=>{setProfileName(user?.user_metadata?.full_name||'');setProfileMessage('');setPage('profile');setMobileNav(false)}}><KeyRound size={17}/> Profile settings</button>
      <div className="sidebar-bottom"><div className="plan-card"><div className="plan-icon"><Zap size={16}/></div><div><b>AI Code Review</b><small>Powered by Gemini</small></div></div><div className="user-card"><div className="avatar">{(user.email||'U')[0].toUpperCase()}</div><div className="user-info"><b>{user.user_metadata?.full_name||'Developer'}</b><small>{user.email}</small></div><button className="icon-btn" title="Sign out" onClick={()=>supabase.auth.signOut()}><LogOut size={16}/></button></div></div>
    </aside>
    {mobileNav&&<div className="scrim" onClick={()=>setMobileNav(false)}/>}
    <main className="main-area">
      <header className="topbar"><div className="top-left"><button className="icon-btn mobile-menu" onClick={()=>setMobileNav(true)}><Menu size={19}/></button><span className="breadcrumb">Workspace <span>/</span> {page==='history'?'Review history':page==='profile'?'Profile settings':'Code review'}</span></div><div className="top-right"><span className="status-pill"><span/> All systems operational</span><div className="top-avatar">{(user.email||'U')[0].toUpperCase()}</div></div></header>
      <div className="content">
        {page==='review' ? <>
          <div className="page-heading"><div><p className="eyebrow">YOUR AI-POWERED CODE COMPANION</p><h1>Code review</h1><p className="muted">Find issues, improve quality, and write better code.</p></div><div className="heading-chip"><Sparkles size={15}/> Gemini AI analysis</div></div>
          {error&&<div className="error-banner"><AlertTriangle size={16}/>{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}
          <div className="review-layout">
            <section className="panel editor-panel">
              <div className="panel-head"><div className="panel-title"><div className="panel-icon"><Code2 size={16}/></div><div><b>Source code</b><small>Paste code or upload a file</small></div></div><div className="upload-actions"><label className="upload-btn"><FileUp size={15}/> Upload file<input type="file" accept=".js,.jsx,.ts,.tsx,.py,.java,.cpp,.c,.go,.rs,.html,.css,.sql,.json,.txt" onChange={e=>uploadFile(e.target.files?.[0])}/></label><label className="upload-btn"><FolderKanban size={15}/> Add project files<input type="file" multiple accept=".js,.jsx,.ts,.tsx,.py,.java,.cpp,.c,.go,.rs,.html,.css,.sql" onChange={e=>uploadProjectFiles(e.target.files)}/></label></div></div>
              <div className="project-file-tabs">{projectFiles.map(file=><button key={file.fileName} className={`project-file-tab ${file.fileName===fileName?'selected':''}`} onClick={()=>selectProjectFile(file)}>{file.fileName}</button>)}{projectFiles.length>0&&<button className="project-clear" onClick={()=>setProjectFiles([])}>Clear project</button>}</div><div className="editor-toolbar"><div className="file-tab"><FileCode2 size={14}/>{fileName}<span className="unsaved-dot"/></div><select value={language} onChange={e=>setLanguage(e.target.value)}>{languages.map(l=><option key={l} value={l}>{l}</option>)}</select><span className="editor-meta">{code.split('\n').length} lines · {code.length} chars</span></div>
              <div className="editor-wrap"><Editor height="430px" language={language} theme="vs-dark" value={code} onChange={v=>setCode(v||'')} options={{fontSize:13,minimap:{enabled:false},padding:{top:18},scrollBeyondLastLine:false,wordWrap:'on',automaticLayout:true,tabSize:2,renderLineHighlight:'all'}}/></div>
              <div className="editor-footer"><span><span className="live-dot"/> Editor ready</span><span>Max 60 KB per file</span></div>
              <div className="review-action"><div><b>Ready for review?</b><small>Gemini will analyze your code and suggest improvements.</small></div><div className="review-buttons"><button className="primary" onClick={reviewCode} disabled={busy}>{busy?<><span className="button-spinner"/> Analyzing…</>:<><Sparkles size={16}/> Review code</>}</button>{projectFiles.length>=2&&<button className="secondary-btn" onClick={reviewProject} disabled={busy}><FolderKanban size={15}/> Review {projectFiles.length} files together</button>}</div></div>
            </section>
            <section className="panel tips-panel"><div className="panel-head"><div className="panel-title"><div className="panel-icon purple"><Sparkles size={16}/></div><div><b>Review checklist</b><small>What the AI looks for</small></div></div></div><div className="check-list">{[['Bug detection','Potential logic errors and edge cases'],['Security','Unsafe patterns and exposed secrets'],['Performance','Slow operations and optimizations'],['Code quality','Naming, readability and structure'],['Best practices','Language-specific recommendations'],['Documentation','Function and class explanations']].map(([a,b])=><div className="check-row" key={a}><div className="check-icon"><CheckCircle2 size={15}/></div><div><b>{a}</b><small>{b}</small></div></div>)}</div><div className="tip-box"><div className="tip-title"><Zap size={15}/> Pro tip</div><p>Add related source files with “Add project files” to review imports, shared logic, and cross-file issues together.</p></div><div className="privacy-note"><ShieldCheck size={15}/><span>Your code is sent securely to the backend and Gemini for analysis. Avoid submitting real passwords or production secrets.</span></div></section>
          </div>
          {result&&<section className="results-section">
            <div className="results-heading"><div><p className="eyebrow">ANALYSIS COMPLETE</p><h2>Review results</h2><p className="muted">{result.file_name} · {new Date(result.created_at).toLocaleString()}</p></div><div className="result-actions"><button className="secondary-btn" onClick={()=>window.print()}><FileCode2 size={15}/> Export report / PDF</button><button className="secondary-btn" onClick={()=>{setResult(null);setCode(starterCode);setFileName('example.js')}}>New review</button></div></div>
            <div className="stats-grid">
              <div className="stat-card score-card"><div className="stat-label">Code quality score <Gauge size={16}/></div><div className={`score-number ${scoreColor}`}>{result.overall_score}<small>/100</small></div><div className="score-track"><span style={{width:`${result.overall_score}%`}}/></div><small className="stat-caption">AI estimated quality rating</small></div>
              <div className="stat-card"><div className="stat-label">Total findings <Activity size={16}/></div><div className="stat-number">{findings.length}</div><small className="stat-caption">Across all review categories</small></div>
              <div className="stat-card"><div className="stat-label">High priority <AlertTriangle size={16}/></div><div className="stat-number red">{findings.filter(f=>['critical','high'].includes(f.severity)).length}</div><small className="stat-caption">Issues to address first</small></div>
              <div className="stat-card"><div className="stat-label">Lines of code <FileCode2 size={16}/></div><div className="stat-number">{result.complexity?.lines_of_code??code.split('\n').length}</div><small className="stat-caption">Submitted source lines</small></div>
            </div>
            <div className="summary-card"><div className="summary-icon"><Sparkles size={17}/></div><div><b>AI summary</b><p>{result.summary}</p></div></div>
            <div className="findings-card panel"><div className="tabs">{[['findings','Findings'],['complexity','Complexity'],['improved','Improved code'],['docs','Documentation']].map(([id,label])=><button key={id} className={activeTab===id?'selected':''} onClick={()=>setActiveTab(id)}>{label}{id==='findings'&&<span className="tab-count">{findings.length}</span>}</button>)}</div>
              {activeTab==='findings'&&<><div className="severity-row">{counts.map(c=><div key={c.severity} className={`severity-count ${c.severity}`}><span>{c.severity}</span><b>{c.count}</b></div>)}</div><div className="finding-list">{findings.length===0?<div className="empty-state"><CheckCircle2 size={28}/><b>Looking good!</b><p>No findings were returned for this code.</p></div>:findings.map((f,i)=><div className="finding" key={i}><div className={`severity-mark ${f.severity}`}/><div className="finding-main"><div className="finding-title"><b>{f.issue}</b><span className={`severity-tag ${f.severity}`}>{f.severity}</span></div><p>{f.explanation}</p>{f.suggested_fix&&<div className="fix-box"><b>Suggested fix</b><span>{f.suggested_fix}</span></div>}<div className="finding-meta"><span>{f.category||'quality'}</span>{f.line_number&&<span>Line {f.line_number}</span>}</div></div></div>)}</div></>}
              {activeTab==='complexity'&&<div className="detail-content"><h3>Complexity metrics</h3><div className="metric-grid">{[['Cyclomatic complexity',result.complexity?.cyclomatic],['Function complexity',result.complexity?.function_complexity],['File complexity',result.complexity?.file_complexity],['Functions',result.complexity?.functions],['Classes',result.complexity?.classes],['Lines of code',result.complexity?.lines_of_code]].map(([k,v])=><div className="metric" key={k}><small>{k}</small><b>{v??'—'}</b></div>)}</div><p className="muted">{result.complexity?.notes||'Metrics are estimates. Use language-specific tools for exact measurements.'}</p></div>}
              {activeTab==='improved'&&<div className="detail-content"><div className="code-result-head"><h3>Suggested improved code</h3>{result.improved_code&&<button className="secondary-btn" onClick={()=>{navigator.clipboard.writeText(result.improved_code);setCopied(true);setTimeout(()=>setCopied(false),1500)}}>{copied?'Copied!':'Copy code'}</button>}</div>{result.improved_code?<pre className="code-output"><code>{result.improved_code}</code></pre>:<p className="muted">No replacement code was generated for this review.</p>}</div>}
              {activeTab==='docs'&&<div className="detail-content"><h3>Generated documentation</h3><p className="documentation-text">{result.documentation||'No documentation was generated.'}</p></div>}
            </div>
          </section>}
        </> : page==='profile' ? <>
          <div className="page-heading"><div><p className="eyebrow">ACCOUNT PREFERENCES</p><h1>Profile settings</h1><p className="muted">Manage your account details.</p></div></div>
          <section className="panel profile-panel"><div className="panel-head"><div className="panel-title"><div className="panel-icon"><KeyRound size={16}/></div><div><b>Personal information</b><small>Update the name shown in your workspace</small></div></div></div>
            <form className="profile-form" onSubmit={async e=>{e.preventDefault();setProfileBusy(true);setProfileMessage('');const {error}=await supabase.auth.updateUser({data:{full_name:profileName}});setProfileBusy(false);setProfileMessage(error?error.message:'Profile updated successfully.');}}>
              <label>Full name<input value={profileName} onChange={e=>setProfileName(e.target.value)} placeholder="Your name"/></label>
              <label>Email address<input value={user.email||''} disabled/></label>
              {profileMessage&&<div className="notice">{profileMessage}</div>}
              <button className="primary" disabled={profileBusy}>{profileBusy?'Saving…':'Save profile'}</button>
            </form>
            <div className="profile-security"><ShieldCheck size={17}/><div><b>Account security</b><p>Password resets are handled through Supabase Auth. Use “Forgot password?” on the sign-in screen to request a reset email.</p></div></div>
          </section>
        </> : <><div className="page-heading"><div><p className="eyebrow">YOUR PAST ANALYSES</p><h1>Review history</h1><p className="muted">Pick up where you left off.</p></div><div className="heading-chip"><Clock3 size={15}/>{history.length} reviews saved</div></div>{error&&<div className="error-banner">{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}<section className="panel history-panel"><div className="history-toolbar"><div><b>All reviews</b><small>Your recent code analysis reports</small></div><div className="history-filters"><div className="search-box"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search reviews…"/></div><select aria-label="Filter by language" value={historyLanguage} onChange={e=>setHistoryLanguage(e.target.value)}><option value="all">All languages</option>{[...new Set(history.map(r=>r.language).filter(Boolean))].sort().map(l=><option key={l} value={l}>{l}</option>)}</select><select aria-label="Filter by score" value={historySeverity} onChange={e=>setHistorySeverity(e.target.value)}><option value="all">All scores</option><option value="high">Needs attention (&lt;60)</option><option value="medium">Fair (60–79)</option><option value="low">Good (80+)</option></select></div></div>{filteredHistory.length===0?<div className="empty-state"><FolderKanban size={30}/><b>No reviews found</b><p>Run your first code review to see it here.</p><button className="primary" onClick={()=>setPage('review')}>Start a review</button></div>:<div className="history-list">{filteredHistory.map(r=><div className="history-row" key={r.id} onClick={()=>openReview(r.id)}><div className="history-file-icon"><FileCode2 size={18}/></div><div className="history-details"><b>{r.file_name||'Untitled review'}</b><small>{r.language} · {new Date(r.created_at).toLocaleString()}</small><p>{r.summary}</p></div><div className={`history-score ${r.overall_score>=80?'good':r.overall_score>=60?'warn':'bad'}`}>{r.overall_score}<small>/100</small></div><button className="icon-btn delete-btn" title="Delete review" onClick={e=>{e.stopPropagation();deleteReview(r.id)}}><Trash2 size={16}/></button><ArrowRight size={16} className="history-arrow"/></div>)}</div>}</section></>}
        <footer className="footer"><span>© 2026 CodePilot AI</span><span><span className="footer-gemini"/> Powered by Google Gemini</span><span>Built for better code, one review at a time.</span></footer>
      </div>
    </main>
  </div>;
}
export default App;
