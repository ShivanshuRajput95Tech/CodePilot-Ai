import { useState } from 'react';
import {
  ArrowRight, Clock3, Download, GitCompare, History, RefreshCw,
  Search, Sparkles, Trash2, Check
} from 'lucide-react';
import { LANGUAGES } from '../lib/constants';
import { apiRequest } from '../lib/api';
import { bandOf } from './UiBits';

function ringClass(score) {
  if (score == null) return '';
  return score >= 80 ? 'band-good' : score >= 60 ? 'band-mid' : 'band-low';
}

function bandTextClass(score) {
  if (score == null) return '';
  return score >= 80 ? 'band-mint' : score >= 60 ? 'band-gold' : 'band-coral';
}

export function HistoryView({ token, reviewsHook, onOpenReview, onStartReview }) {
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

  const band = filters.scoreBand;

  return <div className="hv">
    <div className="rv-panel hv-toolbar-panel">
      <form className="hv-toolbar-top" onSubmit={e => { e.preventDefault(); loadHistory({ q: filters.q, language: filters.language, scoreBand: filters.scoreBand, cursor: null }); }}>
        <div className="hv-search"><Search size={17} />
          <input value={filters.q} onChange={e => setFilters(f => ({ ...f, q: e.target.value }))} placeholder="Search by file, language, or summary..." />
          <span className="hv-search-kbd">↵</span>
        </div>
        <div className="hv-toolbar-actions">
          <button className="rv-btn" type="button" onClick={refresh}><RefreshCw size={14} /> Refresh</button>
          <button className="rv-btn" type="button" onClick={() => exportAll('csv')}><Download size={14} /> CSV</button>
          <button className="rv-btn" type="button" onClick={() => exportAll('md')}><Download size={14} /> Markdown</button>
          <button className="rv-btn primary" type="submit"><Search size={14} /> Search</button>
        </div>
      </form>

      <div className="hv-filter-row">
        <span className="hv-filter-label">Filter</span>
        <select className="rv-select" aria-label="Filter by language" value={filters.language} onChange={e => { const language = e.target.value; setFilters(f => ({ ...f, language })); loadHistory({ language, cursor: null }); }}>
          <option value="all">All languages</option>{LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <div className="rv-segment">
          {[['all', 'All scores'], ['high', 'Needs work'], ['medium', 'Good'], ['low', 'Excellent']].map(([id, label]) => <button
            key={id} type="button" className={band === id ? 'active' : ''}
            onClick={() => { setFilters(f => ({ ...f, scoreBand: id })); loadHistory({ scoreBand: id, cursor: null }); }}>{label}</button>)}
        </div>
        <button type="button" className={`rv-btn hv-compare-btn ${selected.length === 2 ? 'active' : ''}`} onClick={compare} disabled={selected.length !== 2 || busy} style={{ marginLeft: 'auto' }}>
          <GitCompare size={14} /> Compare <span className="hv-compare-badge">{selected.length}/2</span>
        </button>
      </div>
    </div>

    {comparison && <div className="hv-compare">
      <h3><GitCompare size={17} /> Review comparison</h3>
      <div className="hv-compare-grid">
        <div className="hv-compare-side"><span className="hv-score band-good" style={{ width: 46, height: 46 }}><b style={{ fontSize: 14 }}>{comparison.a?.overall_score ?? '—'}</b></span>
          <div><small>Before</small><b>{comparison.a?.overall_score ?? '—'}</b><span>{comparison.a?.file_name || 'Review A'} · {comparison.a?.findings} findings</span></div></div>
        <ArrowRight size={20} className="hv-compare-arrow" />
        <div className="hv-compare-side"><span className="hv-score band-good" style={{ width: 46, height: 46 }}><b style={{ fontSize: 14 }}>{comparison.b?.overall_score ?? '—'}</b></span>
          <div><small>After</small><b>{comparison.b?.overall_score ?? '—'}</b><span>{comparison.b?.file_name || 'Review B'} · {comparison.b?.findings} findings</span></div></div>
        <div className="hv-compare-delta"><small>Score delta</small><b>{comparison.scoreDelta > 0 ? '+' : ''}{comparison.scoreDelta}</b>
          <span>{(comparison.b.findings - comparison.a.findings) > 0 ? '+' : ''}{comparison.b.findings - comparison.a.findings} findings</span></div>
      </div>
    </div>}

    {history.length === 0 ? <div className="rv-panel hv-empty">
      <div className="hv-empty-orb"><History size={28} /></div>
      <h3>No reviews found</h3>
      <p>Run your first code review to see scores, findings, and improvements here.</p>
      <button className="rv-btn primary" onClick={onStartReview}><Sparkles size={14} /> Start a review</button>
    </div> : <div className="hv-list">{history.map(r => {
      const b = bandOf(r.overall_score);
      const isSelected = selected.includes(r.id);
      return <div className={`hv-item ${isSelected ? 'selected' : ''}`} key={r.id}>
        <div className={`hv-score ${ringClass(r.overall_score)}`}>
          <svg width="64" height="64" viewBox="0 0 64 64">
            <circle className="ring-track" cx="32" cy="32" r="28" />
            <circle className="ring-fill" cx="32" cy="32" r="28" strokeDasharray={2 * Math.PI * 28}
              strokeDashoffset={2 * Math.PI * 28 * (1 - (r.overall_score ?? 0) / 100)} />
          </svg>
          <b>{r.overall_score ?? '—'}</b>
        </div>
        <div className="hv-info" onClick={() => onOpenReview(r.id)}>
          <div className="hv-item-title"><h3>{r.file_name || `${r.project_files?.length || 0} project files`}</h3>
            <span className="hv-lang">{r.language}</span></div>
          <div className="hv-sub">
            <span className={`band-${b.cls || 'muted'}`}>{b.label}</span><span className="dot" />
            <span><Clock3 size={11} style={{ verticalAlign: -1, marginRight: 4 }} />{new Date(r.created_at).toLocaleString()}</span>
          </div>
          {r.summary && <p className="hv-summary-line">{r.summary}</p>}
          {(r.tags || []).length > 0 && <div className="hv-item-tags">{r.tags.map(t => <span className="tag-chip static" key={t}>{t}</span>)}</div>}
        </div>
        <div className="hv-item-actions">
          <button className={`rv-btn ${isSelected ? 'active' : ''}`} onClick={() => toggleCompare(r.id)} title="Select for comparison">
            {isSelected ? <Check size={14} /> : <GitCompare size={14} />} {isSelected ? 'Selected' : 'Compare'}
          </button>
          <button className="rv-btn icon" onClick={() => onOpenReview(r.id)} title="Open review"><ArrowRight size={16} /></button>
          <button className="rv-btn icon danger" onClick={() => deleteReview(r.id)} title="Delete review"><Trash2 size={15} /></button>
        </div>
      </div>;
    })}</div>}

    {nextCursor && <div className="hv-loadmore"><button className="rv-btn" onClick={loadMore}><Sparkles size={14} /> Load more reviews</button></div>}
  </div>;
}
