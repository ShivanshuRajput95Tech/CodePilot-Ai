import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { supabaseAdmin } from '../config/supabase.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { perUserReviewLimit } from '../middleware/requestContext.js';
import * as controller from '../controllers/reviewsController.js';
import {
  createReviewSchema,
  createProjectReviewSchema,
  listReviewsQuerySchema,
  updateFindingSchema,
  bulkUpdateFindingsSchema,
  updateTagsSchema,
  commentSchema
} from '../validators/schemas.js';
import { BadRequestError } from '../errors/AppError.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const router = Router();

router.use(requireAuth);
router.use((req, _res, next) => { req.db = req.app.locals.db || supabaseAdmin; next(); });

// Static paths must be registered before parameterized /:id routes.
router.get('/compare', validateQuery(listReviewsQuerySchema), wrap(async (req, res) => {
  if (!req.query.a || !req.query.b) throw new BadRequestError('Provide both "a" and "b" review IDs to compare.');
  req.validatedQuery = { ...req.validatedQuery, a: req.query.a, b: req.query.b };
  return controller.compareReviews(req, res);
}));

router.post('/', perUserReviewLimit, validateBody(createReviewSchema), wrap(controller.createReview));
router.post('/project', perUserReviewLimit, validateBody(createProjectReviewSchema), wrap(controller.createProjectReview));
router.get('/', validateQuery(listReviewsQuerySchema), wrap(controller.listReviews));
router.get('/:id/export', validateQuery(listReviewsQuerySchema), wrap(controller.exportReview));
router.get('/:id', wrap(controller.getReview));
router.delete('/:id', wrap(controller.deleteReview));

router.patch('/:id/tags', validateBody(updateTagsSchema), wrap(controller.updateTags));

router.patch('/:reviewId/findings/bulk', validateBody(bulkUpdateFindingsSchema), wrap(controller.bulkUpdateFindings));
router.patch('/:reviewId/findings/:findingId', validateBody(updateFindingSchema), wrap(controller.updateFindingStatus));

router.get('/:id/comments', wrap(controller.listComments));
router.post('/:id/comments', validateBody(commentSchema), wrap(controller.addComment));
router.delete('/:id/comments/:commentId', wrap(controller.deleteComment));

export default router;
