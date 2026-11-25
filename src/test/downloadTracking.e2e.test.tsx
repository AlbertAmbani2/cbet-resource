import { describe, it, expect } from 'vitest'

const API_URL = 'http://localhost:3000'

async function getApprovedResourceId(): Promise<string | null> {
  try {
    const response = await fetch(`${API_URL}/api/resources?page=1&limit=1`)
    if (!response.ok) return null

    const data = await response.json()
    return data.data?.[0]?.id ?? null
  } catch {
    return null
  }
}

describe('Material delivery - E2E', () => {
  it('rejects access lookup without a phone number or purchase cookie', async () => {
    const resourceId = await getApprovedResourceId()
    if (!resourceId) return

    const response = await fetch(`${API_URL}/api/payments/materials/${resourceId}/access`)

    expect(response.status).toBe(400)
    const data = await response.json()
    expect(data.error).toBeDefined()
  })

  it('rejects STK Push for an invalid phone number', async () => {
    const resourceId = await getApprovedResourceId()
    if (!resourceId) return

    const response = await fetch(`${API_URL}/api/payments/mpesa/stk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resourceId, phone: 'not-a-phone' }),
    })

    expect(response.status).toBe(400)
    const data = await response.json()
    expect(data.error).toContain('phone number')
  })

  it('no longer serves uploaded files from the public static path', async () => {
    const response = await fetch(`${API_URL}/uploads/missing-material.pdf`)

    expect(response.status).toBe(404)
  })

  it('retrieves resource analytics', async () => {
    const resourceId = await getApprovedResourceId()
    if (!resourceId) return

    const response = await fetch(`${API_URL}/api/analytics/resources/${resourceId}`)

    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data.success).toBe(true)
    expect(data.data).toHaveProperty('resourceId')
    expect(data.data).toHaveProperty('title')
    expect(data.data).toHaveProperty('downloadCount')
    expect(data.data).toHaveProperty('rating')
  })

  it('returns 404 for analytics on a missing resource', async () => {
    const response = await fetch(`${API_URL}/api/analytics/resources/00000000-0000-0000-0000-000000000000`)

    expect(response.status).toBe(404)
    const data = await response.json()
    expect(data.error).toBe('Resource not found')
  })
})
