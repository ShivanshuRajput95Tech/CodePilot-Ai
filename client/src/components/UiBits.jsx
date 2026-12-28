export function ScoreRing({ score, size = 116, stroke = 8, showLabel = false }) {
  const value = Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : null;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = value == null ? circ : circ * (1 - value / 100);
  const color = value == null ? '#7c8aa8' : value >= 80 ? '#4bd8a8' : value >= 60 ? '#f5be63' : '#ff7d8d';
  return <div className="rv-score-ring" style={{ width: size, height: size }}>
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <defs><linearGradient id={`ring-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#8d7bff" /><stop offset="100%" stopColor={color} />
      </linearGradient></defs>
      <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} />
      <circle className="ring-fill" cx={size / 2} cy={size / 2} r={radius} stroke={`url(#ring-${size})`}
        strokeWidth={stroke} strokeDasharray={circ} strokeDashoffset={offset} />
    </svg>
    <div className="rv-score-value"><b>{value ?? '—'}</b><small>/ 100</small></div>
  </div>;
}

export function CodeLines({ text, diff = false }) {
  const lines = String(text || '').split('\n');
  return <div className="rv-code-wrap"><pre className="rv-code">{lines.map((line, i) => {
    const cls = diff
      ? line.startsWith('+') && !line.startsWith('+++') ? 'add'
        : line.startsWith('-') && !line.startsWith('---') ? 'del'
          : line.startsWith('@@') ? 'hunk' : ''
      : '';
    return <span className={`rv-code-line ${cls}`} key={i}><span className="rv-line-no">{i + 1}</span><span>{line || ' '}</span></span>;
  })}</pre></div>;
}

export function bandOf(score) {
  if (score == null) return { label: 'Unrated', cls: '' };
  if (score >= 80) return { label: 'Excellent', cls: 'mint' };
  if (score >= 60) return { label: 'Good', cls: 'gold' };
  return { label: 'Needs work', cls: 'coral' };
}
