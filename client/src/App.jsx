import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck, Sparkles, X, Zap } from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import { useReviews } from './hooks/useReviews';
import { useProjects } from './hooks/useProjects';
import { apiRequest } from './lib/api';
import { SOURCE_FILE_PATTERN, STARTER_CODE, languageFromFileName } from './lib/constants';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { EditorPanel } from './components/EditorPanel';
import { ResultsView } from './components/ResultsView';
import { HistoryView } from './components/HistoryView';
import { ProjectsView } from './components/ProjectsView';
import { ProfileView } from './components/ProfileView';
import { ErrorBoundary } from './components/ErrorBoundary';

function App() {
  const { supabase, session, authReady, passwordRecovery, finishPasswordRecovery, signOut } = useAuth();
  const token = session?.access_token;
  const reviewsHook = useReviews(token);
  const projectsHook = useProjects(token);

  const [page, setPage] = useState('review');
  const [code, setCode] = useState(STARTER_CODE);
  const [language, setLanguage] = useState('javascript');
  const [fileName, setFileName] = useState('example.js');
  const [projectFiles, setProjectFiles] = useState([]);
  const [projectId, setProjectId] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    if (token) { reviewsHook.loadHistory(); projectsHook.loadProjects(); }
  }, [token]);

  function syncCurrentFile() {
    setProjectFiles(current => current.map(f => f.fileName === fileName ? { ...f, code } : f));
    return projectFiles.map(f => f.fileName === fileName ? { ...f, code } : f);
  }

  async function uploadFile(file) {
    if (!file) return;
    if (file.size > 60 * 1024) { setError('Please upload a source file smaller than 60 KB.'); return; }
    setCode(await file.text());
    setFileName(file.name);
    setLanguage(languageFromFileName(file.name));
    setError('');
  }

  async function uploadProjectFiles(fileList) {
    const selected = Array.from(fileList || []);
    if (!selected.length) return;
    if (selected.some(f => !SOURCE_FILE_PATTERN.test(f.name))) { setError('Please choose supported source files only.'); return; }
    if (selected.some(f => f.size > 60 * 1024)) { setError('Each file must be smaller than 60 KB.'); return; }
    const loaded = await Promise.all(selected.map(async f => ({ fileName: f.name, language: languageFromFileName(f.name), code: await f.text() })));
    const merged = [...syncCurrentFile().filter(old => !loaded.some(next => next.fileName === old.fileName)), ...loaded];
    setProjectFiles(merged);
    setFileName(loaded[0].fileName); setLanguage(loaded[0].language); setCode(loaded[0].code);
    setError('');
  }

  function selectProjectFile(file) {
    syncCurrentFile();
    setFileName(file.fileName); setLanguage(file.language); setCode(file.code);
  }

  function clearProjectFiles() { setProjectFiles([]); setProjectId(null); }

  async function reviewCode() {
    if (!code.trim()) { setError('Paste some code or upload a file first.'); return; }
    setBusy(true); setError(''); setResult(null);
    try {
      const data = await apiRequest('/api/reviews', token, { method: 'POST', body: JSON.stringify({ code, language, fileName, projectId }) });
      setResult(data.review);
      if (data.warning) setError(data.warning);
      await reviewsHook.refresh();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function reviewProject() {
    const files = syncCurrentFile();
    if (files.length < 2) { setError('Add at least two files to run a project review.'); return; }
    if (files.reduce((sum, f) => sum + f.code.length, 0) > 60000) { setError('Combined project source must be 60 KB or less.'); return; }
    setBusy(true); setError(''); setResult(null);
    try {
      const data = await apiRequest('/api/reviews/project', token, { method: 'POST', body: JSON.stringify({ files, projectId }) });
      setResult(data.review);
      if (data.warning) setError(data.warning);
      await reviewsHook.refresh();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function openReview(id) {
    try {
      const data = await apiRequest(`/api/reviews/${id}`, token);
      setResult(data.review); setPage('review'); setError('');
    } catch (e) { setError(e.message); }
  }

  function applyFix(nextCode) {
    if (!nextCode) return;
    setCode(nextCode);
    if (projectFiles.length) setProjectFiles(current => current.map(f => f.fileName === fileName ? { ...f, code: nextCode } : f));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function openProject(project) {
    const data = await apiRequest(`/api/projects/${project.id}`, token);
    const files = (data.files || []).map(f => ({ fileName: f.file_name, language: f.language, code: f.content }));
    setProjectId(project.id);
    setProjectFiles(files);
    if (files.length) { setFileName(files[0].fileName); setLanguage(files[0].language); setCode(files[0].code); }
    setPage('review');
  }

  async function saveToProject(explicitProject) {
    const target = explicitProject?.id || projectId;
    if (!target) { setPage('projects'); return; }
    const files = syncCurrentFile();
    if (!files.length) files.push({ fileName, language, code });
    try {
      await projectsHook.saveFiles(target, files);
      setProjectId(target);
      setError('');
    } catch (e) { setError(e.message); }
  }

  if (!authReady) return <div className="loading-screen"><div className="spinner" /> Loading CodePilot…</div>;
  if (!session || passwordRecovery) return <AuthScreen recovery={passwordRecovery} onPasswordUpdated={finishPasswordRecovery} />;

  const user = session.user;

  return <div className="app-shell">
    <Sidebar page={page} setPage={setPage} user={user} mobileNav={mobileNav} setMobileNav={setMobileNav} onSignOut={signOut} />
    {mobileNav && <div className="scrim" onClick={() => setMobileNav(false)} />}
    <main className="main-area">
      <Topbar page={page} onOpenMobileNav={() => setMobileNav(true)} user={user} />
      <div className="content">
        {page === 'review' && <>
          <div className="page-heading"><div><p className="eyebrow">YOUR AI-POWERED CODE COMPANION</p><h1>Code review</h1><p className="muted">Find issues, improve quality, and write better code.</p></div><div className="heading-chip"><Sparkles size={15} /> Gemini AI analysis</div></div>
          {error && <div className="error-banner"><AlertTriangle size={16} />{error}<button onClick={() => setError('')}><X size={15} /></button></div>}
          <div className="review-layout">
            <EditorPanel code={code} setCode={setCode} language={language} setLanguage={setLanguage} fileName={fileName} setFileName={setFileName}
              projectFiles={projectFiles} projectId={projectId} busy={busy}
              onUploadFile={uploadFile} onUploadProjectFiles={uploadProjectFiles} onSelectProjectFile={selectProjectFile} onClearProjectFiles={clearProjectFiles}
              onReviewCode={reviewCode} onReviewProject={reviewProject} onSaveToProject={() => saveToProject()} />
            <section className="panel tips-panel"><div className="panel-head"><div className="panel-title"><div className="panel-icon purple"><Sparkles size={16} /></div><div><b>Review checklist</b><small>What the AI looks for</small></div></div></div>
              <div className="check-list">{[['Bug detection', 'Potential logic errors and edge cases'], ['Security', 'Unsafe patterns and exposed secrets'], ['Performance', 'Slow operations and optimizations'], ['Code quality', 'Naming, readability and structure'], ['Best practices', 'Language-specific recommendations'], ['Documentation', 'Function and class explanations']].map(([a, b]) => <div className="check-row" key={a}><div className="check-icon"><CheckCircle2 size={15} /></div><div><b>{a}</b><small>{b}</small></div></div>)}</div>
              <div className="tip-box"><div className="tip-title"><Zap size={15} /> Pro tip</div><p>Add related source files with “Add project files” to review imports, shared logic, and cross-file issues together.</p></div>
              <div className="privacy-note"><ShieldCheck size={15} /><span>Your code is sent securely to the backend and Gemini for analysis. Avoid submitting real passwords or production secrets.</span></div>
            </section>
          </div>
          {result && <div className="results-section"><ResultsView key={result.id} review={result} token={token} onApplyFix={applyFix} onNotify={setError} /></div>}
        </>}

        {page === 'projects' && <>
          <div className="page-heading"><div><p className="eyebrow">SAVED WORKSPACES</p><h1>Projects</h1><p className="muted">Keep related source files together and review them as one unit.</p></div><div className="heading-chip">{projectsHook.projects.length} saved</div></div>
          {error && <div className="error-banner"><AlertTriangle size={16} />{error}<button onClick={() => setError('')}><X size={15} /></button></div>}
          <ProjectsView projectsHook={projectsHook} onOpenProject={openProject} onNewProject={reviewCode} onSaveProject={saveToProject} busy={busy} />
        </>}

        {page === 'history' && <>
          <div className="page-heading"><div><p className="eyebrow">YOUR PAST ANALYSES</p><h1>Review history</h1><p className="muted">Pick up where you left off.</p></div><div className="heading-chip">{reviewsHook.history.length} loaded</div></div>
          {error && <div className="error-banner"><AlertTriangle size={16} />{error}<button onClick={() => setError('')}><X size={15} /></button></div>}
          <HistoryView token={token} reviewsHook={reviewsHook} onOpenReview={openReview} onStartReview={() => setPage('review')} />
        </>}

        {page === 'profile' && <>
          <div className="page-heading"><div><p className="eyebrow">ACCOUNT PREFERENCES</p><h1>Profile settings</h1><p className="muted">Manage your account details and data.</p></div></div>
          <ProfileView user={user} token={token} supabase={supabase} notify={setError} />
        </>}

        <footer className="footer"><span>© 2026 CodePilot AI</span><span><span className="footer-gemini" /> Powered by Google Gemini</span><span>Built for better code, one review at a time.</span></footer>
      </div>
    </main>
  </div>;
}

export default function Root() {
  return <ErrorBoundary><App /></ErrorBoundary>;
}
