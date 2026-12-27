import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db.js';
import { ApiError, TrainerDepartment } from '../types.js';
import { signAuthToken, signGoogleSignupToken, verifyGoogleSignupToken } from '../config/auth.js';
import { verifyGoogleIdToken } from '../config/googleAuth.js';

const VALID_DEPARTMENTS: TrainerDepartment[] = [
  'ICT', 'Business', 'Automotive', 'Hospitality',
  'Construction', 'Tourism', 'Health', 'Agriculture', 'Other'
];

interface TrainerRow {
  id: string;
  email: string;
  full_name: string;
  department: TrainerDepartment;
  created_at: string;
  is_verified: boolean;
  is_admin?: boolean;
}

function formatAuth(row: TrainerRow) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    department: row.department,
    createdAt: row.created_at,
    isVerified: row.is_verified,
    isAdmin: Boolean(row.is_admin),
    token: signAuthToken({ id: row.id, isAdmin: Boolean(row.is_admin) })
  };
}

export async function googleAuth(req: Request, res: Response): Promise<void> {
  try {
    const { credential } = req.body as { credential?: string };
    if (!credential || typeof credential !== 'string') {
      const error: ApiError = { error: 'Google credential is required' };
      res.status(400).json(error);
      return;
    }

    const identity = await verifyGoogleIdToken(credential);

    const bySub = await query(
      `SELECT id, email, full_name, department, created_at, is_verified, is_admin
       FROM trainers WHERE google_sub = $1`,
      [identity.sub]
    );

    if (bySub.rows.length > 0) {
      res.status(200).json(formatAuth(bySub.rows[0]));
      return;
    }

    const byEmail = await query(
      `SELECT id, email, full_name, department, created_at, is_verified, is_admin, google_sub
       FROM trainers WHERE email = $1`,
      [identity.email]
    );

    if (byEmail.rows.length > 0) {
      const existing = byEmail.rows[0];
      if (existing.google_sub && existing.google_sub !== identity.sub) {
        const error: ApiError = { error: 'This email is linked to a different Google account' };
        res.status(409).json(error);
        return;
      }

      const linked = await query(
        `UPDATE trainers
         SET google_sub = $1,
             auth_provider = 'linked',
             is_verified = TRUE,
             updated_at = NOW()
         WHERE id = $2
         RETURNING id, email, full_name, department, created_at, is_verified, is_admin`,
        [identity.sub, existing.id]
      );

      res.status(200).json(formatAuth(linked.rows[0]));
      return;
    }

    const googleSignupToken = signGoogleSignupToken(identity);
    res.status(200).json({
      requiresProfile: true,
      email: identity.email,
      fullName: identity.name,
      googleSignupToken
    });
  } catch (error) {
    console.error('[Controller] Google auth error:', error);
    const err: ApiError = {
      error: 'Google sign-in failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    };
    res.status(401).json(err);
  }
}

export async function googleAuthComplete(req: Request, res: Response): Promise<void> {
  try {
    const { googleSignupToken, department, fullName } = req.body as {
      googleSignupToken?: string;
      department?: TrainerDepartment;
      fullName?: string;
    };

    if (!googleSignupToken || typeof googleSignupToken !== 'string') {
      const error: ApiError = { error: 'Google signup token is required' };
      res.status(400).json(error);
      return;
    }

    const claims = verifyGoogleSignupToken(googleSignupToken);
    if (!claims) {
      const error: ApiError = { error: 'Invalid or expired Google signup token' };
      res.status(400).json(error);
      return;
    }

    if (!department || !VALID_DEPARTMENTS.includes(department)) {
      const error: ApiError = { error: `Department must be one of: ${VALID_DEPARTMENTS.join(', ')}` };
      res.status(400).json(error);
      return;
    }

    const existing = await query('SELECT id FROM trainers WHERE email = $1 OR google_sub = $2', [
      claims.email,
      claims.sub
    ]);
    if (existing.rows.length > 0) {
      const error: ApiError = { error: 'Account already exists. Please sign in.' };
      res.status(409).json(error);
      return;
    }

    const trainerId = uuidv4();
    const result = await query(
      `INSERT INTO trainers (id, email, password, full_name, department, created_at, is_verified, google_sub, auth_provider)
       VALUES ($1, $2, NULL, $3, $4, NOW(), TRUE, $5, 'google')
       RETURNING id, email, full_name, department, created_at, is_verified, is_admin`,
      [trainerId, claims.email, (fullName || claims.name).trim(), department, claims.sub]
    );

    res.status(201).json(formatAuth(result.rows[0]));
  } catch (error) {
    console.error('[Controller] Google signup complete error:', error);
    const err: ApiError = {
      error: 'Failed to complete Google signup',
      details: error instanceof Error ? error.message : 'Unknown error'
    };
    res.status(500).json(err);
  }
}
