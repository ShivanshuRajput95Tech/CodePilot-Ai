import { useCallback, useState } from 'react';
import { apiRequest } from '../lib/api';

// Manages review history loading, server-side filtering, pagination, and mutations.
export function useReviews(token) {
  const [history, setHistory] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [filters, setFilters] = useState({ q: '', language: 'all', scoreBand: 'all' });
  const [error, setError] = useState('');

  const loadHistory = useCallback(async (overrides = {}, append = false) => {
    if (!token) return;
    const active = { ...filters, ...overrides };
    const params = new URLSearchParams();
    if (active.q) params.set('q', active.q);
    if (active.language && active.language !== 'all') params.set('language', active.language);
    if (active.scoreBand && active.scoreBand !== 'all') params.set('scoreBand', active.scoreBand);
    if (overrides.cursor) params.set('cursor', overrides.cursor);
    params.set('limit', '25');
    try {
      const data = await apiRequest(`/api/reviews?${params.toString()}`, token);
      setHistory((prev) => append ? [...prev, ...data.items] : data.items);
      setNextCursor(data.nextCursor);
    } catch (e) {
      setError(e.message);
    }
  }, [token, filters]);

  const refresh = useCallback(() => loadHistory({}, false), [loadHistory]);
  const loadMore = useCallback(() => nextCursor && loadHistory({ cursor: nextCursor }, true), [loadHistory, nextCursor]);

  const deleteReview = useCallback(async (id) => {
    await apiRequest(`/api/reviews/${id}`, token, { method: 'DELETE' });
    setHistory((prev) => prev.filter((r) => r.id !== id));
  }, [token]);

  return { history, nextCursor, filters, setFilters, error, setError, loadHistory, refresh, loadMore, deleteReview };
}
