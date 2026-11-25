import { Router } from 'express';
import {
  getPendingResources,
  approveResource,
  rejectResource,
  listAdminResources,
  setResourcePricing
} from '../controllers/adminController.js';
import { requireAdmin, requireTrainerAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireTrainerAuth, requireAdmin);

router.get('/resources/pending', getPendingResources);
router.get('/resources', listAdminResources);
router.put('/resources/:id/approve', approveResource);
router.put('/resources/:id/reject', rejectResource);
router.put('/resources/:id/pricing', setResourcePricing);

export default router;
