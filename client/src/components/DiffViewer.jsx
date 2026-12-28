import { Check, Copy } from 'lucide-react';

// Shows before/after unified diff for a suggested fix, with one-click apply/copy.
export function DiffViewer({ diff, onApply, onCopy, copied }) {
  if (!diff) return <div className="summary-card muted">No unified diff was produced for this review.</div>;
  const lines = diff.split('\n');
  return <div className="diff-view">
    <div className="diff-head"><b>Unified diff</b><div className="result-actions">
      <button className="secondary-btn" onClick={onCopy}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy patch'}</button>
      {onApply && <button className="primary small" onClick={onApply}>Apply to editor</button>}
    </div></div>
    <pre className="diff-code">{lines.map((l, i) => <span key={i} className={`diff-line ${l.startsWith('+') && !l.startsWith('+++') ? 'add' : l.startsWith('-') && !l.startsWith('---') ? 'del' : l.startsWith('@@') ? 'hunk' : ''}`}>{l || ' '}</span>)}</pre>
  </div>;
}
