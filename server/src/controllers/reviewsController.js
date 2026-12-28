import * as reviewsRepo from '../repositories/reviews.js';
import * as findingsRepo from '../repositories/findings.js';
import * as metricsRepo from '../repositories/reviewFileMetrics.js';
import * as projectsRepo from '../repositories/projects.js';
import { getProject } from '../repositories/projects.js';
import { getDb, unwrap, assertFound } from '../repositories/base.js';
import { NotFoundError } from '../errors/AppError.js';
import { orchestrateSingleReview, orchestrateProjectReview, toFindingRows } from '../services/reviewOrchestrator.js';

async function assertProjectOwned(db, userId, projectId) {
  if (!projectId) return;
  const project = await getProject(db, userId, projectId);
  if (!project) throw new NotFoundError('Project not found.');
}

async function saveReviewBundle(db, { reviewRow, findings, fileMetrics = [] }) {
  const review = await reviewsRepo.insertReview(db, reviewRow);
  try {
    const savedFindings = await findingsRepo.insertFindings(db, toFindingRows(findings, review.id, reviewRow.user_id));
    if (fileMetrics.length) {
      await metricsRepo.insertReviewFileMetrics(db, fileMetrics.map((m) => ({ ...m, review_id: review.id, user_id: reviewRow.user_id })));
    }
    return { review: { ...review, findings: savedFindings } };
  } catch (error) {
    await reviewsRepo.deleteReviewById(db, reviewRow.user_id, review.id);
    throw error;
  }
}

export async function createReview(req, res) {
  const { code, language, fileName, projectId } = req.body;
  await assertProjectOwned(req.db, req.user.id, projectId);

  const result = await orchestrateSingleReview({ code, language, fileName });
  const saved = await saveReviewBundle(req.db, {
    reviewRow: {
      user_id: req.user.id,
      project_id: projectId || null,
      language,
      file_name: fileName,
      review_type: 'code',
      overall_score: result.aiReview.overall_score,
      summary: result.aiReview.summary,
      complexity: result.complexity,
      improved_code: result.aiReview.improved_code,
      documentation: result.aiReview.documentation,
      fixes: result.fixes,
      base_code_hash: result.baseCodeHash,
      analysis_meta: result.analysisMeta
    },
    findings: result.findings
  });

  res.status(201).json({
    review: {
      ...saved.review,
      fullDiff: result.fullDiff,
      baseCodeHash: result.baseCodeHash
    },
    ...(result.aiWarning ? { warning: result.aiWarning } : {})
  });
}

export async function createProjectReview(req, res) {
  const { files, projectId } = req.body;
  await assertProjectOwned(req.db, req.user.id, projectId);

  const result = await orchestrateProjectReview({ files });
  const saved = await saveReviewBundle(req.db, {
    reviewRow: {
      user_id: req.user.id,
      project_id: projectId || null,
      language: 'multi-file',
      file_name: `${files.length} files`,
      review_type: 'project',
      overall_score: result.aiReview.overall_score,
      summary: result.aiReview.summary,
      complexity: result.complexity,
      improved_code: '',
      documentation: result.aiReview.documentation,
      project_files: files.map((f) => ({ fileName: f.fileName, language: f.language, charCount: f.code.length })),
      fixes: result.fixes,
      base_code_hash: result.baseCodeHash,
      analysis_meta: result.analysisMeta
    },
    findings: result.findings,
    fileMetrics: result.fileMetrics
  });

  // Persist file snapshots when attached to a saved project.
  if (projectId) {
    await projectsRepo.upsertProjectFiles(req.db, req.user.id, projectId, files);
  }

  res.status(201).json({
    review: {
      ...saved.review,
      fullDiff: result.fullDiff,
      dependencyHints: result.dependencyHints,
      fileMetrics: result.fileMetrics
    },
    ...(result.aiWarning ? { warning: result.aiWarning } : {})
  });
}

export function toCsv(reviews) {
  const headers = ['id', 'created_at', 'language', 'file_name', 'overall_score', 'summary'];
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [headers.join(','), ...reviews.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
}

export function toMarkdown(reviews) {
  const lines = ['# Review History', ''];
  for (const r of reviews) {
    lines.push(`## ${r.file_name || 'Untitled review'}`);
    lines.push(`- Date: ${r.created_at}`);
    lines.push(`- Language: ${r.language}`);
    lines.push(`- Score: ${r.overall_score ?? 'n/a'}/100`);
    lines.push(`- Summary: ${r.summary || ''}`);
    lines.push('');
  }
  return lines.join('\n');
}

export async function listReviews(req, res, db) {
  const client = db || req.db;
  const filters = req.validatedQuery || {};
  if (filters.format && filters.format !== 'json') {
    // Exports include all matching rows up to a reasonable cap.
    const { items } = await reviewsRepo.listReviews(client, req.user.id, { ...filters, limit: 100 });
    if (filters.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      return res.send(toCsv(items));
    }
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    return res.send(toMarkdown(items));
  }
  const page = await reviewsRepo.listReviews(client, req.user.id, filters);
  res.json(page);
}

export async function exportReview(req, res) {
  const review = await reviewsRepo.getReviewWithFindings(req.db, req.user.id, req.params.id);
  if (!review) throw new NotFoundError('Review not found.');
  const format = req.validatedQuery?.format || 'md';
  const body = format === 'csv' ? toCsv([review]) : toMarkdown([review]);
  res.setHeader('Content-Type', format === 'csv' ? 'text/csv; charset=utf-8' : 'text/markdown; charset=utf-8');
  return res.send(body);
}

export async function getReview(req, res) {
  const review = await reviewsRepo.getReviewWithFindings(req.db, req.user.id, req.params.id);
  if (!review) throw new NotFoundError('Review not found.');

  const statuses = ['open', 'accepted', 'dismissed', 'resolved'];
  const triage = Object.fromEntries(statuses.map((s) => [s, review.findings.filter((f) => f.status === s).length]));
  const fileMetrics = await metricsRepo.listReviewFileMetrics(req.db, review.id);
  const comments = await listCommentsForReview(req.db, req.user.id, review.id);

  res.json({ review: { ...review, triage, fileMetrics, comments } });
}

export async function deleteReview(req, res) {
  await reviewsRepo.deleteReviewById(req.db, req.user.id, req.params.id);
  res.json({ success: true });
}

export async function updateFindingStatus(req, res) {
  const updated = await findingsRepo.updateFinding(req.db, req.user.id, req.params.reviewId, req.params.findingId, {
    status: req.body.status,
    resolution_note: req.body.note ?? null
  });
  if (!updated) throw new NotFoundError('Finding not found.');
  res.json({ finding: updated });
}

export async function bulkUpdateFindings(req, res) {
  const updated = await findingsRepo.bulkUpdateFindings(req.db, req.user.id, req.params.reviewId, req.body.findingIds, {
    status: req.body.status,
    resolution_note: req.body.note ?? null
  });
  res.json({ findings: updated });
}

export async function updateTags(req, res) {
  const updated = await reviewsRepo.updateReviewTags(req.db, req.user.id, req.params.id, req.body.tags);
  if (!updated) throw new NotFoundError('Review not found.');
  res.json({ tags: updated.tags });
}

export async function compareReviews(req, res) {
  const [a, b] = await Promise.all([
    reviewsRepo.getReviewWithFindings(req.db, req.user.id, req.query.a),
    reviewsRepo.getReviewWithFindings(req.db, req.user.id, req.query.b)
  ]);
  if (!a || !b) throw new NotFoundError('One or both reviews were not found.');
  res.json({
    a: { id: a.id, file_name: a.file_name, overall_score: a.overall_score, complexity: a.complexity, findings: a.findings.length },
    b: { id: b.id, file_name: b.file_name, overall_score: b.overall_score, complexity: b.complexity, findings: b.findings.length },
    scoreDelta: (b.overall_score ?? 0) - (a.overall_score ?? 0)
  });
}

async function listCommentsForReview(db, userId, reviewId) {
  return unwrap(await getDb(db).from('review_comments').select('*').eq('review_id', reviewId).eq('user_id', userId).order('created_at'), 'Could not load comments.') || [];
}

export async function listComments(req, res) {
  res.json({ comments: await listCommentsForReview(req.db, req.user.id, req.params.id) });
}

export async function addComment(req, res) {
  const row = assertFound(unwrap(await getDb(req.db).from('review_comments').insert({
    review_id: req.params.id,
    user_id: req.user.id,
    body: req.body.body
  }).select().single(), 'Could not save comment.'));
  res.status(201).json({ comment: row });
}

export async function deleteComment(req, res) {
  unwrap(await getDb(req.db).from('review_comments').delete().eq('id', req.params.commentId).eq('review_id', req.params.id).eq('user_id', req.user.id), 'Could not delete comment.');
  res.json({ success: true });
}
