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
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
const LOAD_TIMEOUT_MS = 12000
const POLL_INTERVAL_MS = 100

const LOAD_FAILED_MESSAGE =
  'Google sign-in could not load. Check your connection, disable ad blockers, or verify your Authorized JavaScript origins in Google Cloud Console.'

let gisLoadPromise: Promise<GoogleAccountsId> | null = null

function waitForAccountsId(timeoutMs: number): Promise<GoogleAccountsId> {
  return new Promise((resolve, reject) => {
    const start = Date.now()
    const check = () => {
      const accountsId = window.google?.accounts?.id
      if (accountsId) {
        resolve(accountsId)
        return
      }
      if (Date.now() - start >= timeoutMs) {
        reject(new Error(LOAD_FAILED_MESSAGE))
        return
      }
      window.setTimeout(check, POLL_INTERVAL_MS)
    }
    check()
  })
}

function loadGoogleIdentityServices(): Promise<GoogleAccountsId> {
  if (gisLoadPromise) return gisLoadPromise

  gisLoadPromise = new Promise<GoogleAccountsId>((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve(window.google.accounts.id)
      return
    }

    let settled = false
    const finish = (error?: Error) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      if (error) reject(error)
      else void waitForAccountsId(LOAD_TIMEOUT_MS).then(resolve, reject)
    }

    const timeout = window.setTimeout(() => finish(new Error(LOAD_FAILED_MESSAGE)), LOAD_TIMEOUT_MS)

    const attachListeners = (script: HTMLScriptElement) => {
      script.addEventListener('load', () => {
        script.dataset.gsisState = 'loaded'
        finish()
      }, { once: true })
      script.addEventListener('error', () => {
        script.dataset.gsisState = 'error'
        finish(new Error(LOAD_FAILED_MESSAGE))
      }, { once: true })
    }

    const existing = document.getElementById(GIS_SCRIPT_ID) as HTMLScriptElement | null
    if (existing) {
      if (existing.dataset.gsisState === 'loaded') {
        finish()
        return
      }
      if (existing.dataset.gsisState === 'error') {
        finish(new Error(LOAD_FAILED_MESSAGE))
        return
      }
      attachListeners(existing)
      return
    }

    const script = document.createElement('script')
    script.id = GIS_SCRIPT_ID
    script.src = GIS_SCRIPT_SRC
    script.async = true
    script.defer = true
    attachListeners(script)
    document.head.appendChild(script)
  }).catch((error: unknown) => {
    gisLoadPromise = null
    throw error
  })

  return gisLoadPromise
}

type ButtonStatus = 'loading' | 'initialized' | 'ready' | 'error'

export function GoogleSignInButton() {
  const { signInWithGoogle, setSignupError, clearError } = useAuth()
  const containerRef = useRef<HTMLDivElement>(null)
  const callbackRef = useRef(signInWithGoogle)
  callbackRef.current = signInWithGoogle
  const [status, setStatus] = useState<ButtonStatus>('loading')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)

  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim()

  useEffect(() => {
    if (!clientId) {
      const message = 'Google sign-in is not configured. Add VITE_GOOGLE_CLIENT_ID.'
      setErrorMessage(message)
      setSignupError(message)
      setStatus('error')
      return
    }

    let cancelled = false
    setStatus('loading')
    setErrorMessage(null)

    void loadGoogleIdentityServices()
      .then(accountsId => {
        if (cancelled || !containerRef.current) return
        try {
          accountsId.initialize({
            client_id: clientId,
            callback: response => void callbackRef.current(response.credential),
          })
          setStatus('initialized')
        } catch (error) {
          const detail = error instanceof Error ? ` (${error.message})` : ''
          const message = `Google sign-in could not initialize for this site. Check VITE_GOOGLE_CLIENT_ID and Authorized JavaScript origins in Google Cloud Console.${detail}`
          setErrorMessage(message)
          setSignupError(message)
          setStatus('error')
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : LOAD_FAILED_MESSAGE
        setErrorMessage(message)
        setSignupError(message)
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [clientId, retryKey, setSignupError])

  useEffect(() => {
    if (status !== 'initialized' || !containerRef.current) return
    const accountsId = window.google?.accounts?.id
    if (!accountsId) return

    try {
      accountsId.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: 320,
      })
      clearError()
      setStatus('ready')
    } catch (error) {
      const detail = error instanceof Error ? ` (${error.message})` : ''
      const message = `Google sign-in could not render for this site. Check VITE_GOOGLE_CLIENT_ID and Authorized JavaScript origins in Google Cloud Console.${detail}`
      setErrorMessage(message)
      setSignupError(message)
      setStatus('error')
    }
  }, [status, clearError, setSignupError])

  return (
    <>
      <div
        ref={containerRef}
        className="google-button-container"
        style={status === 'ready' ? undefined : { display: 'none' }}
      />
      {status !== 'ready' && (
        <button
          type="button"
          className="btn-google"
          disabled={status !== 'error'}
          aria-busy={status === 'loading' || status === 'initialized'}
          title={errorMessage ?? undefined}
          onClick={status === 'error' ? () => setRetryKey(key => key + 1) : undefined}
        >
          Continue with Google
        </button>
      )}
    </>
  )
}
