import crypto from 'node:crypto'

const DEFAULT_TTL_MINUTES = 60

export interface VerificationToken {
  rawToken: string
  tokenHash: string
  expiresAt: Date
}

function getTtlMinutes(): number {
  const raw = process.env.EMAIL_VERIFICATION_TTL_MINUTES
  const parsed = raw ? Number.parseInt(raw, 10) : DEFAULT_TTL_MINUTES
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TTL_MINUTES
}

export function hashVerificationToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function createVerificationToken(): VerificationToken {
  const rawToken = crypto.randomBytes(32).toString('hex')

  return {
    rawToken,
    tokenHash: hashVerificationToken(rawToken),
    expiresAt: new Date(Date.now() + getTtlMinutes() * 60 * 1000),
  }
}