import { getDb, unwrap, assertFound } from './base.js';

const REVIEW_LIST_FIELDS = 'id, language, file_name, review_type, overall_score, summary, complexity, project_id, tags, created_at';

// Insert a review row and return it.
export async function insertReview(db, row) {
  return assertFound(unwrap(await getDb(db).from('reviews').insert(row).select().single(), 'Could not save review.'));
}

// Insert finding rows in one batch.
export async function insertFindings(db, rows) {
  if (!rows.length) return [];
  return unwrap(await getDb(db).from('review_findings').insert(rows).select(), 'Could not save findings.');
}

// Delete a review (findings cascade via FK) scoped to the owner.
export async function deleteReviewById(db, userId, reviewId) {
  unwrap(await getDb(db).from('reviews').delete().eq('id', reviewId).eq('user_id', userId), 'Could not delete review.');
}

// List reviews for a user with optional server-side filters and keyset pagination.
export async function listReviews(db, userId, filters = {}) {
  let query = getDb(db).from('reviews').select(REVIEW_LIST_FIELDS).eq('user_id', userId);

  if (filters.q) query = query.or(`file_name.ilike.%${escapeLike(filters.q)}%,summary.ilike.%${escapeLike(filters.q)}%`);
  if (filters.language && filters.language !== 'all') query = query.eq('language', filters.language);
  if (filters.projectId) query = query.eq('project_id', filters.projectId);
  if (filters.scoreBand === 'high') query = query.lt('overall_score', 60);
  if (filters.scoreBand === 'medium') query = query.gte('overall_score', 60).lt('overall_score', 80);
  if (filters.scoreBand === 'low') query = query.gte('overall_score', 80);
  if (filters.cursor) query = query.lt('created_at', filters.cursor);

  const rows = unwrap(await query.order('created_at', { ascending: false }).limit(filters.limit + 1), 'Could not list reviews.') || [];
  const hasMore = rows.length > filters.limit;
  const items = hasMore ? rows.slice(0, filters.limit) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1]?.created_at || null : null };
}

// Fetch a single review with its findings, scoped to the owner.
export async function getReviewWithFindings(db, userId, reviewId) {
  const review = unwrap(await getDb(db).from('reviews').select('*').eq('id', reviewId).eq('user_id', userId).single(), 'Could not load review.');
  if (!review) return null;
  const findings = unwrap(await getDb(db).from('review_findings').select('*').eq('review_id', reviewId).eq('user_id', userId).order('created_at'), 'Could not load findings.') || [];
  return { ...review, findings };
}

// Update tags on a review.
export async function updateReviewTags(db, userId, reviewId, tags) {
  return assertFound(unwrap(
    await getDb(db).from('reviews').update({ tags }).eq('id', reviewId).eq('user_id', userId).select('id, tags').single(),
    'Could not update tags.'
  ));
}

function escapeLike(value) {
  return String(value).replace(/[%_,]/g, (ch) => `\\${ch}`);
}
