import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { supabaseAdmin } from '../config/supabase.js';
import { reviewWithGemini, reviewProjectWithGemini, fallbackReview } from '../services/gemini.js';
import { runStaticChecks } from '../services/staticAnalysis.js';
import { calculateComplexity } from '../services/complexity.js';
import { runSyntaxChecks } from '../services/syntaxAnalysis.js';

// Router that contains all endpoints for creating, listing, and deleting code reviews.
const router = Router();
// Require a valid logged-in user for every review endpoint in this router.
router.use(requireAuth);

// Create and store a review for a single source file/snippet.
router.post('/', async (req, res, next) => {
  try {
    // Read request input and apply defaults for optional fields.
    const { code, language = 'javascript', fileName = 'pasted-code' } = req.body || {};
    // Only allow languages that the UI and analysis pipeline are prepared to handle.
    const supportedLanguages = new Set(['javascript','typescript','python','java','cpp','c','go','rust','html','css','sql']);
    const normalizedLanguage = String(language).toLowerCase();
    if (!supportedLanguages.has(normalizedLanguage)) return res.status(400).json({ error: 'Unsupported language. Choose one of the listed languages.' });
    // Validate that code exists and is not excessively large.
    if (typeof code !== 'string' || !code.trim()) return res.status(400).json({ error: 'Please paste or upload some source code.' });
    if (code.length > 60000) return res.status(413).json({ error: 'Code is too large. Please keep each review under 60,000 characters.' });
    // Ensure the server-side database client is configured before attempting to save.
    if (!supabaseAdmin) return res.status(503).json({ error: 'Supabase database is not configured on the server.' });
    // Sanitize file name to avoid unsafe path/control characters in stored/displayed values.
    const safeFileName = String(fileName || 'pasted-code').replace(/[\\/\r\n\0]/g, '_').slice(0, 180);

    let aiReview;
    let aiWarning = '';
    try {
      // Ask Gemini for the AI portion of the review (summary, findings, suggestions, docs).
      aiReview = await reviewWithGemini({ code, language: normalizedLanguage, fileName: safeFileName });
    } catch (error) {
      // If AI fails, continue with a safe fallback so static checks still provide value.
      console.error('[reviews] AI review unavailable:', error.message);
      aiReview = fallbackReview('AI review is temporarily unavailable. Static checks only are shown below.');
      aiWarning = 'AI review is temporarily unavailable; showing static checks only.';
    }

    // Run local static and syntax checks (no code execution, parser/regex based).
    const staticFindings = [...runStaticChecks(code, normalizedLanguage, safeFileName), ...runSyntaxChecks(code, normalizedLanguage, safeFileName)];
    // Compute lightweight local complexity metrics from source text.
    const measuredComplexity = calculateComplexity(code, normalizedLanguage);
    // Prefer locally measured complexity numbers while keeping any AI notes/fields.
    const complexity = { ...aiReview.complexity, ...measuredComplexity };

    // Normalize and merge findings into a consistent shape for storage and UI rendering.
    const findings = [...staticFindings, ...aiReview.findings].map((f) => ({
      severity: ['critical','high','medium','low','info'].includes(String(f.severity).toLowerCase()) ? String(f.severity).toLowerCase() : 'info',
      issue: String(f.issue || 'Review finding').slice(0, 300),
      explanation: String(f.explanation || ''),
      suggested_fix: String(f.suggested_fix || ''),
      line_number: Number.isInteger(Number(f.line_number)) && Number(f.line_number) > 0 ? Number(f.line_number) : null,
      file_name: safeFileName,
      category: String(f.category || 'quality')
    }));

    // Save the main review record first.
    const { data: review, error: reviewError } = await supabaseAdmin
      .from('reviews')
      .insert({
        user_id: req.user.id,
        language: normalizedLanguage,
        file_name: safeFileName,
        review_type: 'code',
        overall_score: aiReview.overall_score,
        summary: aiReview.summary,
        complexity,
        improved_code: aiReview.improved_code,
        documentation: aiReview.documentation
      })
      .select()
      .single();
    if (reviewError) throw reviewError;

    // Save findings separately; if that fails, clean up the orphan review row.
    if (findings.length) {
      const rows = findings.map((f) => ({ ...f, review_id: review.id, user_id: req.user.id }));
      const { error: findingsError } = await supabaseAdmin.from('review_findings').insert(rows);
      if (findingsError) {
        await supabaseAdmin.from('reviews').delete().eq('id', review.id).eq('user_id', req.user.id);
        throw findingsError;
      }
    }

    // Return the saved review with findings (and optional AI warning) to the frontend.
    res.status(201).json({ review: { ...review, findings }, ...(aiWarning ? { warning: aiWarning } : {}) });
  } catch (error) {
    next(error);
  }
});


// Create and store a review for multiple related source files.
router.post('/project', async (req, res, next) => {
  try {
    const supportedLanguages = new Set(['javascript','typescript','python','java','cpp','c','go','rust','html','css','sql']);
    const input = req.body?.files;
    // Project review expects a small batch of files, not one file and not a huge upload.
    if (!Array.isArray(input) || input.length < 2 || input.length > 20) {
      return res.status(400).json({ error: 'Upload between 2 and 20 source files for a project review.' });
    }

    // Validate and normalize each file before running any analysis.
    const files = [];
    let totalChars = 0;
    for (const item of input) {
      const language = String(item?.language || '').toLowerCase();
      if (!supportedLanguages.has(language)) return res.status(400).json({ error: 'One or more files use an unsupported language.' });
      if (typeof item?.code !== 'string' || !item.code.trim()) return res.status(400).json({ error: 'Every project file must contain source code.' });
      const fileName = String(item.fileName || 'source').replace(/[\\/\r\n\0]/g, '_').slice(0, 180);
      totalChars += item.code.length;
      files.push({ fileName, language, code: item.code });
    }
    // Enforce a combined size limit to keep requests and prompts manageable.
    if (totalChars > 60000) return res.status(413).json({ error: 'Combined project source must be 60,000 characters or less.' });
    if (!supabaseAdmin) return res.status(503).json({ error: 'Supabase database is not configured on the server.' });

    let aiReview;
    let aiWarning = '';
    try {
      // Ask Gemini to review the files together as one connected codebase.
      aiReview = await reviewProjectWithGemini(files);
    } catch (error) {
      // Keep the endpoint useful even when the AI provider is unavailable.
      console.error('[reviews] AI project review unavailable:', error.message);
      aiReview = fallbackReview('AI review is temporarily unavailable. Static checks only are shown below.');
      aiWarning = 'AI review is temporarily unavailable; showing static checks only.';
    }

    // Run local checks per file and flatten results into one findings list.
    const staticFindings = files.flatMap(file => [
      ...runStaticChecks(file.code, file.language, file.fileName),
      ...runSyntaxChecks(file.code, file.language, file.fileName)
    ]);

    // Normalize findings and make sure each one points to a known file name.
    const findings = [...staticFindings, ...aiReview.findings].map((f) => {
      const matchedFile = files.find(file => file.fileName === f.file_name) || files[0];
      return {
        severity: ['critical','high','medium','low','info'].includes(String(f.severity).toLowerCase()) ? String(f.severity).toLowerCase() : 'info',
        issue: String(f.issue || 'Review finding').slice(0, 300),
        explanation: String(f.explanation || ''),
        suggested_fix: String(f.suggested_fix || ''),
        line_number: Number.isInteger(Number(f.line_number)) && Number(f.line_number) > 0 ? Number(f.line_number) : null,
        file_name: matchedFile.fileName,
        category: String(f.category || 'quality')
      };
    });

    // Store the project-level review summary.
    const { data: review, error: reviewError } = await supabaseAdmin.from('reviews').insert({
      user_id: req.user.id, language: 'multi-file', file_name: `${files.length} files`, review_type: 'project',
      overall_score: aiReview.overall_score, summary: aiReview.summary, complexity: aiReview.complexity,
      improved_code: '', documentation: aiReview.documentation
    }).select().single();
    if (reviewError) throw reviewError;

    // Store per-finding rows; roll back the review row if findings cannot be saved.
    if (findings.length) {
      const rows = findings.map(f => ({ ...f, review_id: review.id, user_id: req.user.id }));
      const { error: findingsError } = await supabaseAdmin.from('review_findings').insert(rows);
      if (findingsError) {
        await supabaseAdmin.from('reviews').delete().eq('id', review.id).eq('user_id', req.user.id);
        throw findingsError;
      }
    }
    res.status(201).json({ review: { ...review, findings }, ...(aiWarning ? { warning: aiWarning } : {}) });
  } catch (error) { next(error); }
});

// List recent reviews for the signed-in user (summary fields only).
router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('reviews')
      .select('id, language, file_name, overall_score, summary, created_at')
      .eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    res.json({ reviews: data || [] });
  } catch (error) { next(error); }
});

// Fetch one full review plus its findings, ensuring it belongs to the signed-in user.
router.get('/:id', async (req, res, next) => {
  try {
    const { data: review, error } = await supabaseAdmin.from('reviews').select('*')
      .eq('id', req.params.id).eq('user_id', req.user.id).single();
    if (error) return res.status(404).json({ error: 'Review not found.' });

    const { data: findings, error: findingsError } = await supabaseAdmin.from('review_findings')
      .select('*').eq('review_id', review.id).eq('user_id', req.user.id).order('created_at');
    if (findingsError) throw findingsError;
    res.json({ review: { ...review, findings: findings || [] } });
  } catch (error) { next(error); }
});

// Delete a review owned by the signed-in user (related findings are removed by DB cascade).
router.delete('/:id', async (req, res, next) => {
  try {
    const { error } = await supabaseAdmin.from('reviews').delete()
      .eq('id', req.params.id).eq('user_id', req.user.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (error) { next(error); }
});

export default router;
