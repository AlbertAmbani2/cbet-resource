import { Router } from 'express';
import {
  createReview,
  listReviews,
  updateReview,
  deleteReview,
  getResourceRating
} from '../controllers/reviewController.js';
import { requireTrainerAuth } from '../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

/**
 * Review Endpoints (mounted under /api/resources/:resourceId)
 */
router.post('/reviews', requireTrainerAuth, createReview);
router.get('/reviews', listReviews);
router.put('/reviews/:reviewId', requireTrainerAuth, updateReview);
router.delete('/reviews/:reviewId', requireTrainerAuth, deleteReview);
router.get('/rating', getResourceRating);

export default router;
