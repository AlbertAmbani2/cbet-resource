import { mkdirSync } from 'node:fs';
import { extname } from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import {
  listResources,
  getResourceById,
  getResourceStats,
  getDepartmentCoverage,
  uploadResource
} from '../controllers/resourceController.js';
import { requireTrainerAuth } from '../middleware/authMiddleware.js';
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES, UPLOAD_DIR } from '../config/upload.js';

const router = Router();

mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => cb(null, `${uuidv4()}${extname(file.originalname).toLowerCase()}`)
  }),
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
