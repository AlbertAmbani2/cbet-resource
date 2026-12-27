import { Request, Response } from 'express';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { getClient, query } from '../db.js';
import { ALLOWED_UPLOAD_TYPES } from '../config/upload.js';
import { getSupabaseStorage, MATERIALS_BUCKET } from '../config/storage.js';
import type { AuthRequest } from '../middleware/authMiddleware.js';
import type {
  Resource,
  ApiError,
  TrainerDepartment,
  ResourceType,
  ResourceStatus,
} from '../types.js';

interface GetResourcesQuery {
  page?: string;
  limit?: string;
  department?: string;
  resourceType?: string;
  trainerId?: string;
  search?: string;
}

export interface ResourceRow {
  id: string;
  trainer_id: string;
  title: string;
  department: TrainerDepartment;
  resource_type: ResourceType;
  description: string | null;
  cbet_units: string | null;
  file_url: string;
  status: ResourceStatus;
  uploaded_at: string;
  approval_date: string | null;
  approved_by: string | null;
  rejection_reason: string | null;
  download_count: number;
  rating: number;
  price_kes: number;
  pricing_updated_at: string | null;
  last_downloaded: string | null;
  created_at: string;
  updated_at: string;
}

const DEPARTMENTS: TrainerDepartment[] = [
  'ICT',
  'Business',
  'Automotive',
  'Hospitality',
  'Construction',
  'Tourism',
  'Health',
  'Agriculture',
  'Other',
];

const RESOURCE_TYPES: ResourceType[] = [
  'lesson_plan',
  'notes',
  'scheme_of_work',
  'assessment',
  'other',
];

export function formatResourceResponse(row: ResourceRow): Resource {
  return {
    id: row.id,
    trainerId: row.trainer_id,
    title: row.title,
    department: row.department,
    resourceType: row.resource_type,
    description: row.description ?? undefined,
    tvetUnits: row.cbet_units ?? undefined,
    fileUrl: row.file_url,
    status: row.status,
    uploadedAt: row.uploaded_at,
    approvalDate: row.approval_date ?? undefined,
    approvedBy: row.approved_by ?? undefined,
    rejectionReason: row.rejection_reason ?? undefined,
    downloadCount: row.download_count,
    rating: row.rating,
    priceKes: row.price_kes,
    pricingUpdatedAt: row.pricing_updated_at ?? undefined,
    lastDownloaded: row.last_downloaded ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function uploadResource(req: Request, res: Response): Promise<void> {
  const authRequest = req as AuthRequest;
  const trainerId = authRequest.trainerId;

  if (!trainerId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: 'A file is required' });
    return;
  }

  const extension = path.extname(req.file.originalname).toLowerCase();
  const contentType = ALLOWED_UPLOAD_TYPES[extension];

  if (!contentType) {
    res.status(400).json({ error: 'Unsupported file type' });
    return;
  }

  const body = req.body as Record<string, string | undefined>;
  const title = body.title?.trim() ?? '';
  const department = body.department as TrainerDepartment;
  const resourceType = body.resourceType as ResourceType;
  const description = body.description?.trim() || null;
  const tvetUnits = body.tvetUnits?.trim() || body.cbetUnits?.trim() || null;

  if (title.length < 3 || title.length > 120) {
    res.status(400).json({ error: 'Title must be between 3 and 120 characters' });
    return;
  }

  if (!DEPARTMENTS.includes(department)) {
    res.status(400).json({ error: `Department must be one of: ${DEPARTMENTS.join(', ')}` });
    return;
  }

  if (!RESOURCE_TYPES.includes(resourceType)) {
    res.status(400).json({ error: `Resource type must be one of: ${RESOURCE_TYPES.join(', ')}` });
    return;
  }

  const resourceId = uuidv4();
  const objectPath = `resources/${resourceId}/${uuidv4()}${extension}`;
  let uploadedObjectPath: string | null = null;
  let client: Awaited<ReturnType<typeof getClient>> | null = null;

  try {
    const storage = getSupabaseStorage().storage.from(MATERIALS_BUCKET);

    const { error: uploadError } = await storage.upload(objectPath, req.file.buffer, {
      contentType,
      upsert: false,
    });

    if (uploadError) {
      throw new Error(`Storage upload failed: ${uploadError.message}`);
    }

    uploadedObjectPath = objectPath;

    client = await getClient();
    await client.query('BEGIN');

    const inserted = await client.query(
      `INSERT INTO resources (
        id, trainer_id, title, department, resource_type, description, cbet_units,
        file_url, status, uploaded_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending_review', NOW())
      RETURNING *`,
      [
        resourceId,
        trainerId,
        title,
        department,
        resourceType,
        description,
        tvetUnits,
        objectPath,
      ]
    );

    await client.query('UPDATE trainers SET total_uploads = total_uploads + 1 WHERE id = $1', [trainerId]);
    await client.query('COMMIT');

    res.status(201).json(formatResourceResponse(inserted.rows[0] as ResourceRow));
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
    }

    if (uploadedObjectPath) {
      try {
        await getSupabaseStorage()
          .storage.from(MATERIALS_BUCKET)
          .remove([uploadedObjectPath]);
      } catch (cleanupError) {
        console.error('[Controller] Storage cleanup failed:', cleanupError);
      }
    }

    console.error('[Controller] Upload resource error:', error);
    const err: ApiError = {
      error: 'Failed to upload resource',
      details: error instanceof Error ? error.message : 'Unknown error',
    };
    res.status(500).json(err);
  } finally {
    client?.release();
  }
}

export async function getMyResources(req: Request, res: Response): Promise<void> {
  const trainerId = (req as AuthRequest).trainerId;

  if (!trainerId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const { page = '1', limit = '12' } = req.query as GetResourcesQuery;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 12));
    const offset = (pageNum - 1) * limitNum;

    const countResult = await query('SELECT COUNT(*) as count FROM resources WHERE trainer_id = $1', [trainerId]);
    const total = parseInt(countResult.rows[0].count);

    const result = await query(
      `SELECT * FROM resources
       WHERE trainer_id = $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [trainerId, limitNum, offset]
    );

    res.status(200).json({
      data: (result.rows as ResourceRow[]).map(formatResourceResponse),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error('[Controller] Get my resources error:', error);
    const err: ApiError = {
      error: 'Failed to retrieve your resources',
      details: error instanceof Error ? error.message : 'Unknown error',
    };
    res.status(500).json(err);
  }
}

/**
 * GET /api/resources
 * List all approved resources with pagination and filters
 */
export async function listResources(req: Request, res: Response): Promise<void> {
  try {
    const { page = '1', limit = '12', department, resourceType, search } = req.query as GetResourcesQuery;

    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 12));
    const offset = (pageNum - 1) * limitNum;

    // Build filter clauses
    const filters: string[] = ['status = $1'];
    const params: (string | number)[] = ['approved'];

    if (department) {
      filters.push(`department = $${params.length + 1}`);
      params.push(department);
    }

    if (resourceType) {
      filters.push(`resource_type = $${params.length + 1}`);
      params.push(resourceType);
    }

    if (search) {
      filters.push(`(title ILIKE $${params.length + 1} OR description ILIKE $${params.length + 2})`);
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereClause = filters.join(' AND ');

    // Get total count
    const countResult = await query(
      `SELECT COUNT(*) as count FROM resources WHERE ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    // Get paginated results
    params.push(limitNum, offset);
    const result = await query(
      `SELECT * FROM resources
       WHERE ${whereClause}
       ORDER BY approval_date DESC, download_count DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    const resources = result.rows.map(formatResourceResponse);

    res.status(200).json({
      data: resources,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('[Controller] List resources error:', error);
    const err: ApiError = {
      error: 'Failed to retrieve resources',
      details: error instanceof Error ? error.message : 'Unknown error'
    };
    res.status(500).json(err);
  }
}

/**
 * GET /api/resources/:id
 * Get a single resource by ID
 */
export async function getResourceById(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;

    const result = await query(
      "SELECT * FROM resources WHERE id = $1 AND status = 'approved'",
      [id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Resource not found' });
      return;
    }

    const resource = formatResourceResponse(result.rows[0]);
    res.status(200).json(resource);
  } catch (error) {
    console.error('[Controller] Get resource error:', error);
    const err: ApiError = {
      error: 'Failed to retrieve resource',
      details: error instanceof Error ? error.message : 'Unknown error'
    };
    res.status(500).json(err);
  }
}

/**
 * GET /api/resources/stats/:id
 * Get resource statistics (downloads, rating, etc.)
 */
export async function getResourceStats(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;

    const result = await query(
      `SELECT id, title, download_count, rating, created_at, approval_date, status
       FROM resources WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Resource not found' });
      return;
    }

    const row = result.rows[0];
    res.status(200).json({
      id: row.id,
      title: row.title,
      downloadCount: row.download_count,
      rating: row.rating,
      createdAt: row.created_at,
      approvedAt: row.approval_date,
      status: row.status
    });
  } catch (error) {
    console.error('[Controller] Get resource stats error:', error);
    const err: ApiError = {
      error: 'Failed to retrieve resource stats',
      details: error instanceof Error ? error.message : 'Unknown error'
    };
    res.status(500).json(err);
  }
}

/**
 * GET /api/resources/departments/coverage
 * Get resource coverage by department
 */
export async function getDepartmentCoverage(req: Request, res: Response): Promise<void> {
  try {
    const result = await query(
      `SELECT department, COUNT(*) as resource_count, COUNT(DISTINCT trainer_id) as trainer_count
       FROM resources WHERE status = 'approved'
       GROUP BY department
       ORDER BY resource_count DESC`
    );

    const coverage = result.rows.map(row => ({
      department: row.department,
      resourceCount: parseInt(row.resource_count),
      trainerCount: parseInt(row.trainer_count)
    }));

    res.status(200).json({ coverage });
  } catch (error) {
    console.error('[Controller] Get department coverage error:', error);
    const err: ApiError = {
      error: 'Failed to retrieve department coverage',
      details: error instanceof Error ? error.message : 'Unknown error'
    };
    res.status(500).json(err);
  }
}
