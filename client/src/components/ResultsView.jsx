import { useState } from 'react';
import { Download, FileDiff, FileText, FolderTree, MessageSquare, Sparkles, Tag } from 'lucide-react';
import { FindingsList } from './FindingsList';
import { DiffViewer } from './DiffViewer';
import { apiRequest } from '../lib/api';

const TABS = ['Findings', 'Complexity', 'Improved code', 'Documentation', 'Project files', 'Comments'];

export function ResultsView({ review, token, onApplyFix, onNotify }) {
  const [tab, setTab] = useState('Findings');
  const [findings, setFindings] = useState(review.findings || []);
  const [selectedFile, setSelectedFile] = useState('all');
  const [showDiff, setShowDiff] = useState(false);
  const [selectedFix, setSelectedFix] = useState(0);
  const [tags, setTags] = useState(review.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [comments, setComments] = useState(review.comments || []);
  const [commentBody, setCommentBody] = useState('');
  const [copied, setCopied] = useState(false);

  async function triage(finding, status) {
    setFindings(prev => prev.map(f => (f.id === finding.id ? { ...f, status } : f)));
    try {
      await apiRequest(`/api/reviews/${review.id}/findings/${finding.id}`, token, {
        method: 'PATCH', body: JSON.stringify({ status })
      });
    } catch (e) { onNotify?.(e.message); }
  }

  async function saveTags(next) {
    setTags(next);
    try { await apiRequest(`/api/reviews/${review.id}/tags`, token, { method: 'PATCH', body: JSON.stringify({ tags: next }) }); }
    catch (e) { onNotify?.(e.message); }
  }

  async function addComment(e) {
    e.preventDefault();
    if (!commentBody.trim()) return;
    try {
      const data = await apiRequest(`/api/reviews/${review.id}/comments`, token, {
        method: 'POST', body: JSON.stringify({ body: commentBody.trim() })
      });
      setComments(prev => [...prev, data.comment]);
      setCommentBody('');
    } catch (err) { onNotify?.(err.message); }
  }

  async function deleteComment(id) {
    try {
      await apiRequest(`/api/reviews/${review.id}/comments/${id}`, token, { method: 'DELETE' });
      setComments(prev => prev.filter(c => c.id !== id));
    } catch (e) { onNotify?.(e.message); }
  }

  async function download(kind) {
    try {
      const text = await apiRequest(`/api/reviews?format=${kind}&q=${encodeURIComponent(review.file_name || '')}`, token, { raw: true });
      const blob = new Blob([text], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `codepilot-review.${kind === 'md' ? 'md' : 'csv'}`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { onNotify?.(e.message); }
  }

  const files = [...new Set([...(review.fileMetrics || []).map(m => m.file_name), ...findings.map(f => f.file_name).filter(Boolean)])];
  const fixes = review.fixes || [];
  const fullDiff = review.fullDiff || '';
  const complexity = review.complexity || {};
  const hints = review.analysis_meta?.dependencyHints || [];

  return <section className="panel results-panel">
    <div className="results-heading">
      <div><div className="panel-title"><div className="panel-icon"><Sparkles size={16} /></div><div><b>Review results</b><small>{review.file_name || `${review.project_files?.length || 0} project files`} · {review.language}</small></div></div></div>
      <div className="result-actions">
        <button className="secondary-btn" onClick={() => download('csv')}><Download size={14} /> CSV</button>
        <button className="secondary-btn" onClick={() => window.print()}><Download size={14} /> PDF</button>
        <button className="secondary-btn" onClick={() => download('md')}><FileText size={14} /> Markdown</button>
      </div>
    </div>

    <div className="tag-row">
      <Tag size={14} />
      {tags.map(t => <span className="tag-chip" key={t}>{t}<button onClick={() => saveTags(tags.filter(x => x !== t))}>×</button></span>)}
      <input value={tagInput} placeholder="Add tag..." onChange={e => setTagInput(e.target.value)} onKeyDown={e => {
        if (e.key === 'Enter' && tagInput.trim()) { e.preventDefault(); const next = [...new Set([...tags, tagInput.trim().toLowerCase()])].slice(0, 10); setTagInput(''); saveTags(next); }
      }} />
    </div>

    <div className="stats-grid">
      <div className="stat-card"><small>Overall score</small><div className="stat-number">{review.overall_score ?? '—'}<span>/100</span></div><small>Code quality assessment</small></div>
      <div className="stat-card"><small>Findings</small><div className="stat-number">{findings.length}</div><small>{findings.filter(f => f.severity === 'critical' || f.severity === 'high').length} high severity</small></div>
      <div className="stat-card"><small>Complexity</small><div className="stat-number">{complexity.cyclomatic ?? complexity.score ?? '—'}</div><small>Estimated complexity</small></div>
      <div className="stat-card"><small>Files analyzed</small><div className="stat-number">{review.fileMetrics?.length || 1}</div><small>{hints.length} dependency hints</small></div>
    </div>

    <div className="summary-card"><b>AI Summary</b><p>{review.summary}</p></div>

    <div className="tabs">{TABS.map(t => <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>

    {tab === 'Findings' && <div className="results-section">
      {files.length > 1 && <div className="file-filter"><label>Filter by file: </label><select value={selectedFile} onChange={e => setSelectedFile(e.target.value)}>
        <option value="all">All files</option>{files.map(f => <option key={f} value={f}>{f}</option>)}
      </select></div>}
      <FindingsList findings={findings} onTriage={triage} selectedFile={selectedFile} />
    </div>}

    {tab === 'Complexity' && <div className="results-section"><div className="metric-grid">
      {Object.entries(complexity).map(([k, v]) => <div className="stat-card" key={k}><small>{k}</small><b>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</b></div>)}
      {Object.keys(complexity).length === 0 && <div className="summary-card muted">No complexity metrics available.</div>}
    </div>
    {(review.fileMetrics?.length || 0) > 0 && <div className="file-metrics"><b>Per-file scores</b>
      {review.fileMetrics.map(m => <div className="file-metric-row" key={m.file_name}><span>{m.file_name}</span><span>{m.overall_score ?? '—'}/100</span><span>{m.findings_count} findings</span></div>)}
    </div>}
    </div>}

    {tab === 'Improved code' && <div className="results-section">
      <div className="result-actions" style={{ marginBottom: 12 }}>
        <button className={`secondary-btn ${!showDiff ? 'selected' : ''}`} onClick={() => setShowDiff(false)}><FileText size={14} /> Improved code</button>
        <button className={`secondary-btn ${showDiff ? 'selected' : ''}`} onClick={() => setShowDiff(true)}><FileDiff size={14} /> Diff view</button>
        {fixes.length > 1 && <select value={selectedFix} onChange={e => setSelectedFix(Number(e.target.value))}>
          {fixes.map((f, i) => <option key={i} value={i}>{f.fileName || `Fix ${i + 1}`}</option>)}
        </select>}
      </div>
      {showDiff
        ? <DiffViewer diff={fixes[selectedFix]?.diff || fullDiff} copied={copied} onCopy={() => { navigator.clipboard?.writeText(fixes[selectedFix]?.diff || fullDiff); setCopied(true); setTimeout(() => setCopied(false), 1500); }} onApply={() => onApplyFix(fixes[selectedFix]?.after || review.improved_code)} />
        : <pre className="code-output">{fixes[selectedFix]?.after || review.improved_code || 'No improved code generated.'}</pre>}
    </div>}

    {tab === 'Documentation' && <div className="results-section"><pre className="documentation-text">{review.documentation || 'No documentation generated.'}</pre></div>}

    {tab === 'Project files' && <div className="results-section">
      {(review.project_files || []).map((f, i) => <div className="summary-card" key={i}><b>{f.fileName}</b><small>{f.language}</small><pre className="code-output">{f.code?.slice(0, 1200)}</pre></div>)}
      {hints.length > 0 && <div className="summary-card"><b><FolderTree size={14} /> Dependency hints</b>{hints.map((h, i) => <div className="dependency-hint" key={i}>{h}</div>)}</div>}
      {(!review.project_files?.length && !hints.length) && <div className="summary-card muted">No multi-file data for this review.</div>}
    </div>}

    {tab === 'Comments' && <div className="results-section">
      <form onSubmit={addComment} className="comment-form"><input value={commentBody} onChange={e => setCommentBody(e.target.value)} placeholder="Add a note for future you..." /><button className="primary small"><MessageSquare size={14} /> Add</button></form>
      {comments.map(c => <div className="comment-item" key={c.id}><div><b>{(c.user_metadata?.full_name || 'You')}</b><small>{new Date(c.created_at).toLocaleString()}</small><p>{c.body}</p></div><button className="icon-btn" onClick={() => deleteComment(c.id)}>×</button></div>)}
      {comments.length === 0 && <div className="summary-card muted">No notes yet.</div>}
    </div>}
  </section>;
}
