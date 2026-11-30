import path from 'node:path';
import { access } from 'node:fs/promises';
import { Request, Response } from 'express';
import { query } from '../db.js';
import { UPLOAD_DIR } from '../config/upload.js';
import { normalizeMsisdn } from '../config/mpesa.js';
import { findCompletedPurchase, readAccessCookie } from './paymentController.js';
import type { ApiError } from '../types.js';

interface DownloadResourceRow {
  id: string;
  title: string;
  file_url: string;
  status: string;
  price_kes: number;
}

export async function downloadMaterial(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const phone = typeof req.query.phone === 'string' ? req.query.phone : '';
  const msisdn = normalizeMsisdn(phone);
  const token = readAccessCookie(req);

  try {
    const result = await query(
      'SELECT id, title, file_url, status, price_kes FROM resources WHERE id = $1',
      [id]
    );
    const resource = result.rows[0] as DownloadResourceRow | undefined;

    if (!resource || resource.status !== 'approved') {
      res.status(404).json({ error: 'Approved material not found' });
      return;
    }

    if (resource.price_kes > 0) {
      const purchase = await findCompletedPurchase(resource.id, token, msisdn);
      if (!purchase) {
        res.status(403).json({
          error: 'Payment required',
          priceKes: resource.price_kes,
        });
        return;
      }
    }

    const fileName = path.basename(resource.file_url);
    const filePath = path.resolve(UPLOAD_DIR, fileName);

    if (!filePath.startsWith(`${UPLOAD_DIR}${path.sep}`)) {
      res.status(400).json({ error: 'Invalid file path' });
      return;
    }

    try {
      await access(filePath);
    } catch {
      res.status(404).json({ error: 'Material file is unavailable' });
      return;
    }

    await query(
      `UPDATE resources
       SET download_count = download_count + 1, last_downloaded = NOW()
       WHERE id = $1`,
      [resource.id]
    );

    res.download(filePath, fileName, error => {
      if (error && !res.headersSent) {
        const err: ApiError = {
          error: 'Failed to download material',
          details: error.message,
        };
        res.status(500).json(err);
      }
    });
  } catch (error) {
    console.error('[Downloads] Material download error:', error);
    const err: ApiError = {
      error: 'Failed to download material',
      details: error instanceof Error ? error.message : 'Unknown error',
    };
    res.status(500).json(err);
  }
}
