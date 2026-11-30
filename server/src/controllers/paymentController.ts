import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db.js';
import type { ApiError } from '../types.js';
import {
  ACCESS_COOKIE_MAX_AGE,
  ACCESS_COOKIE_NAME,
  createAccessToken,
  hashAccessToken,
  initiateStkPush,
  isMpesaConfigured,
  normalizeMsisdn,
} from '../config/mpesa.js';

interface MaterialRow {
  id: string;
  title: string;
  price_kes: number;
  status: string;
}

interface PurchaseRow {
  id: string;
  status: string;
  buyer_msisdn: string;
  amount_kes: number;
  paid_at: string | null;
}

interface CallbackItem {
  Name?: string;
  Value?: unknown;
}

interface StkCallback {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResultCode?: number | string;
  ResultDesc?: string;
  CallbackMetadata?: { Item?: CallbackItem[] };
}

export function readAccessCookie(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) {
    return null;
  }

  for (const entry of cookieHeader.split(';')) {
    const [name, ...value] = entry.trim().split('=');
    if (name === ACCESS_COOKIE_NAME) {
      return decodeURIComponent(value.join('='));
    }
  }

  return null;
}

function setAccessCookie(res: Response, token: string): void {
  res.cookie(ACCESS_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: ACCESS_COOKIE_MAX_AGE,
  });
}

function callbackValue(items: CallbackItem[] | undefined, name: string): string | null {
  const value = items?.find(item => item.Name === name)?.Value;
  return value === undefined || value === null ? null : String(value);
}

export async function initiateMaterialPayment(req: Request, res: Response): Promise<void> {
  const body = req.body as { resourceId?: unknown; phone?: unknown };
  const resourceId = typeof body.resourceId === 'string' ? body.resourceId : '';
  const phone = typeof body.phone === 'string' ? body.phone : '';
  const msisdn = normalizeMsisdn(phone);

  if (!resourceId || !msisdn) {
    res.status(400).json({ error: 'resourceId and a valid Kenyan phone number are required' });
    return;
  }

  if (!isMpesaConfigured()) {
    res.status(503).json({ error: 'M-Pesa payments are not configured' });
    return;
  }

  try {
    const resourceResult = await query(
      'SELECT id, title, price_kes, status FROM resources WHERE id = $1',
      [resourceId]
    );
    const resource = resourceResult.rows[0] as MaterialRow | undefined;

    if (!resource || resource.status !== 'approved') {
      res.status(404).json({ error: 'Approved material not found' });
      return;
    }

    if (resource.price_kes <= 0) {
      res.status(400).json({ error: 'This material is free' });
      return;
    }

    const accessToken = createAccessToken();
    const purchaseResult = await query(
      `INSERT INTO material_purchases (
        id, resource_id, buyer_msisdn, amount_kes, access_token_hash, status
      ) VALUES ($1, $2, $3, $4, $5, 'pending')
      RETURNING id`,
      [uuidv4(), resourceId, msisdn, resource.price_kes, hashAccessToken(accessToken)]
    );
    const purchaseId = purchaseResult.rows[0].id as string;

    let stkResult;
    try {
      stkResult = await initiateStkPush(
        resource.price_kes,
        msisdn,
        `CBET-${resourceId.slice(0, 7)}`,
        'CBET material'
      );
    } catch (providerError) {
      await query(
        `UPDATE material_purchases
         SET status = 'failed', failure_reason = $2, updated_at = NOW()
         WHERE id = $1`,
        [purchaseId, providerError instanceof Error ? providerError.message : 'M-Pesa request failed']
      );
      throw providerError;
    }

    if (stkResult.ResponseCode !== '0' || !stkResult.CheckoutRequestID) {
      const reason = stkResult.ResponseDescription || 'M-Pesa rejected the payment request';
      await query(
        `UPDATE material_purchases
         SET status = 'failed', failure_reason = $2, updated_at = NOW()
         WHERE id = $1`,
        [purchaseId, reason]
      );
      res.status(502).json({ error: reason });
      return;
    }

    await query(
      `UPDATE material_purchases
       SET merchant_request_id = $2, checkout_request_id = $3, updated_at = NOW()
       WHERE id = $1`,
      [purchaseId, stkResult.MerchantRequestID ?? null, stkResult.CheckoutRequestID]
    );

    setAccessCookie(res, accessToken);
    res.status(202).json({
      purchaseId,
      checkoutRequestId: stkResult.CheckoutRequestID,
      message: stkResult.CustomerMessage || 'Check your phone to complete payment',
    });
  } catch (error) {
    console.error('[Payments] STK push error:', error);
    const err: ApiError = {
      error: 'Failed to start payment',
      details: error instanceof Error ? error.message : 'Unknown error',
    };
    res.status(500).json(err);
  }
}

export async function handleMpesaCallback(req: Request, res: Response): Promise<void> {
  const callback = (req.body as { Body?: { stkCallback?: StkCallback } })?.Body?.stkCallback;

  if (!callback?.CheckoutRequestID) {
    res.status(400).json({ ResultCode: 1, ResultDesc: 'Invalid callback payload' });
    return;
  }

  try {
    const purchaseResult = await query(
      'SELECT id, resource_id, buyer_msisdn, status, amount_kes FROM material_purchases WHERE checkout_request_id = $1',
      [callback.CheckoutRequestID]
    );
    const purchase = purchaseResult.rows[0] as PurchaseRow | undefined;

    if (!purchase) {
      res.status(404).json({ ResultCode: 1, ResultDesc: 'Purchase not found' });
      return;
    }

    if (purchase.status === 'completed') {
      res.json({ ResultCode: 0, ResultDesc: 'Already processed' });
      return;
    }

    if (String(callback.ResultCode) === '0') {
      const items = callback.CallbackMetadata?.Item;
      const receipt = callbackValue(items, 'MpesaReceiptNumber');

      try {
        await query(
          `UPDATE material_purchases
           SET status = 'completed', mpesa_receipt_number = $2, paid_at = NOW(),
               failure_reason = NULL, updated_at = NOW()
           WHERE id = $1`,
          [purchase.id, receipt]
        );
      } catch (updateError) {
        if ((updateError as { code?: string }).code === '23505') {
          await query(
            `UPDATE material_purchases
             SET status = 'failed', failure_reason = $2, updated_at = NOW()
             WHERE id = $1`,
            [purchase.id, 'Material already purchased by this phone number']
          );
          res.json({ ResultCode: 0, ResultDesc: 'Already purchased' });
          return;
        }
        throw updateError;
      }
    } else {
      await query(
        `UPDATE material_purchases
         SET status = 'failed', failure_reason = $2, updated_at = NOW()
         WHERE id = $1`,
        [purchase.id, callback.ResultDesc || 'Payment failed']
      );
    }

    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } catch (error) {
    console.error('[Payments] M-Pesa callback error:', error);
    res.status(500).json({ ResultCode: 1, ResultDesc: 'Callback processing failed' });
  }
}

export async function findCompletedPurchase(
  resourceId: string,
  token: string | null,
  msisdn: string | null
): Promise<PurchaseRow | null> {
  const result = await query(
    `SELECT id, status, buyer_msisdn, amount_kes, paid_at
     FROM material_purchases
     WHERE resource_id = $1
       AND status = 'completed'
       AND (
         ($2::varchar IS NOT NULL AND access_token_hash = $2)
         OR ($3::varchar IS NOT NULL AND buyer_msisdn = $3)
       )
     ORDER BY paid_at DESC
     LIMIT 1`,
    [resourceId, token ? hashAccessToken(token) : null, msisdn]
  );

  return (result.rows[0] as PurchaseRow | undefined) ?? null;
}

export async function getMaterialAccess(req: Request, res: Response): Promise<void> {
  const { resourceId } = req.params;
  const phone = typeof req.query.phone === 'string' ? req.query.phone : '';
  const msisdn = normalizeMsisdn(phone);
  const token = readAccessCookie(req);

  if (!token && !msisdn) {
    res.status(400).json({ error: 'A purchase cookie or phone number is required' });
    return;
  }

  try {
    const purchase = await findCompletedPurchase(resourceId, token, msisdn);

    res.json({
      purchased: Boolean(purchase),
      resourceId,
      ...(purchase ? {
        purchaseId: purchase.id,
        amountKes: purchase.amount_kes,
        paidAt: purchase.paid_at,
      } : {}),
    });
  } catch (error) {
    console.error('[Payments] Access lookup error:', error);
    const err: ApiError = {
      error: 'Failed to check material access',
      details: error instanceof Error ? error.message : 'Unknown error',
    };
    res.status(500).json(err);
  }
}
