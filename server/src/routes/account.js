import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { supabaseAdmin } from '../config/supabase.js';
import { ServiceUnavailableError } from '../errors/AppError.js';
import { unwrap } from '../repositories/base.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const router = Router();
router.use(requireAuth);

// Export all data belonging to the signed-in user.
router.get('/export', wrap(async (req, res) => {
  const db = req.app.locals.db || supabaseAdmin;
  if (!db) throw new ServiceUnavailableError('Supabase database is not configured on the server.');
  const [profile, projects, reviews, findings, comments] = await Promise.all([
    unwrap(await db.from('profiles').select('*').eq('id', req.user.id).single()),
    unwrap(await db.from('projects').select('*').eq('user_id', req.user.id)),
    unwrap(await db.from('reviews').select('*').eq('user_id', req.user.id)),
    unwrap(await db.from('review_findings').select('*').eq('user_id', req.user.id)),
    unwrap(await db.from('review_comments').select('*').eq('user_id', req.user.id))
  ]);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="codepilot-data-export.json"');
  res.json({ exportedAt: new Date().toISOString(), profile, projects, reviews, findings, comments });
}));

// Permanently delete the account; database cascades remove related rows.
router.delete('/', wrap(async (req, res) => {
  if (!supabaseAdmin) throw new ServiceUnavailableError('Supabase database is not configured on the server.');
  const { error } = await supabaseAdmin.auth.admin.deleteUser(req.user.id);
  if (error) throw new Error(`Could not delete account: ${error.message}`);
  res.json({ success: true });
}));

export default router;
