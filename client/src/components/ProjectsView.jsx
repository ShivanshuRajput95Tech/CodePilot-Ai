import { useState } from 'react';
import { FolderKanban, FolderPlus, FolderOpen, Trash2, Save } from 'lucide-react';
import { LANGUAGES, languageFromFileName } from '../lib/constants';

export function ProjectsView({ projectsHook, onOpenProject, onNewProject, onSaveProject, busy }) {
  const { projects, createProject, deleteProject } = projectsHook;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState('javascript');

  async function create(e) {
    e.preventDefault();
    if (!name.trim()) return;
    const project = await createProject({ projectName: name.trim(), description: description.trim(), defaultLanguage: language });
    setName(''); setDescription('');
    onOpenProject(project);
  }

  return <section className="panel projects-panel">
    <div className="panel-head"><div className="panel-title"><div className="panel-icon"><FolderKanban size={16} /></div><div><b>Projects</b><small>Save files as reusable workspaces</small></div></div></div>
    <form className="project-create" onSubmit={create}>
      <label>Project name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. payments-service" required /></label>
      <label>Description<input value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional notes" /></label>
      <label>Default language<select value={language} onChange={e => setLanguage(e.target.value)}>{LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}</select></label>
      <button className="primary small" disabled={busy}><FolderPlus size={15} /> Create project</button>
    </form>
    {projects.length === 0 ? <div className="summary-card muted">No projects yet. Create one above, then save your editor files to it.</div>
      : <div className="project-grid">{projects.map(p => <div className="project-card" key={p.id}>
        <div className="project-card-head"><b>{p.project_name}</b><button className="icon-btn danger" onClick={() => deleteProject(p.id)}><Trash2 size={15} /></button></div>
        {p.description && <p className="muted">{p.description}</p>}
        <div className="project-card-meta"><span>{p.default_language || 'mixed'}</span><span>{p.file_count} files</span><span>{new Date(p.updated_at || p.created_at).toLocaleDateString()}</span></div>
        <div className="result-actions"><button className="secondary-btn" onClick={() => onOpenProject(p)}><FolderOpen size={14} /> Load files</button>
          <button className="secondary-btn" onClick={() => onSaveProject(p)}><Save size={14} /> Save current files</button></div>
      </div>)}</div>}
  </section>;
}
