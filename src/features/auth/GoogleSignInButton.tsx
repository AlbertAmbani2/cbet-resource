import { useEffect, useRef, useState } from 'react'
import { useAuth } from './useAuth'

interface GoogleCredentialResponse {
  credential: string
}

interface GoogleButtonOptions {
  theme?: 'outline' | 'filled_blue' | 'filled_black'
  size?: 'small' | 'medium' | 'large'
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
  shape?: 'rectangular' | 'pill' | 'circle' | 'square'
  width?: number
}

interface GoogleAccountsId {
  initialize(config: { client_id: string; callback: (response: GoogleCredentialResponse) => void }): void
  renderButton(parent: HTMLElement, options: GoogleButtonOptions): void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } }
  }
}

const GIS_SCRIPT_ID = 'google-identity-services'

export function GoogleSignInButton() {
  const { signInWithGoogle, setSignupError } = useAuth()
  const containerRef = useRef<HTMLDivElement>(null)
  const callbackRef = useRef(signInWithGoogle)
  callbackRef.current = signInWithGoogle
  const [available, setAvailable] = useState(false)

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

  useEffect(() => {
    if (!clientId) return

    const render = () => {
      const accountsId = window.google?.accounts?.id
      if (!accountsId || !containerRef.current) return
      accountsId.initialize({
        client_id: clientId,
        callback: response => void callbackRef.current(response.credential),
      })
      accountsId.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: 320,
      })
      setAvailable(true)
    }

    if (window.google?.accounts?.id) {
      render()
      return
    }

    const existing = document.getElementById(GIS_SCRIPT_ID)
    if (existing) {
      existing.addEventListener('load', render)
      return () => existing.removeEventListener('load', render)
    }

    const script = document.createElement('script')
    script.id = GIS_SCRIPT_ID
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = render
    document.head.appendChild(script)

    return () => {
      script.removeEventListener('load', render)
    }
  }, [clientId])

  if (!clientId || !available) {
    return (
      <button
        type="button"
        className="btn-google"
        onClick={() =>
          setSignupError(
            clientId
              ? 'Google sign-in is still loading. Please try again.'
              : 'Google sign-in is not configured. Add VITE_GOOGLE_CLIENT_ID.'
          )
        }
      >
        Continue with Google
      </button>
    )
  }

  return <div ref={containerRef} className="google-button-container" />
}
