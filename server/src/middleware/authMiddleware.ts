import { Request, Response, NextFunction } from 'express';
import { query } from '../db.js';

export interface AuthRequest extends Request {
  trainerId?: string;
  isAdmin?: boolean;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function requireTrainerAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const trainerId = req.headers['x-trainer-id'] as string | undefined;

  if (!trainerId || typeof trainerId !== 'string' || trainerId.trim().length === 0) {
    res.status(401).json({ error: 'Unauthorized: x-trainer-id header is required' });
    return;
  }

  if (!UUID_PATTERN.test(trainerId)) {
    res.status(401).json({ error: 'Unauthorized: invalid trainer id' });
    return;
  }

  try {
    const result = await query('SELECT id, is_admin FROM trainers WHERE id = $1', [trainerId]);

    if (result.rows.length === 0) {
      res.status(401).json({ error: 'Unauthorized: trainer not found' });
      return;
    }

    const authRequest = req as AuthRequest;
    authRequest.trainerId = result.rows[0].id as string;
    authRequest.isAdmin = Boolean(result.rows[0].is_admin);
    next();
  } catch (error) {
    console.error('[Auth] Trainer lookup failed:', error);
    res.status(500).json({ error: 'Failed to authenticate trainer' });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!(req as AuthRequest).isAdmin) {
    res.status(403).json({ error: 'Forbidden: admin access required' });
    return;
  }

  next();
}

export function requireTrainerOwnership(req: Request, res: Response, next: NextFunction): void {
  const authRequest = req as AuthRequest;
  const authTrainerId = authRequest.trainerId;
  const targetTrainerId = req.params.id;

  if (!authTrainerId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  if (authTrainerId !== targetTrainerId) {
    res.status(403).json({ error: 'Forbidden: trainer may only modify their own profile' });
    return;
  }

  next();
}
