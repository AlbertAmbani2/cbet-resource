import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import { AuthForm } from '../auth/AuthForm'
import { TRAINER_ONBOARDING } from '../../config/trainerOnboarding'
import '../onboarding/TrainerOnboarding.css'

export function TrainerSignupModal() {
  const navigate = useNavigate()
  const { isOpen, mode, success, closeAuth } = useAuth()
  const dialogRef = useRef<HTMLDivElement>(null)
  const previouslyFocusedRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!isOpen) return

    const dialog = dialogRef.current
    if (!dialog) return

    previouslyFocusedRef.current = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusableSelector = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(',')

    const getFocusable = () =>
      Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        element =>
          element.tabIndex >= 0
          && !element.hasAttribute('hidden')
          && element.getAttribute('aria-hidden') !== 'true'
      )

    dialog.querySelector<HTMLElement>('.modal-close')?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeAuth()
        return
      }

      if (event.key !== 'Tab') return

      const focusable = getFocusable()
      if (focusable.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement

      if (!dialog.contains(active)) {
        event.preventDefault()
        first.focus()
        return
      }

      if (event.shiftKey && active === first) {
        event.preventDefault()
        last.focus()
        return
      }

      if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      const previouslyFocused = previouslyFocusedRef.current
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus()
      }
    }
  }, [isOpen, closeAuth])

  useEffect(() => {
    if (!isOpen || !success) return
    const timer = window.setTimeout(() => {
      closeAuth()
      navigate('/dashboard', { replace: true })
    }, 1800)
    return () => window.clearTimeout(timer)
  }, [isOpen, success, closeAuth, navigate])

  if (!isOpen) return null

  return (
    <div className="trainer-modal-overlay">
      <div className="trainer-modal-backdrop" onClick={closeAuth} />
      <div
        ref={dialogRef}
        className="trainer-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
      >
        <div className="modal-header">
          <h2 id="modal-title">
            {mode === 'signup' ? TRAINER_ONBOARDING.signupModal.title : 'Sign In to Your Account'}
          </h2>
          <button className="modal-close" onClick={closeAuth} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="modal-content">
          <AuthForm />
        </div>
      </div>
    </div>
  )
}
