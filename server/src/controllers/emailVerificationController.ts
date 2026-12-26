import { Request, Response } from 'express';
import { query } from '../db.js';
import { ApiError } from '../types.js';
import { signAuthToken } from '../config/auth.js';
import { createVerificationToken, hashVerificationToken } from '../services/verificationToken.js';
import { sendVerificationEmail } from '../config/mailer.js';

const RESEND_COOLDOWN_SECONDS = 60;

export async function verifyEmail(req: Request, res: Response): Promise<void> {
  try {
    const { token } = req.body as { token?: string };

    if (!token || typeof token !== 'string') {
      const error: ApiError = { error: 'Verification token is required' };
      res.status(400).json(error);
      return;
    }

    const tokenHash = hashVerificationToken(token);

    const result = await query(
      `SELECT id, email, verification_token_expires_at
       FROM trainers
       WHERE verification_token_hash = $1`,
      [tokenHash]
    );

    if (result.rows.length === 0) {
      const error: ApiError = { error: 'Invalid or expired verification link' };
      res.status(400).json(error);
      return;
    }

    const trainer = result.rows[0];

    if (
      !trainer.verification_token_expires_at ||
      new Date(trainer.verification_token_expires_at).getTime() < Date.now()
    ) {
      const error: ApiError = { error: 'Invalid or expired verification link' };
      res.status(400).json(error);
      return;
    }

    const updated = await query(
      `UPDATE trainers
       SET is_verified = TRUE,
           email_verified_at = COALESCE(email_verified_at, NOW()),
           verification_token_hash = NULL,
           verification_token_expires_at = NULL
       WHERE id = $1
       RETURNING id, email, full_name, department, created_at, is_verified, is_admin`,
      [trainer.id]
    );

    const verified = updated.rows[0];

    res.status(200).json({
      id: verified.id,
      email: verified.email,
      fullName: verified.full_name,
      department: verified.department,
      createdAt: verified.created_at,
      isVerified: verified.is_verified,
      isAdmin: Boolean(verified.is_admin),
      token: signAuthToken({ id: verified.id, isAdmin: Boolean(verified.is_admin) })
    });
  } catch (error) {
    console.error('[Controller] Verify email error:', error);
    const err: ApiError = {
      error: 'Failed to verify email',
      details: error instanceof Error ? error.message : 'Unknown error'
    };
    res.status(500).json(err);
  }
}

export async function resendVerification(req: Request, res: Response): Promise<void> {
  try {
    const { email } = req.body as { email?: string };

    if (!email || typeof email !== 'string') {
      const error: ApiError = { error: 'Email is required' };
      res.status(400).json(error);
      return;
    }

    const result = await query(
      `SELECT id, email, is_verified, verification_sent_at
       FROM trainers
       WHERE email = $1`,
      [email.toLowerCase()]
    );

    const genericResponse = {
      message: 'If an unverified account exists, a verification email has been sent.'
    };

    if (result.rows.length === 0) {
      res.status(200).json(genericResponse);
      return;
    }

    const trainer = result.rows[0];

    if (trainer.is_verified) {
      res.status(200).json(genericResponse);
      return;
    }

    if (trainer.verification_sent_at) {
      const elapsed = (Date.now() - new Date(trainer.verification_sent_at).getTime()) / 1000;
      if (elapsed < RESEND_COOLDOWN_SECONDS) {
        res.status(429).json({
          error: `Please wait before requesting another verification email (${Math.ceil(
            RESEND_COOLDOWN_SECONDS - elapsed
          )}s).`
        });
        return;
      }
    }

    const { rawToken, tokenHash, expiresAt } = createVerificationToken();

    await query(
      `UPDATE trainers
       SET verification_token_hash = $1,
           verification_token_expires_at = $2,
           verification_sent_at = NOW()
       WHERE id = $3`,
      [tokenHash, expiresAt, trainer.id]
    );

    await sendVerificationEmail(trainer.email, rawToken);

    res.status(200).json(genericResponse);
  } catch (error) {
    console.error('[Controller] Resend verification error:', error);
    const err: ApiError = {
      error: 'Failed to resend verification email',
      details: error instanceof Error ? error.message : 'Unknown error'
    };
    res.status(500).json(err);
  }
}

