import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import App from '../../App'

const LOAD_TIMEOUT = { timeout: 15000 }

describe('Landing page reframe', () => {
  beforeEach(() => {
    localStorage.clear()
    window.location.hash = ''
    window.scrollTo = vi.fn()
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/resources')) {
        return {
          ok: true,
          json: async () => ({ data: [], pagination: { page: 1, limit: 12, total: 7, pages: 1 } }),
        } as Response
      }
      return { ok: true, json: async () => ({}) } as Response
    }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('leads with a compact hero, trust strip, and resource browser without fabricated stats or extra sections', async () => {
    render(<App />)

    expect(await screen.findByRole('heading', { name: /Download TVET lesson plans, notes & assessments\./i }, LOAD_TIMEOUT)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Browse resources/i })).toBeInTheDocument()

    expect(await screen.findAllByText('Reviewed by admin/trainers', undefined, LOAD_TIMEOUT)).toHaveLength(1)
    expect(screen.getByText('Free to download')).toBeInTheDocument()

    expect(await screen.findByText('7 resources', undefined, LOAD_TIMEOUT)).toBeInTheDocument()
    expect(screen.queryByText('1,200+')).toBeNull()
    expect(screen.queryByText('10k+')).toBeNull()
    expect(screen.queryByText('How It Works')).toBeNull()
    expect(document.getElementById('how-it-works')).toBeNull()
    expect(document.getElementById('trainers-hub')).toBeNull()

    expect(document.querySelectorAll('#trainer-cta').length).toBe(1)
    const trainerBand = document.getElementById('trainer-cta')!
    expect(within(trainerBand).getAllByRole('button')).toHaveLength(1)

    const faq = document.getElementById('faq')!
    expect(within(faq).getAllByRole('button')).toHaveLength(2)
    expect(within(faq).getByText('Do I need an account to download resources?')).toBeInTheDocument()
  })

  it('filters resources by department chips using real department names', async () => {
    render(<App />)

    await screen.findByText('7 resources', undefined, LOAD_TIMEOUT)
    const ictChip = screen.getByRole('button', { name: 'ICT' })
    fireEvent.click(ictChip)

    expect(ictChip).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => {
      const calls = vi.mocked(fetch).mock.calls.map(call => String(call[0]))
      expect(calls.some(url => url.includes('department=ICT'))).toBe(true)
    })
  })

  it('opens trainer signup from the compact trainer band', async () => {
    render(<App />)

    await screen.findByText('7 resources', undefined, LOAD_TIMEOUT)
    const trainerBand = document.getElementById('trainer-cta')!
    fireEvent.click(within(trainerBand).getByRole('button', { name: /Become a Trainer/i }))

    expect(await screen.findByRole('dialog', { name: /Create Your Trainer Account/i }, LOAD_TIMEOUT)).toBeInTheDocument()
  })
})
