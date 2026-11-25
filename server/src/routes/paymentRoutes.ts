import { Router } from 'express';
import {
  getMaterialAccess,
  handleMpesaCallback,
  initiateMaterialPayment,
} from '../controllers/paymentController.js';

const router = Router();

router.post('/mpesa/stk', initiateMaterialPayment);
router.post('/mpesa/callback', handleMpesaCallback);
router.get('/materials/:resourceId/access', getMaterialAccess);

export default router;
