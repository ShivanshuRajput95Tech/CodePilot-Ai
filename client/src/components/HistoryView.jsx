import { useState } from 'react';
import { ArrowRight, Download, History, RefreshCw, Search, Trash2, GitCompare } from 'lucide-react';
import { LANGUAGES } from '../lib/constants';
import { apiRequest } from '../lib/api';

function scoreBand(score) {
  if (score == null) return 'n/a';
  if (score < 60) return 'Needs work';
  if (score < 80) return 'Good';
  return 'Excellent';
}

export function HistoryView({ token, reviewsHook, onOpenReview }) {
  const { history, nextCursor, filters, setFilters, loadHistory, loadMore, refresh, deleteReview } = reviewsHook;
  const [selected, setSelected] = useState([]);
  const [comparison, setComparison] = useState(null);
  const [busy, setBusy] = useState(false);

  function toggleCompare(id) {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id].slice(-2));
  }

  async function compare() {
    if (selected.length !== 2) return;
    setBusy(true);
    try { setComparison(await apiRequest(`/api/reviews/compare?a=${selected[0]}&b=${selected[1]}`, token)); }
    finally { setBusy(false); }
  }

  async function exportAll(format) {
    const text = await apiRequest(`/api/reviews?format=${format}`, token, { raw: true });
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `codepilot-history.${format === 'md' ? 'md' : 'csv'}`; a.click();
    URL.revokeObjectURL(url);
  }

  return <section className="panel history-panel">
    <div className="panel-head"><div className="panel-title"><div className="panel-icon"><History size={16} /></div><div><b>Review history</b><small>Search, compare, and export past reviews</small></div></div>
      <div className="result-actions">
        <button className="secondary-btn" onClick={refresh}><RefreshCw size={14} /> Refresh</button>
        <button className="secondary-btn" onClick={() => exportAll('csv')}><Download size={14} /> CSV</button>
        <button className="secondary-btn" onClick={() => exportAll('md')}><Download size={14} /> Markdown</button>
      </div>
    </div>

    <form className="history-toolbar" onSubmit={e => { e.preventDefault(); loadHistory({ q: filters.q, language: filters.language, scoreBand: filters.scoreBand, cursor: null }); }}>
      <div className="search-box"><Search size={15} /><input value={filters.q} onChange={e => setFilters(f => ({ ...f, q: e.target.value }))} placeholder="Search by file, language, or summary..." /></div>
      <div className="history-filters">
        <select value={filters.language} onChange={e => { const language = e.target.value; setFilters(f => ({ ...f, language })); loadHistory({ language, cursor: null }); }}>
          <option value="all">All languages</option>{LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <select value={filters.scoreBand} onChange={e => { const scoreBand = e.target.value; setFilters(f => ({ ...f, scoreBand })); loadHistory({ scoreBand, cursor: null }); }}>
          <option value="all">All scores</option><option value="high">Needs work (&lt;60)</option><option value="medium">Good (60-79)</option><option value="low">Excellent (80+)</option>
        </select>
        <button className="primary small" type="submit">Search</button>
        <button className="secondary-btn" type="button" onClick={compare} disabled={selected.length !== 2 || busy}><GitCompare size={14} /> Compare {selected.length}/2</button>
      </div>
    </form>

    {comparison && <div className="comparison-card"><b>Comparison</b>
      <div className="comparison-grid"><div><small>Before</small><b>{comparison.a?.overall_score ?? '—'}</b><span>{comparison.a?.file_name || 'Review A'}</span></div>
        <ArrowRight size={18} /><div><small>After</small><b>{comparison.b?.overall_score ?? '—'}</b><span>{comparison.b?.file_name || 'Review B'}</span></div>
        <div className="delta"><small>Score delta</small><b>{comparison.scoreDelta > 0 ? '+' : ''}{comparison.scoreDelta}</b><span>{(comparison.b.findings - comparison.a.findings) > 0 ? '+' : ''}{comparison.b.findings - comparison.a.findings} findings</span></div>
      </div>
    </div>}

    {history.length === 0 ? <div className="summary-card muted">No reviews match your filters yet.</div> : history.map(r => <div className="history-row" key={r.id}>
      <label className="compare-check"><input type="checkbox" checked={selected.includes(r.id)} onChange={() => toggleCompare(r.id)} /></label>
      <div className="history-score">{r.overall_score ?? '—'}</div>
      <div className="history-main" onClick={() => onOpenReview(r.id)}><b>{r.file_name || `${r.project_files?.length || 0} project files`}</b>
        <small>{r.language} · {scoreBand(r.overall_score)} · {new Date(r.created_at).toLocaleString()}</small>
        {(r.tags || []).length > 0 && <div className="history-tags">{r.tags.map(t => <span className="tag-chip static" key={t}>{t}</span>)}</div>}
      </div>
      <button className="icon-btn" title="Open review" onClick={() => onOpenReview(r.id)}><ArrowRight size={16} /></button>
      <button className="icon-btn danger" title="Delete review" onClick={() => deleteReview(r.id)}><Trash2 size={15} /></button>
    </div>)}

    {nextCursor && <button className="secondary-btn full" style={{ marginTop: 14 }} onClick={loadMore}>Load more reviews</button>}
  </section>;
}
