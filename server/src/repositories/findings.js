import { getDb, unwrap, assertFound } from './base.js';

// Insert finding rows in one batch.
export async function insertFindings(db, rows) {
  if (!rows.length) return [];
  return unwrap(await getDb(db).from('review_findings').insert(rows).select(), 'Could not save findings.');
}

// Update status/note on a single finding owned by the user.
export async function updateFinding(db, userId, reviewId, findingId, changes) {
  return assertFound(unwrap(
    await getDb(db).from('review_findings')
      .update({ ...changes, updated_at: new Date().toISOString() })
      .eq('id', findingId).eq('review_id', reviewId).eq('user_id', userId)
      .select().single(),
    'Could not update finding.'
  ));
}

// Bulk update findings by ID within a review owned by the user.
export async function bulkUpdateFindings(db, userId, reviewId, findingIds, changes) {
  return unwrap(await getDb(db).from('review_findings')
    .update({ ...changes, updated_at: new Date().toISOString() })
    .in('id', findingIds).eq('review_id', reviewId).eq('user_id', userId)
    .select(), 'Could not update findings.') || [];
}

// List all findings for a review (used for triage summary).
export async function listFindingsForReview(db, userId, reviewId) {
  return unwrap(await getDb(db).from('review_findings')
    .select('id, status').eq('review_id', reviewId).eq('user_id', userId), 'Could not load findings.') || [];
}
