import { Request, Response } from 'express';
import { query } from '../db.js';
import type { AuthRequest } from '../middleware/authMiddleware.js';
import type { ApiError, TrainerDepartment } from '../types.js';
import { formatResourceResponse, type ResourceRow } from './resourceController.js';

interface PendingResourceRow extends ResourceRow {
  trainer_name: string;
  trainer_department: TrainerDepartment;
}

function parseCount(value: unknown): number {
  return parseInt(String(value ?? '0')) || 0;
}

async function respondWhenNotPending(resourceId: string, res: Response): Promise<void> {
  const existing = await query('SELECT status FROM resources WHERE id = $1', [resourceId]);

  if (existing.rows.length === 0) {
    res.status(404).json({ error: 'Resource not found' });
    return;
  }

  res.status(409).json({
    error: `Resource is ${existing.rows[0].status} and cannot be moderated`,
  });
}

export async function getPendingResources(_req: Request, res: Response): Promise<void> {
  try {
    const result = await query(
      `SELECT r.*, t.full_name AS trainer_name, t.department AS trainer_department
       FROM resources r
       JOIN trainers t ON t.id = r.trainer_id
       WHERE r.status = 'pending_review'
       ORDER BY r.created_at ASC`
    );

    const statsResult = await query(
      `SELECT
        COUNT(*) FILTER (WHERE status = 'pending_review') AS pending,
        COUNT(*) FILTER (WHERE status = 'approved') AS approved,
        COUNT(*) FILTER (WHERE status = 'rejected') AS rejected
       FROM resources`
    );

    const stats = statsResult.rows[0];
    const data = (result.rows as PendingResourceRow[]).map(row => ({
      ...formatResourceResponse(row),
      trainerName: row.trainer_name,
      trainerDepartment: row.trainer_department,
    }));

    res.status(200).json({
      data,
      stats: {
        pending: parseCount(stats.pending),
        approved: parseCount(stats.approved),
        rejected: parseCount(stats.rejected),
      },
    });
  } catch (error) {
    console.error('[Controller] Get pending resources error:', error);
    const err: ApiError = {
      error: 'Failed to retrieve pending resources',
      details: error instanceof Error ? error.message : 'Unknown error',
    };
    res.status(500).json(err);
  }
}

export async function approveResource(req: Request, res: Response): Promise<void> {
  const adminId = (req as AuthRequest).trainerId;
  const { id } = req.params;

  if (!adminId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const result = await query(
      `UPDATE resources
       SET status = 'approved', approval_date = NOW(), approved_by = $2,
           rejection_reason = NULL, updated_at = NOW()
       WHERE id = $1 AND status = 'pending_review'
       RETURNING *`,
      [id, adminId]
    );

    if (result.rows.length === 0) {
      await respondWhenNotPending(id, res);
      return;
    }

    res.status(200).json(formatResourceResponse(result.rows[0] as ResourceRow));
  } catch (error) {
    console.error('[Controller] Approve resource error:', error);
    const err: ApiError = {
      error: 'Failed to approve resource',
      details: error instanceof Error ? error.message : 'Unknown error',
    };
    res.status(500).json(err);
  }
}

export async function rejectResource(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const body = req.body as { reason?: unknown };
  const reason = typeof body.reason === 'string' && body.reason.trim()
    ? body.reason.trim().slice(0, 500)
    : null;

  try {
    const result = await query(
      `UPDATE resources
       SET status = 'rejected', rejection_reason = $2, approval_date = NULL,
           approved_by = NULL, updated_at = NOW()
       WHERE id = $1 AND status = 'pending_review'
       RETURNING *`,
      [id, reason]
    );

    if (result.rows.length === 0) {
      await respondWhenNotPending(id, res);
      return;
    }

    res.status(200).json(formatResourceResponse(result.rows[0] as ResourceRow));
  } catch (error) {
    console.error('[Controller] Reject resource error:', error);
    const err: ApiError = {
      error: 'Failed to reject resource',
      details: error instanceof Error ? error.message : 'Unknown error',
    };
    res.status(500).json(err);
  }
}

export async function listAdminResources(req: Request, res: Response): Promise<void> {
  const { status = 'all' } = req.query as { status?: string };
  const allowedStatuses = ['all', 'pending_review', 'approved', 'rejected'];

  if (!allowedStatuses.includes(status)) {
    res.status(400).json({ error: `Status must be one of: ${allowedStatuses.join(', ')}` });
    return;
  }

  try {
    const whereClause = status === 'all' ? '' : 'WHERE r.status = $1';
    const result = await query(
      `SELECT r.*, t.full_name AS trainer_name, t.department AS trainer_department
       FROM resources r
       JOIN trainers t ON t.id = r.trainer_id
       ${whereClause}
       ORDER BY r.created_at DESC`,
      status === 'all' ? [] : [status]
    );

    const statsResult = await query(
      `SELECT
        COUNT(*) FILTER (WHERE status = 'pending_review') AS pending,
        COUNT(*) FILTER (WHERE status = 'approved') AS approved,
        COUNT(*) FILTER (WHERE status = 'rejected') AS rejected,
        COUNT(*) FILTER (WHERE status = 'approved' AND price_kes > 0) AS paid
       FROM resources`
    );

    const data = (result.rows as PendingResourceRow[]).map(row => ({
      ...formatResourceResponse(row),
      trainerName: row.trainer_name,
      trainerDepartment: row.trainer_department,
    }));
    const stats = statsResult.rows[0];

    res.status(200).json({
      data,
      stats: {
        pending: parseCount(stats.pending),
        approved: parseCount(stats.approved),
        rejected: parseCount(stats.rejected),
        paid: parseCount(stats.paid),
      },
    });
  } catch (error) {
    console.error('[Controller] List admin resources error:', error);
    const err: ApiError = {
      error: 'Failed to retrieve resources',
      details: error instanceof Error ? error.message : 'Unknown error',
    };
    res.status(500).json(err);
  }
}

export async function setResourcePricing(req: Request, res: Response): Promise<void> {
  const adminId = (req as AuthRequest).trainerId;
  const { id } = req.params;
  const { priceKes } = req.body as { priceKes?: unknown };

  if (!adminId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  if (typeof priceKes !== 'number' || !Number.isInteger(priceKes) || priceKes < 0 || priceKes > 1000000) {
    res.status(400).json({ error: 'priceKes must be an integer between 0 and 1000000' });
    return;
  }

  try {
    const result = await query(
      `UPDATE resources
       SET price_kes = $2, pricing_updated_at = NOW(), pricing_updated_by = $3, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, priceKes, adminId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Resource not found' });
      return;
    }

    res.status(200).json(formatResourceResponse(result.rows[0] as ResourceRow));
  } catch (error) {
    console.error('[Controller] Set resource pricing error:', error);
    const err: ApiError = {
      error: 'Failed to update resource pricing',
      details: error instanceof Error ? error.message : 'Unknown error',
    };
    res.status(500).json(err);
  }
}
