import { getDb, unwrap } from './base.js';

// Save per-file review metrics linked to a review.
export async function insertReviewFileMetrics(db, rows) {
  if (!rows.length) return [];
  return unwrap(await getDb(db).from('review_file_metrics').insert(rows).select(), 'Could not save per-file metrics.');
}

// Load per-file metrics for a review.
export async function listReviewFileMetrics(db, reviewId) {
  return unwrap(await getDb(db).from('review_file_metrics')
    .select('*').eq('review_id', reviewId).order('file_name'), 'Could not load per-file metrics.') || [];
}
