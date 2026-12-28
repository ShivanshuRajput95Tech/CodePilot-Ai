import { useState } from 'react';
import { FileCode2, FolderKanban, FolderOpen, FolderPlus, Layers, Save, Trash2 } from 'lucide-react';
import { LANGUAGES } from '../lib/constants';

const ACCENTS = {
  javascript: '#f5be63', typescript: '#6fb6ff', python: '#4bd8a8', java: '#ff9f70',
  cpp: '#b3a3ff', c: '#9db4dd', go: '#4fd1c5', rust: '#ff9b70',
  html: '#ff7d8d', css: '#6fb6ff', sql: '#b9adff'
};

export function ProjectsView({ projectsHook, onOpenProject, onSaveProject, busy }) {
  const { projects, createProject, deleteProject } = projectsHook;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [error, setError] = useState('');
  const totalFiles = projects.reduce((sum, p) => sum + (Number(p.file_count) || 0), 0);

  async function create(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setError('');
    try {
      const project = await createProject({ projectName: name.trim(), description: description.trim(), defaultLanguage: language });
      setName(''); setDescription('');
      onOpenProject(project);
    } catch (err) { setError(err.message); }
  }

  async function remove(id) {
    setError('');
    try { await deleteProject(id); }
    catch (err) { setError(err.message); }
  }

  return <div className="pjv">
    <div className="pjv-hero">
      <div className="pjv-hero-left">
        <div className="pjv-hero-icon"><FolderKanban size={23} /></div>
        <div><p className="rv-eyebrow"><span className="rv-spark">✦</span> Workspace library</p>
          <h2>Your projects</h2>
          <p>Group related source files, revisit them anytime, and review whole workspaces together.</p></div>
      </div>
      <div className="pjv-hero-stats">
        <span className="rv-chip"><FolderKanban size={13} /> {projects.length} projects</span>
        <span className="rv-chip mint"><Layers size={13} /> {totalFiles} saved files</span>
      </div>
    </div>

    <div className="rv-panel pjv-create">
      <div className="pjv-create-head"><div className="pjv-card-icon"><FolderPlus size={18} /></div>
        <div><b>Create a new project</b><small>Give your workspace a name and an optional starting language.</small></div></div>
      {error && <div className="pfv-notice error" style={{ marginBottom: 14 }}>{error}</div>}
      <form className="pjv-form" onSubmit={create}>
        <div className="pjv-field"><label>Project name</label>
          <input className="pjv-input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. payments-service" required /></div>
        <div className="pjv-field"><label>Description</label>
          <input className="pjv-input" value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional notes about this workspace" /></div>
        <div className="pjv-field"><label>Default language</label>
          <select className="pjv-input" value={language} onChange={e => setLanguage(e.target.value)}>{LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}</select></div>
        <button className="rv-btn primary" type="submit" disabled={busy} style={{ height: 42, padding: '0 18px' }}><FolderPlus size={15} /> Create</button>
      </form>
    </div>

    <div className="pjv-section-head"><h3>Saved workspaces</h3><span>{projects.length} total</span></div>

    {projects.length === 0 ? <div className="rv-panel hv-empty">
      <div className="hv-empty-orb"><FolderKanban size={28} /></div>
      <h3>No projects yet</h3>
      <p>Create a project above, then load your editor files into it with “Save current files”.</p>
    </div> : <div className="pjv-grid">{projects.map(p => {
      const accent = ACCENTS[p.default_language] || '#8d7bff';
      return <div className="pjv-card" key={p.id} style={{ '--pj-accent': accent }}>
        <div className="pjv-card-top">
          <div className="pjv-card-icon"><FileCode2 size={19} /></div>
          <button className="rv-btn icon danger" title="Delete project" onClick={() => remove(p.id)}><Trash2 size={15} /></button>
        </div>
        <h4>{p.project_name}</h4>
        <p className="pjv-card-desc">{p.description || 'No description added yet.'}</p>
        <div className="pjv-card-meta">
          <span className="hv-lang">{p.default_language || 'mixed'}</span>
          <span className="rv-chip mono"><Layers size={11} /> {p.file_count} files</span>
          <span className="rv-chip mono">{new Date(p.updated_at || p.created_at).toLocaleDateString()}</span>
        </div>
        <div className="pjv-card-foot">
          <button className="rv-btn primary" onClick={() => onOpenProject(p)}><FolderOpen size={14} /> Open workspace</button>
          <button className="rv-btn" onClick={() => onSaveProject(p)} title="Save current editor files to this project"><Save size={14} /> Save files</button>
        </div>
      </div>;
    })}</div>}
  </div>;
}
