import { useState } from 'react';
import {
  Activity, AlertTriangle, Code2, Download, FileCode2, FileDiff, FileText, FolderTree,
  Gauge, Layers, MessageSquare, Send, Sparkles, Tag, Trash2, Wand2
} from 'lucide-react';
import { FindingsList } from './FindingsList';
import { DiffViewer } from './DiffViewer';
import { ScoreRing, CodeLines, bandOf } from './UiBits';
import { apiRequest } from '../lib/api';

const TABS = [
  ['findings', 'Findings', AlertTriangle],
  ['complexity', 'Complexity', Gauge],
  ['improved', 'Improved code', Code2],
  ['docs', 'Documentation', FileText],
  ['files', 'Project files', FolderTree],
  ['comments', 'Comments', MessageSquare]
];

export function ResultsView({ review, token, onApplyFix, onNotify }) {
  const [tab, setTab] = useState('findings');
  const [findings, setFindings] = useState(review.findings || []);
  const [selectedFile, setSelectedFile] = useState('all');
  const [showDiff, setShowDiff] = useState(false);
  const [selectedFix, setSelectedFix] = useState(0);
  const [tags, setTags] = useState(review.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [comments, setComments] = useState(review.comments || []);
  const [commentBody, setCommentBody] = useState('');

  async function triage(finding, status) {
    setFindings(prev => prev.map(f => (f.id === finding.id ? { ...f, status } : f)));
    try {
      await apiRequest(`/api/reviews/${review.id}/findings/${finding.id}`, token, { method: 'PATCH', body: JSON.stringify({ status }) });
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
      const data = await apiRequest(`/api/reviews/${review.id}/comments`, token, { method: 'POST', body: JSON.stringify({ body: commentBody.trim() }) });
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
      const text = await apiRequest(`/api/reviews/${review.id}/export?format=${kind}`, token, { raw: true });
      const blob = new Blob([text], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `codepilot-review.${kind === 'md' ? 'md' : 'csv'}`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { onNotify?.(e.message); }
  }

  const band = bandOf(review.overall_score);
  const complexity = review.complexity || {};
  const fixes = review.fixes || [];
  const fullDiff = review.fullDiff || fixes[0]?.diff || '';
  const hints = review.analysis_meta?.dependencyHints || [];
  const fileMetrics = review.fileMetrics || [];
  const highCount = findings.filter(f => ['critical', 'high'].includes(f.severity)).length;
  const reviewDate = review.created_at ? new Date(review.created_at).toLocaleString() : 'Just now';

  return <div className="rv">
    <div className="rv-hero">
      <div>
        <p className="rv-eyebrow"><span className="rv-spark">✦</span> Analysis complete</p>
        <h2>{review.file_name || `${review.project_files?.length || 0} project files`}</h2>
        <p className="rv-hero-sub">{review.summary}</p>
        <div className="rv-meta-row">
          <span className="rv-chip">{review.language}</span>
          <span className={`rv-chip ${band.cls}`}>{band.label}</span>
          <span className="rv-chip mono">{reviewDate}</span>
          <span className="rv-chip mono">#{String(review.id || '').slice(0, 8)}</span>
        </div>
      </div>
      <div className="rv-hero-right">
        <ScoreRing score={review.overall_score} />
        <span className={`rv-score-label rv-chip ${band.cls}`}>Quality score</span>
      </div>
    </div>

    <div className="rv-export" style={{ justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--cp-text-3)', fontSize: 11.5 }}>
        <Sparkles size={14} style={{ color: '#b9adff' }} /> Gemini + built-in analyzers · code is never executed
      </div>
      <div className="rv-export">
        <button className="rv-btn" onClick={() => download('csv')}><Download size={14} /> CSV</button>
        <button className="rv-btn" onClick={() => download('md')}><FileText size={14} /> Markdown</button>
        <button className="rv-btn primary" onClick={() => window.print()}><Download size={14} /> Export / PDF</button>
      </div>
    </div>

    <div className="rv-stats">
      <div className="rv-stat"><div className="rv-stat-top"><span>Quality score</span><span className="rv-stat-icon"><Gauge size={16} /></span></div>
        <div className="rv-stat-num">{review.overall_score ?? '—'}<span>/100</span></div><div className="rv-stat-cap">{band.label} assessment</div></div>
      <div className="rv-stat coral"><div className="rv-stat-top"><span>Total findings</span><span className="rv-stat-icon"><AlertTriangle size={16} /></span></div>
        <div className="rv-stat-num">{findings.length}</div><div className="rv-stat-cap">{highCount} high severity</div></div>
      <div className="rv-stat gold"><div className="rv-stat-top"><span>Complexity</span><span className="rv-stat-icon"><Activity size={16} /></span></div>
        <div className="rv-stat-num">{complexity.cyclomatic ?? complexity.score ?? '—'}</div><div className="rv-stat-cap">Cyclomatic estimate</div></div>
      <div className="rv-stat mint"><div className="rv-stat-top"><span>Files analyzed</span><span className="rv-stat-icon"><Layers size={16} /></span></div>
        <div className="rv-stat-num">{fileMetrics.length || 1}</div><div className="rv-stat-cap">{hints.length} dependency hints</div></div>
    </div>

    <div className="rv-summary">
      <div className="rv-summary-icon"><Sparkles size={19} /></div>
      <div><b>AI summary</b><p>{review.summary}</p></div>
    </div>

    <div className="rv-panel rv-body">
      <div className="rv-tags">
        <Tag size={15} />
        {tags.map(t => <span className="tag-chip" key={t}>{t}<button onClick={() => saveTags(tags.filter(x => x !== t))}>×</button></span>)}
        <input value={tagInput} placeholder="+ Add tag" onChange={e => setTagInput(e.target.value)} onKeyDown={e => {
          if (e.key === 'Enter' && tagInput.trim()) {
            e.preventDefault();
            saveTags([...new Set([...tags, tagInput.trim().toLowerCase()])].slice(0, 10));
            setTagInput('');
          }
        }} />
      </div>

      <div className="rv-tabs">{TABS.map(([id, label, Icon]) => <button key={id} className={`rv-tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
        <Icon size={15} /> {label}
        {id === 'findings' && <span className="rv-tab-count">{findings.length}</span>}
        {id === 'comments' && comments.length > 0 && <span className="rv-tab-count">{comments.length}</span>}
      </button>)}</div>

      <div className="rv-tab-content">
        {tab === 'findings' && <FindingsList findings={findings} onTriage={triage} selectedFile={selectedFile} onFileFilter={setSelectedFile} />}

        {tab === 'complexity' && <div>
          <div className="rv-section-title"><Gauge size={16} style={{ color: '#b9adff' }} /> Complexity metrics</div>
          <div className="rv-metric-grid">{Object.entries(complexity).map(([k, v]) => <div className="rv-metric" key={k}>
            <small>{k.replace(/_/g, ' ')}</small><b>{typeof v === 'object' ? JSON.stringify(v) : String(v ?? '—')}</b>
          </div>)}</div>
          {fileMetrics.length > 0 && <><div className="rv-section-title"><Layers size={16} style={{ color: '#8ef0cb' }} /> Per-file scores</div>
            <div className="rv-file-scores">{fileMetrics.map(m => <div className="rv-file-score" key={m.file_name}>
              <span className="rv-file-score-name"><FileCode2 size={13} style={{ verticalAlign: -2, marginRight: 7, color: '#7f9fd6' }} />{m.file_name}</span>
              <span className="rv-progress"><span style={{ width: `${m.overall_score ?? 0}%`, background: (m.overall_score ?? 0) >= 80 ? 'var(--cp-mint)' : (m.overall_score ?? 0) >= 60 ? 'var(--cp-gold)' : 'var(--cp-coral)' }} /></span>
              <span className="rv-file-score-val">{m.overall_score ?? '—'}<small>/100</small> · {m.findings_count} findings</span>
            </div>)}</div></>}
        </div>}

        {tab === 'improved' && <div>
          <div className="rv-controls">
            <div className="rv-segment">
              <button className={!showDiff ? 'active' : ''} onClick={() => setShowDiff(false)}><Code2 size={14} /> Improved code</button>
              <button className={showDiff ? 'active' : ''} onClick={() => setShowDiff(true)}><FileDiff size={14} /> Diff view</button>
            </div>
            <div className="rv-export">
              {fixes.length > 1 && <select className="rv-select" value={selectedFix} onChange={e => setSelectedFix(Number(e.target.value))}>
                {fixes.map((f, i) => <option key={i} value={i}>{f.fileName || `Fix ${i + 1}`}</option>)}
              </select>}
              <button className="rv-btn" onClick={() => onApplyFix(fixes[selectedFix]?.after || review.improved_code)}><Wand2 size={14} /> Apply to editor</button>
            </div>
          </div>
          {showDiff
            ? <DiffViewer diff={fixes[selectedFix]?.diff || fullDiff} onApply={() => onApplyFix(fixes[selectedFix]?.after || review.improved_code)} />
            : <CodeLines text={fixes[selectedFix]?.after || review.improved_code || 'No improved code was generated.'} />}
        </div>}

        {tab === 'docs' && <div className="rv-doc">{review.documentation || 'No documentation was generated.'}</div>}

        {tab === 'files' && <div>
          {(review.project_files || []).length > 0 && <><div className="rv-section-title"><FolderTree size={16} style={{ color: '#b9adff' }} /> Project files</div>
            {(review.project_files || []).map((f, i) => <div className="rv-file-card" key={i}>
              <div className="rv-file-card-head"><FileCode2 size={15} style={{ color: '#79baff' }} /><b>{f.fileName}</b><span className="hv-lang">{f.language}</span><span style={{ marginLeft: 'auto', color: 'var(--cp-text-3)', fontSize: 11 }}>{f.charCount} chars</span></div>
              <CodeLines text={f.code?.slice(0, 1500) || '// File content snapshot'} />
            </div>)}</>}
          {hints.length > 0 && <><div className="rv-section-title"><FolderTree size={16} style={{ color: '#8ef0cb' }} /> Dependency hints</div>
            <div className="rv-hints">{hints.map((h, i) => <span className="rv-hint" key={i}>{h}</span>)}</div></>}
          {!(review.project_files?.length) && !hints.length && <div className="rv-empty"><div className="rv-empty-orb"><FolderTree size={24} /></div>
            <b>No multi-file data</b><p>Add 2 or more source files to see per-file breakdowns and dependency hints.</p></div>}
        </div>}

        {tab === 'comments' && <div>
          <form className="rv-composer" onSubmit={addComment}>
            <div className="rv-avatar">U</div>
            <input className="rv-composer-input" value={commentBody} onChange={e => setCommentBody(e.target.value)} placeholder="Add a note for future you..." />
            <button className="rv-btn primary" type="submit"><Send size={14} /> Add</button>
          </form>
          {comments.length === 0 ? <div className="rv-empty"><div className="rv-empty-orb"><MessageSquare size={24} /></div>
            <b>No notes yet</b><p>Leave a comment to remember why a fix was accepted or dismissed.</p></div>
            : comments.map(c => <div className="rv-comment" key={c.id}>
              <div className="rv-avatar">{(c.user_metadata?.full_name || 'U')[0].toUpperCase()}</div>
              <div className="rv-comment-body"><div className="rv-comment-head"><b>{c.user_metadata?.full_name || 'You'}</b>
                <small>{new Date(c.created_at).toLocaleString()}</small></div><p>{c.body}</p></div>
              <button className="rv-btn icon danger" title="Delete note" onClick={() => deleteComment(c.id)}><Trash2 size={14} /></button>
            </div>)}
        </div>}
      </div>
    </div>
  </div>;
}
