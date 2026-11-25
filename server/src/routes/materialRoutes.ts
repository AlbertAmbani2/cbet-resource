import { Router } from 'express';
import { downloadMaterial } from '../controllers/downloadController.js';

const router = Router();

router.get('/:id/download', downloadMaterial);

export default router;
