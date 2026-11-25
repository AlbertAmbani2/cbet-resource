import crypto from 'node:crypto';

export const ACCESS_COOKIE_NAME = 'cbet_material_access';
export const ACCESS_COOKIE_MAX_AGE = 365 * 24 * 60 * 60 * 1000;

export const MPESA_CONFIG = {
  environment: process.env.MPESA_ENVIRONMENT || 'sandbox',
  consumerKey: process.env.MPESA_CONSUMER_KEY || '',
  consumerSecret: process.env.MPESA_CONSUMER_SECRET || '',
  passkey: process.env.MPESA_PASSKEY || '',
  shortcode: process.env.MPESA_SHORTCODE || '',
  callbackUrl: process.env.MPESA_CALLBACK_URL || '',
};

const MPESA_BASE_URL = MPESA_CONFIG.environment === 'production'
  ? 'https://api.safaricom.co.ke'
  : 'https://sandbox.safaricom.co.ke';

export interface StkPushResult {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  CustomerMessage?: string;
}

export function isMpesaConfigured(): boolean {
  return Boolean(
    MPESA_CONFIG.consumerKey
    && MPESA_CONFIG.consumerSecret
    && MPESA_CONFIG.passkey
    && MPESA_CONFIG.shortcode
    && MPESA_CONFIG.callbackUrl
  );
}

export function normalizeMsisdn(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');

  if (/^0\d{9}$/.test(digits)) {
    return `254${digits.slice(1)}`;
  }

  if (/^254\d{9}$/.test(digits)) {
    return digits;
  }

  return null;
}

export function createAccessToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashAccessToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getNairobiTimestamp(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? '00';
  return `${value('year')}${value('month')}${value('day')}${value('hour')}${value('minute')}${value('second')}`;
}

async function getAccessToken(): Promise<string> {
  const auth = Buffer.from(`${MPESA_CONFIG.consumerKey}:${MPESA_CONFIG.consumerSecret}`).toString('base64');
  const response = await fetch(`${MPESA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  });

  if (!response.ok) {
    throw new Error(`M-Pesa authentication failed (${response.status})`);
  }

  const data = await response.json() as { access_token?: string };
  if (!data.access_token) {
    throw new Error('M-Pesa authentication response did not include an access token');
  }

  return data.access_token;
}

export async function initiateStkPush(
  amountKes: number,
  msisdn: string,
  reference: string,
  description: string
): Promise<StkPushResult> {
  const accessToken = await getAccessToken();
  const timestamp = getNairobiTimestamp();
  const password = Buffer.from(`${MPESA_CONFIG.shortcode}${MPESA_CONFIG.passkey}${timestamp}`).toString('base64');

  const response = await fetch(`${MPESA_BASE_URL}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      BusinessShortCode: MPESA_CONFIG.shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: amountKes,
      PartyA: msisdn,
      PartyB: MPESA_CONFIG.shortcode,
      PhoneNumber: msisdn,
      CallBackURL: MPESA_CONFIG.callbackUrl,
      AccountReference: reference,
      TransactionDesc: description,
    }),
  });

  if (!response.ok) {
    throw new Error(`M-Pesa STK push failed (${response.status})`);
  }

  return await response.json() as StkPushResult;
}
