import { extname } from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import {
  listResources,
  getResourceById,
  getResourceStats,
  getDepartmentCoverage,
  uploadResource
} from '../controllers/resourceController.js';
import { requireTrainerAuth } from '../middleware/authMiddleware.js';
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from '../config/upload.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const extension = extname(file.originalname).toLowerCase();
    if (ALLOWED_UPLOAD_TYPES[extension] !== file.mimetype) {
      cb(new Error('Unsupported file type'));
      return;
    }
    cb(null, true);
  }
});

/**
 * Public Resource Endpoints
 */
router.get('/', listResources);
router.get('/approved', listResources);
router.get('/departments/coverage', getDepartmentCoverage);
router.post('/upload', requireTrainerAuth, upload.single('file'), uploadResource);
router.get('/:id', getResourceById);
router.get('/:id/stats', getResourceStats);

export default router;
