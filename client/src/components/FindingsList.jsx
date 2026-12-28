import { Check, Download, ExternalLink, FileDiff, MessageSquare, ThumbsDown, X } from 'lucide-react';

const STATUSES = ['open', 'accepted', 'dismissed', 'resolved'];

// Displays review findings with inline triage controls and notes.
export function FindingsList({ findings, onTriage, selectedFile }) {
  const visible = selectedFile && selectedFile !== 'all' ? findings.filter(f => f.file_name === selectedFile) : findings;
  const open = findings.filter(f => f.status === 'open').length;
  const done = findings.length - open;
  return <div>
    <div className="triage-bar"><span>{open} open</span><span className="triage-progress"><span style={{ width: `${findings.length ? (done / findings.length) * 100 : 0}%` }} /></span><span>{done}/{findings.length} triaged</span></div>
    {visible.length === 0 ? <div className="summary-card muted">No findings for this selection.</div> : visible.map((f, idx) => <div className={`finding severity-${f.severity} finding-${f.status}`} key={f.id || idx}>
      <div className="severity-row"><span className="severity-tag">{f.severity}</span><span className="finding-cat">{f.category || 'quality'}</span>
        {f.file_name && <span className="finding-file">{f.file_name}{f.line_number ? `:${f.line_number}` : ''}</span>}
        <select className="triage-select" value={f.status || 'open'} onChange={e => onTriage(f, e.target.value)}>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="finding-title"><b>{f.issue}</b></div>
      <p>{f.explanation}</p>
      {f.suggested_fix && <pre className="code-output">{f.suggested_fix}</pre>}
      <div className="finding-meta"><span>{f.status === 'accepted' ? <Check size={13} /> : f.status === 'dismissed' ? <X size={13} /> : <ThumbsDown size={13} />} {f.status || 'open'}</span></div>
    </div>)}
  </div>;
}
