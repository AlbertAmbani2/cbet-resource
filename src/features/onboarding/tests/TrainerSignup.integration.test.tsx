import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import App from '../../../App'

vi.mock('../../../components/ui/sparkles', () => ({
  SparklesCore: () => <div data-testid="sparkles" />,
}))

// ResourceBrowser makes async fetch calls that trigger act() warnings in signup tests.
// These tests verify signup behavior, not resource browsing, so we mock it away.
vi.mock('../../../features/resources/ResourceBrowser', () => ({
  default: () => <div data-testid="resource-browser" />,
}))

async function renderApp() {
  const result = render(<App />)
  // Wait for the lazy SparklesCore to resolve within act scope
  await waitFor(() => {
    expect(screen.getByTestId('sparkles')).toBeInTheDocument()
  })
  return result
}

function openSignupModal() {
  const buttons = screen.getAllByRole('button')
  const signupButton = buttons.find(btn => btn.textContent?.includes('Become a Trainer') || btn.textContent?.includes('Create Trainer Account'))
  if (signupButton) {
    fireEvent.click(signupButton)
  }
  return screen.getByRole('dialog', { name: /Create Your Trainer Account/i })
}

describe('Trainer Signup Integration', () => {
  beforeEach(() => {
    window.location.hash = ''
    vi.restoreAllMocks()
    vi.useRealTimers()
    vi.stubEnv('VITE_REQUIRE_EMAIL_VERIFICATION', 'false')
    vi.stubGlobal('fetch', vi.fn())
    // Default mock for ResourceBrowser mount fetch
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ data: [], pagination: { page: 1, limit: 12, total: 0, pages: 1 } })
    } as Response)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('opens signup modal from any CTA button', async () => {
    await renderApp()
    const modal = openSignupModal()
    expect(modal).toBeInTheDocument()
  })

  it('opens and closes modal from CTA and close button', async () => {
    await renderApp()
    const modal = openSignupModal()
    expect(modal).toBeInTheDocument()

    fireEvent.click(within(modal).getByLabelText('Close'))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  it('closes modal when backdrop is clicked', async () => {
    const { container } = await renderApp()
    openSignupModal()

    const backdrop = container.querySelector('.trainer-modal-backdrop')
    expect(backdrop).toBeInTheDocument()
    fireEvent.click(backdrop!)

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  it('marks the dialog as modal', async () => {
    await renderApp()
    const modal = openSignupModal()

    expect(modal).toHaveAttribute('aria-modal', 'true')
  })

  it('locks background scroll and restores it when Escape closes the modal', async () => {
    await renderApp()
    openSignupModal()

    expect(document.body.style.overflow).toBe('hidden')

    fireEvent.keyDown(document, { key: 'Escape' })

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(document.body.style.overflow).not.toBe('hidden')
  })

  it('moves focus into the dialog and keeps Tab inside it', async () => {
    await renderApp()
    const modal = openSignupModal()

    await waitFor(() => {
      expect(within(modal).getByLabelText('Close')).toHaveFocus()
    })

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })

    expect(within(modal).getByRole('button', { name: 'Sign in' })).toHaveFocus()
  })

  it('shows inline validation errors without leaving the current step', async () => {
    await renderApp()
    const modal = openSignupModal()

    fireEvent.click(within(modal).getByText('Create Account'))
    expect(within(modal).getByText('Email is required')).toBeInTheDocument()
    expect(within(modal).getByLabelText('Email Address')).toBeInTheDocument()
  })

  it('progresses through signup, submits to the API, and shows sign-in action', async () => {
    // Mock for ResourceBrowser mount fetch
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: [], pagination: { page: 1, limit: 12, total: 0, pages: 1 } })
    } as Response)
    // Mock for signup API call
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: 'trainer-1',
        email: 'trainer@example.com',
        fullName: 'John Smith',
        department: 'ICT',
        createdAt: '2026-05-06T00:00:00.000Z',
        isVerified: false
      })
    } as Response)

    await renderApp()
    const modal = openSignupModal()

    fireEvent.change(within(modal).getByLabelText('Email Address'), { target: { value: 'trainer@example.com' } })
    fireEvent.change(within(modal).getByLabelText('Password'), { target: { value: 'SecurePass123!' } })
    fireEvent.change(within(modal).getByLabelText('Full Name'), { target: { value: 'John Smith' } })
    fireEvent.click(within(modal).getByRole('button', { name: 'ICT' }))
    fireEvent.click(within(modal).getByText('Create Account'))

    await waitFor(() => {
      expect(screen.getByText(/Account created successfully!/)).toBeInTheDocument()
    })

    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3000/api/trainers/signup',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          email: 'trainer@example.com',
          password: 'SecurePass123!',
          fullName: 'John Smith',
          department: 'ICT'
        })
      })
    )
  })

  it('resets form after close and reopen', async () => {
    await renderApp()
    vi.useFakeTimers()
    let modal = openSignupModal()

    fireEvent.change(within(modal).getByLabelText('Email Address'), { target: { value: 'trainer@example.com' } })
    fireEvent.click(within(modal).getByLabelText('Close'))

    // Modal should close immediately (setIsOpen(false) is synchronous in closeAuth)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // Advance timers within act to flush the 300ms closeAuth form reset
    act(() => { vi.advanceTimersByTime(300) })

    modal = openSignupModal()

    expect(within(modal).getByLabelText('Email Address')).toHaveValue('')
  })
})
