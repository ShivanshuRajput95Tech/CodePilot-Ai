import { useState } from 'react';
import { Check, Copy, Wand2 } from 'lucide-react';
import { CodeLines } from './UiBits';

export function DiffViewer({ diff, onApply }) {
  const [copied, setCopied] = useState(false);
  if (!diff) return <div className="rv-empty"><b>No unified diff</b><p>This review did not produce a patch-level diff.</p></div>;
  return <div>
    <div className="rv-controls" style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--cp-text-2)', fontSize: 12 }}>
        <span style={{ color: '#8ef0cb' }}>+ added</span><span style={{ color: '#ffb2bc' }}>− removed</span><span style={{ color: '#c4b8ff' }}>@@ hunk</span>
      </div>
      <div className="rv-export">
        <button className="rv-btn" onClick={() => { navigator.clipboard?.writeText(diff); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy patch'}
        </button>
        {onApply && <button className="rv-btn primary" onClick={onApply}><Wand2 size={14} /> Apply to editor</button>}
      </div>
    </div>
    <CodeLines text={diff} diff />
  </div>;
}
