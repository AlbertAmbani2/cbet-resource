/**
 * Authentication Context
 * Manages both trainer signup and signin flows
 * Provides global state for authentication modals
 */

import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react'
import { API_ENDPOINTS, TRAINER_DATA_STORAGE_KEY } from '@shared/constants'
import type {
  AuthResponse,
  TrainerDepartment,
  GoogleAuthCompleteRequest,
  GoogleAuthProfileRequiredResponse,
  GoogleAuthRequest,
  GoogleAuthResponse,
} from '@shared/types'
import { api } from '../../lib/api'
import { clearAuthToken, getAuthToken, setAuthToken } from '../../lib/authToken'
import {
  AuthContext,
  type AuthMode,
  type FormData,
  type GoogleProfileState,
  type TrainerData,
} from './authContextDefinition'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [mode, setMode] = useState<AuthMode>('signup')
  const [currentStep, setCurrentStep] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [trainerData, setTrainerData] = useState<TrainerData | null>(null)
  const [isInitialized, setIsInitialized] = useState(false)
  const [isExistingUser, setIsExistingUser] = useState(false)
  const [googleProfile, setGoogleProfile] = useState<GoogleProfileState | null>(null)
  const googleSignupTokenRef = useRef<string | null>(null)

  useEffect(() => {
    const stored = localStorage.getItem(TRAINER_DATA_STORAGE_KEY)
    const token = getAuthToken()

    if (stored && token) {
      try {
        setTrainerData(JSON.parse(stored))
      } catch {
        localStorage.removeItem(TRAINER_DATA_STORAGE_KEY)
        clearAuthToken()
      }
    } else {
      localStorage.removeItem(TRAINER_DATA_STORAGE_KEY)
      clearAuthToken()
    }

    setIsInitialized(true)
  }, [])

  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
    fullName: '',
    department: ''
  })

  const openSignup = useCallback((source?: string) => {
    if (source) {
      console.log(`[Analytics] Trainer signup initiated from: ${source}`)
    }
    setMode('signup')
    setCurrentStep(0)
    setError(null)
    setSuccess(false)
    setIsOpen(true)
  }, [])

  const openSignin = useCallback(() => {
    console.log('[Analytics] Trainer signin initiated')
    setMode('signin')
    setCurrentStep(0)
    setError(null)
    setSuccess(false)
    setIsOpen(true)
  }, [])

  const closeAuth = useCallback(() => {
    setIsOpen(false)
    // Reset form after closing
    setTimeout(() => {
      setCurrentStep(0)
      setIsLoading(false)
      setError(null)
      setSuccess(false)
      setGoogleProfile(null)
      googleSignupTokenRef.current = null
      setFormData({
        email: '',
        password: '',
        fullName: '',
        department: ''
      })
    }, 300)
  }, [])

  const switchMode = useCallback((newMode: AuthMode) => {
    setMode(newMode)
    setCurrentStep(0)
    setError(null)
    setSuccess(false)
    setGoogleProfile(null)
    googleSignupTokenRef.current = null
    setFormData(prev => ({
      ...prev,
      password: '',
      fullName: '',
      department: ''
    }))
  }, [])

  const nextStep = useCallback(() => {
    const maxSteps = mode === 'signup' ? 3 : 1 // Signin only has 1 step
    setCurrentStep(prev => Math.min(prev + 1, maxSteps))
  }, [mode])

  const prevStep = useCallback(() => {
    setCurrentStep(prev => Math.max(prev - 1, 0))
  }, [])

  const updateFormData = useCallback((field: keyof FormData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }, [])

  const clearError = useCallback(() => {
    setError(null)
    setIsExistingUser(false)
  }, [])

  const setSignupError = useCallback((message: string) => {
    setError(message)
    setIsExistingUser(false)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TRAINER_DATA_STORAGE_KEY)
    clearAuthToken()
    setTrainerData(null)
    setMode('signin')
    setCurrentStep(0)
    setSuccess(false)
    setError(null)
    setGoogleProfile(null)
    googleSignupTokenRef.current = null
  }, [])

  const updateTrainerData = useCallback((updatedTrainer: TrainerData) => {
    setTrainerData(updatedTrainer)
    localStorage.setItem(TRAINER_DATA_STORAGE_KEY, JSON.stringify(updatedTrainer))
  }, [])

  const persistAuth = useCallback((data: AuthResponse) => {
    const { token, ...trainer } = data
    setAuthToken(token)
    setTrainerData(trainer)
    localStorage.setItem(TRAINER_DATA_STORAGE_KEY, JSON.stringify(trainer))
    setGoogleProfile(null)
    googleSignupTokenRef.current = null
    setSuccess(true)
  }, [])

  const submitForm = useCallback(async () => {
    try {
      setError(null)
      setIsExistingUser(false)
      setIsLoading(true)

      const endpoint = mode === 'signup' ? API_ENDPOINTS.SIGNUP : API_ENDPOINTS.SIGNIN
      const body = mode === 'signup'
        ? {
            email: formData.email,
            password: formData.password,
            fullName: formData.fullName,
            department: formData.department,
          }
        : {
            email: formData.email,
            password: formData.password,
          }

      const data = await api.post<AuthResponse>(endpoint, body)

      console.log(`[Trainer ${mode}] Success:`, { id: data.id, email: data.email })
      persistAuth(data)

      setTimeout(() => {
        closeAuth()
        setSuccess(false)
      }, 2000)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred'
      console.error(`[Trainer ${mode}] Error:`, errorMessage)
      setError(errorMessage)
      setIsExistingUser(errorMessage.toLowerCase().includes('already registered'))
    } finally {
      setIsLoading(false)
    }
  }, [formData, mode, closeAuth, persistAuth])

  const signInWithGoogle = useCallback(async (credential: string) => {
    try {
      setError(null)
      setIsExistingUser(false)
      setIsLoading(true)

      const data = await api.post<GoogleAuthResponse>(API_ENDPOINTS.GOOGLE_AUTH, {
        credential,
      } satisfies GoogleAuthRequest)

      if ('requiresProfile' in data) {
        const pending = data as GoogleAuthProfileRequiredResponse
        googleSignupTokenRef.current = pending.googleSignupToken
        setGoogleProfile({ email: pending.email, fullName: pending.fullName })
        setMode('signup')
        setIsOpen(true)
        setFormData(prev => ({ ...prev, email: pending.email, fullName: pending.fullName }))
        return
      }

      console.log('[Trainer google] Success:', { id: data.id, email: data.email })
      persistAuth(data)
      setTimeout(() => {
        closeAuth()
        setSuccess(false)
      }, 2000)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Google sign-in failed'
      console.error('[Trainer google] Error:', errorMessage)
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }, [closeAuth, persistAuth])

  const completeGoogleSignup = useCallback(async (department: TrainerDepartment, fullName?: string) => {
    const token = googleSignupTokenRef.current
    if (!token) {
      setError('Google sign-in session expired. Please continue with Google again.')
      setGoogleProfile(null)
      return
    }

    try {
      setError(null)
      setIsLoading(true)

      const data = await api.post<AuthResponse>(API_ENDPOINTS.GOOGLE_AUTH_COMPLETE, {
        googleSignupToken: token,
        department,
        fullName,
      } satisfies GoogleAuthCompleteRequest)

      console.log('[Trainer google] Signup complete:', { id: data.id, email: data.email })
      persistAuth(data)
      setTimeout(() => {
        closeAuth()
        setSuccess(false)
      }, 2000)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to complete Google signup'
      console.error('[Trainer google] Complete error:', errorMessage)
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }, [closeAuth, persistAuth])

  return (
    <AuthContext.Provider
      value={{
        isInitialized,
        isOpen,
        mode,
        currentStep,
        formData,
        isLoading,
        error,
        success,
        isExistingUser,
        trainerData,
        googleProfile,
        openSignup,
        openSignin,
        closeAuth,
        switchMode,
        nextStep,
        prevStep,
        updateFormData,
        submitForm,
        signInWithGoogle,
        completeGoogleSignup,
        clearError,
        setSignupError,
        logout,
        updateTrainerData
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
