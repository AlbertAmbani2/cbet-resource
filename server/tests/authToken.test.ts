import { describe, expect, it } from 'vitest'
import { getBearerToken, signAuthToken, verifyAuthToken } from '../src/config/auth.js'

describe('auth tokens', () => {
  const trainerId = '7f4de1d1-5a3e-4c0f-8d63-9e3d4f8b9c11'

  it('signs and verifies trainer claims', () => {
    const token = signAuthToken({ id: trainerId, isAdmin: true })

    expect(verifyAuthToken(token)).toEqual({
      trainerId,
      isAdmin: true,
    })
  })

  it('rejects tampered tokens', () => {
    const token = signAuthToken({ id: trainerId })
    const tampered = `${token.slice(0, -2)}aa`

    expect(verifyAuthToken(tampered)).toBeNull()
  })

  it('reads bearer tokens case-insensitively', () => {
    expect(getBearerToken('bearer abc.def.ghi')).toBe('abc.def.ghi')
    expect(getBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi')
    expect(getBearerToken('Token abc.def.ghi')).toBeNull()
    expect(getBearerToken(undefined)).toBeNull()
  })
})
