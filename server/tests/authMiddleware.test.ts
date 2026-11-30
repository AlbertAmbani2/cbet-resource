import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextFunction, Response } from 'express'

vi.mock('../src/db.js', () => ({
  query: vi.fn(),
  getClient: vi.fn(),
  closePool: vi.fn(),
  runMigrations: vi.fn(),
}))

import { query } from '../src/db.js'
import { signAuthToken } from '../src/config/auth.js'
import {
  requireAdmin,
  requireTrainerAuth,
  requireTrainerOwnership,
  type AuthRequest,
} from '../src/middleware/authMiddleware.js'

const trainerId = '7f4de1d1-5a3e-4c0f-8d63-9e3d4f8b9c11'

function createRequest(headers: Record<string, string> = {}, params: Record<string, string> = {}) {
  return { headers, params } as AuthRequest
}

function createResponse() {
  const json = vi.fn()
  const status = vi.fn(() => ({ json }))
  return {
    res: { status } as unknown as Response,
    status,
    json,
  }
}

function mockTrainerLookup(isAdmin = false) {
  vi.mocked(query).mockResolvedValue({
    rows: [{ id: trainerId, is_admin: isAdmin }],
    rowCount: 1,
  } as never)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('requireTrainerAuth', () => {
  it('accepts a valid bearer token and loads current trainer roles', async () => {
    mockTrainerLookup(true)
    const token = signAuthToken({ id: trainerId, isAdmin: false })
    const req = createRequest({ authorization: `Bearer ${token}` })
    const { res, status, json } = createResponse()
    const next = vi.fn() as NextFunction

    await requireTrainerAuth(req, res, next)

    expect(query).toHaveBeenCalledWith(
      'SELECT id, is_admin FROM trainers WHERE id = $1',
      [trainerId]
    )
    expect(req.trainerId).toBe(trainerId)
    expect(req.isAdmin).toBe(true)
    expect(next).toHaveBeenCalledOnce()
    expect(status).not.toHaveBeenCalled()
    expect(json).not.toHaveBeenCalled()
  })

  it('rejects a missing bearer token', async () => {
    const req = createRequest()
    const { res, status, json } = createResponse()
    const next = vi.fn() as NextFunction

    await requireTrainerAuth(req, res, next)

    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'Unauthorized: bearer token is required' })
    expect(next).not.toHaveBeenCalled()
    expect(query).not.toHaveBeenCalled()
  })

  it('rejects a non-bearer authorization scheme', async () => {
    const req = createRequest({ authorization: `Token ${signAuthToken({ id: trainerId })}` })
    const { res, status } = createResponse()
    const next = vi.fn() as NextFunction

    await requireTrainerAuth(req, res, next)

    expect(status).toHaveBeenCalledWith(401)
    expect(next).not.toHaveBeenCalled()
  })

  it('rejects an invalid token', async () => {
    const req = createRequest({ authorization: 'Bearer invalid.token.value' })
    const { res, status, json } = createResponse()
    const next = vi.fn() as NextFunction

    await requireTrainerAuth(req, res, next)

    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'Unauthorized: invalid or expired token' })
    expect(next).not.toHaveBeenCalled()
    expect(query).not.toHaveBeenCalled()
  })

  it('rejects a valid token for a deleted trainer', async () => {
    vi.mocked(query).mockResolvedValue({ rows: [], rowCount: 0 } as never)
    const token = signAuthToken({ id: trainerId })
    const req = createRequest({ authorization: `Bearer ${token}` })
    const { res, status, json } = createResponse()
    const next = vi.fn() as NextFunction

    await requireTrainerAuth(req, res, next)

    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'Unauthorized: trainer not found' })
    expect(next).not.toHaveBeenCalled()
  })

  it('returns 500 when the trainer lookup fails', async () => {
    vi.mocked(query).mockRejectedValue(new Error('db down'))
    const token = signAuthToken({ id: trainerId })
    const req = createRequest({ authorization: `Bearer ${token}` })
    const { res, status } = createResponse()
    const next = vi.fn() as NextFunction

    await requireTrainerAuth(req, res, next)

    expect(status).toHaveBeenCalledWith(500)
    expect(next).not.toHaveBeenCalled()
  })
})

describe('requireAdmin', () => {
  it('allows admins identified from the database', () => {
    const req = createRequest()
    req.isAdmin = true
    const { res } = createResponse()
    const next = vi.fn() as NextFunction

    requireAdmin(req, res, next)

    expect(next).toHaveBeenCalledOnce()
  })

  it('forbids non-admins', () => {
    const req = createRequest()
    req.isAdmin = false
    const { res, status, json } = createResponse()
    const next = vi.fn() as NextFunction

    requireAdmin(req, res, next)

    expect(status).toHaveBeenCalledWith(403)
    expect(json).toHaveBeenCalledWith({ error: 'Forbidden: admin access required' })
    expect(next).not.toHaveBeenCalled()
  })
})

describe('requireTrainerOwnership', () => {
  it('allows trainers to target themselves', () => {
    const req = createRequest({}, { id: trainerId })
    req.trainerId = trainerId
    const { res } = createResponse()
    const next = vi.fn() as NextFunction

    requireTrainerOwnership(req, res, next)

    expect(next).toHaveBeenCalledOnce()
  })

  it('forbids trainers from targeting another trainer', () => {
    const req = createRequest({}, { id: 'another-trainer' })
    req.trainerId = trainerId
    const { res, status } = createResponse()
    const next = vi.fn() as NextFunction

    requireTrainerOwnership(req, res, next)

    expect(status).toHaveBeenCalledWith(403)
    expect(next).not.toHaveBeenCalled()
  })
})
