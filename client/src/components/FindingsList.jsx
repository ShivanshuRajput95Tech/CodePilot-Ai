import { useState } from 'react';
import { Check, Copy, FileCode2, ShieldAlert, ThumbsDown, X } from 'lucide-react';

const STATUSES = ['open', 'accepted', 'dismissed', 'resolved'];
const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info'];

export function FindingsList({ findings, onTriage, selectedFile, onFileFilter }) {
  const [severityFilter, setSeverityFilter] = useState('all');
  const [copiedId, setCopiedId] = useState(null);
  const open = findings.filter(f => f.status === 'open').length;
  const done = findings.length - open;
  const countBySev = Object.fromEntries(SEVERITIES.map(s => [s, findings.filter(f => f.severity === s).length]));
  const files = [...new Set(findings.map(f => f.file_name).filter(Boolean))];

  const visible = findings.filter(f =>
    (severityFilter === 'all' || f.severity === severityFilter) &&
    (selectedFile === 'all' || !selectedFile || f.file_name === selectedFile)
  );

  return <div>
    <div className="rv-triage-head">
      <span className="rv-triage-label"><b>{open}</b> open · <b>{done}/{findings.length}</b> triaged</span>
      <span className="rv-progress"><span style={{ width: `${findings.length ? (done / findings.length) * 100 : 0}%` }} /></span>
      <span className="rv-triage-pct">{findings.length ? Math.round((done / findings.length) * 100) : 100}%</span>
    </div>

    <div className="rv-controls">
      <div className="rv-segment">
        <button className={severityFilter === 'all' ? 'active' : ''} onClick={() => setSeverityFilter('all')}>All <span className="rv-tab-count">{findings.length}</span></button>
        {SEVERITIES.filter(s => countBySev[s] > 0).map(s => <button key={s} className={severityFilter === s ? 'active' : ''} onClick={() => setSeverityFilter(s)}>
          {s} <span className="rv-tab-count">{countBySev[s]}</span>
        </button>)}
      </div>
      {files.length > 1 && <select className="rv-select" value={selectedFile || 'all'} onChange={e => onFileFilter(e.target.value)}>
        <option value="all">All files</option>{files.map(f => <option key={f} value={f}>{f}</option>)}
      </select>}
    </div>

    {visible.length === 0 ? <div className="rv-empty"><div className="rv-empty-orb"><ShieldAlert size={24} /></div>
      <b>{findings.length === 0 ? 'Looking good!' : 'No findings match this filter'}</b>
      <p>{findings.length === 0 ? 'No issues were returned for this review.' : 'Try a different severity or file filter.'}</p>
    </div> : <div className="rv-findings">{visible.map((f, idx) => <div className={`rv-finding sev-${f.severity} status-${f.status || 'open'}`} key={f.id || idx}>
      <div className="rv-finding-top">
        <span className="rv-sev-pill"><span className="rv-sev-dot" />{f.severity}</span>
        <span className="rv-finding-cat">{f.category || 'quality'}</span>
        {f.file_name && <span className="rv-finding-file"><FileCode2 size={12} /> {f.file_name}{f.line_number ? `:${f.line_number}` : ''}</span>}
      </div>
      <div className="rv-finding-title">{f.issue}</div>
      <p className="rv-finding-desc">{f.explanation}</p>
      {f.suggested_fix && <div className="rv-fix">
        <div className="rv-fix-head"><span>Suggested fix</span>
          <button className="rv-btn" style={{ padding: '3px 8px', fontSize: 10 }} onClick={() => { navigator.clipboard?.writeText(f.suggested_fix); setCopiedId(f.id || idx); setTimeout(() => setCopiedId(null), 1500); }}>
            {copiedId === (f.id || idx) ? <Check size={12} /> : <Copy size={12} />} {copiedId === (f.id || idx) ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre>{f.suggested_fix}</pre>
      </div>}
      <div className="rv-finding-foot">
        <div className="rv-finding-meta">
          <span>{f.status === 'accepted' ? <Check size={12} style={{ verticalAlign: -2, marginRight: 4, color: '#6fb6ff' }} /> : f.status === 'dismissed' ? <X size={12} style={{ verticalAlign: -2, marginRight: 4 }} /> : f.status === 'resolved' ? <Check size={12} style={{ verticalAlign: -2, marginRight: 4, color: '#4bd8a8' }} /> : <ThumbsDown size={12} style={{ verticalAlign: -2, marginRight: 4 }} />}{f.status || 'open'}</span>
          {f.line_number && <span>Line {f.line_number}</span>}
        </div>
        <div className="rv-status-group">{STATUSES.map(s => <button key={s} data-status={s}
          className={`rv-status-btn ${(f.status || 'open') === s ? 'active' : ''}`}
          onClick={() => (f.status || 'open') !== s && onTriage(f, s)}>{s}</button>)}</div>
      </div>
    </div>)}</div>}
  </div>;
}
