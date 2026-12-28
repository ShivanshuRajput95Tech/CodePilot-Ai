import { reviewWithGemini, reviewProjectWithGemini, fallbackReview } from './gemini.js';
import { calculateComplexity } from './complexity.js';
import { runAnalyzers } from './analyzers/index.js';
import { normalizeFixes, hashSource } from './diff.js';
import { extractDependencies } from './projectGraph.js';
import { SEVERITIES } from '../validators/schemas.js';

// Normalize findings from AI + local analyzers into a consistent DB/UI shape.
export function normalizeFindings(items, resolveFileName) {
  return items.map((f) => ({
    severity: SEVERITIES.includes(String(f.severity || '').toLowerCase()) ? String(f.severity).toLowerCase() : 'info',
    issue: String(f.issue || 'Review finding').slice(0, 300),
    explanation: String(f.explanation || ''),
    suggested_fix: String(f.suggested_fix || ''),
    line_number: Number.isInteger(Number(f.line_number)) && Number(f.line_number) > 0 ? Number(f.line_number) : null,
    file_name: resolveFileName(f),
    category: String(f.category || 'quality')
  }));
}

// Keep only the fields needed for a findings insert.
export function toFindingRows(findings, reviewId, userId) {
  return findings.map((f) => ({ ...f, review_id: reviewId, user_id: userId }));
}

// Compute per-file metrics/dependency hints for a multi-file project review.
export function buildProjectExtras(files, aiReview, findings) {
  const dependencyHints = extractDependencies(files);
  const fileMetrics = files.map((file) => {
    const local = runAnalyzers(file.code, file.language, file.fileName);
    const complexity = calculateComplexity(file.code, file.language);
    const aiScore = Number(aiReview.file_scores?.[file.fileName]);
    const fileFindings = findings.filter((f) => f.file_name === file.fileName);
    return {
      file_name: file.fileName,
      language: file.language,
      overall_score: Number.isFinite(aiScore) ? Math.max(0, Math.min(100, Math.round(aiScore))) : null,
      complexity,
      findings_count: fileFindings.length
    };
  });
  return { fileMetrics, dependencyHints, localFindings: [] };
}

// Create a review for a single source file/snippet.
export async function orchestrateSingleReview({ code, language, fileName }) {
  let aiReview;
  let aiWarning = '';
  try {
    aiReview = await reviewWithGemini({ code, language, fileName });
  } catch (error) {
    console.warn('[reviews] AI review unavailable:', error.message);
    aiReview = fallbackReview('AI review is temporarily unavailable. Static checks only are shown below.');
    aiWarning = 'AI review is temporarily unavailable; showing static checks only.';
  }

  const local = runAnalyzers(code, language, fileName);
  const measuredComplexity = calculateComplexity(code, language);
  const complexity = { ...aiReview.complexity, ...measuredComplexity };
  const findings = normalizeFindings([...local.findings, ...aiReview.findings], () => fileName);
  const { fixes, fullDiff } = normalizeFixes(code, fileName, aiReview.fixes, aiReview.improved_code);

  return {
    aiReview,
    aiWarning,
    findings,
    complexity,
    fixes,
    fullDiff,
    baseCodeHash: hashSource(code, language),
    analysisMeta: { analyzers: local.ran, aiModelUsed: aiWarning ? null : true }
  };
}

// Create a contextual review for multiple related files.
export async function orchestrateProjectReview({ files }) {
  let aiReview;
  let aiWarning = '';
  try {
    aiReview = await reviewProjectWithGemini(files);
  } catch (error) {
    console.warn('[reviews] AI project review unavailable:', error.message);
    aiReview = fallbackReview('AI review is temporarily unavailable. Static checks only are shown below.');
    aiWarning = 'AI review is temporarily unavailable; showing static checks only.';
  }

  const localFindings = files.flatMap((file) => runAnalyzers(file.code, file.language, file.fileName).findings);
  const findings = normalizeFindings([...localFindings, ...aiReview.findings], (f) =>
    files.find((file) => file.fileName === f.file_name)?.fileName || files[0].fileName
  );

  const combined = files.map((f) => f.code).join('\n');
  const { fixes, fullDiff } = normalizeFixes(combined, `${files.length} files`, aiReview.fixes, aiReview.improved_code);
  const { fileMetrics, dependencyHints } = buildProjectExtras(files, aiReview, findings);

  return {
    aiReview,
    aiWarning,
    findings,
    complexity: aiReview.complexity,
    fixes,
    fullDiff,
    baseCodeHash: hashSource(combined, 'multi-file'),
    analysisMeta: { analyzers: ['static-heuristics', 'parser-syntax'], fileCount: files.length, dependencyHints },
    fileMetrics,
    dependencyHints
  };
}
