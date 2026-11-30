import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken'

const configuredSecret = process.env.JWT_SECRET
const expiresIn = process.env.JWT_EXPIRES_IN || '7d'
const issuer = 'cbet-resource'
const audience = 'cbet-trainer'

if (!configuredSecret && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be set in production')
}

const secret = configuredSecret || 'cbet-local-development-secret-change-me'

export interface AuthTokenClaims {
  trainerId: string
  isAdmin: boolean
}

export function signAuthToken(trainer: { id: string; isAdmin?: boolean }): string {
  const options: SignOptions = {
    subject: trainer.id,
    expiresIn: expiresIn as SignOptions['expiresIn'],
    issuer,
    audience,
  }

  return jwt.sign({ isAdmin: Boolean(trainer.isAdmin) }, secret, options)
}

export function verifyAuthToken(token: string): AuthTokenClaims | null {
  try {
    const payload = jwt.verify(token, secret, { issuer, audience }) as JwtPayload
    if (!payload.sub || typeof payload.sub !== 'string') {
      return null
    }

    return {
      trainerId: payload.sub,
      isAdmin: Boolean(payload.isAdmin),
    }
  } catch {
    return null
  }
}

export function getBearerToken(header?: string): string | null {
  if (!header) {
    return null
  }

  const [scheme, token] = header.trim().split(/\s+/)
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    return null
  }

  return token
}
