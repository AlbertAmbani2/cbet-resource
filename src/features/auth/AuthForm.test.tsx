import { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from './AuthContext'
import { useAuth } from './useAuth'
import { TrainerSignupModal } from '../onboarding/TrainerSignupModal'
import { API_ENDPOINTS, AUTH_TOKEN_STORAGE_KEY, TRAINER_DATA_STORAGE_KEY } from '@shared/constants'

function ModeTrigger({ initialMode }: { initialMode: 'signup' | 'signin' }) {
  const { openSignup, openSignin } = useAuth()
  useEffect(() => {
    if (initialMode === 'signin') openSignin()
    else openSignup()
  }, [initialMode, openSignin, openSignup])
  return null
}

function renderModal(initialMode: 'signup' | 'signin' = 'signup') {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <TrainerSignupModal />
        <ModeTrigger initialMode={initialMode} />
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('Unified Auth Form', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn())
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ data: [], pagination: { page: 1, limit: 12, total: 0, pages: 1 } }),
    } as Response)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('shows Google option and Sign Up / Sign In tabs', () => {
    renderModal('signup')
    expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeTruthy()
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map(t => t.textContent)).toEqual(['Sign Up', 'Sign In'])
    expect(tabs[0].getAttribute('aria-selected')).toBe('true')
  })

  it('switches between Sign Up and Sign In modes without leaving the modal', () => {
    renderModal('signup')
    fireEvent.click(screen.getByRole('tab', { name: 'Sign In' }))
    expect(screen.getByRole('tab', { name: 'Sign In' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByLabelText(/^password/i).getAttribute('autocomplete')).toBe('current-password')
    expect(screen.queryByText('Create Account')).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: 'Sign Up' }))
    expect(screen.getByText('Create Account')).toBeTruthy()
  })

  it('stores the JWT immediately on password signup with no verification step', async () => {
    const trainer = {
      id: 'trainer-1',
      email: 'new@example.com',
      fullName: 'New Trainer',
      department: 'ICT',
      createdAt: '2026-01-01T00:00:00.000Z',
      isVerified: false,
      token: 'jwt-token',
    }
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => trainer,
    } as Response)

    renderModal('signup')
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: trainer.email } })
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'StrongPass123' } })
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: trainer.fullName } })
    fireEvent.click(screen.getByRole('button', { name: /^ICT$/i }))
    fireEvent.click(screen.getByText('Create Account'))

    await waitFor(() => {
      expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('jwt-token')
    })
    expect(JSON.parse(localStorage.getItem(TRAINER_DATA_STORAGE_KEY)!).email).toBe(trainer.email)
    const call = vi.mocked(fetch).mock.calls[0]
    expect(call[0]).toContain(API_ENDPOINTS.SIGNUP)
  })
})
