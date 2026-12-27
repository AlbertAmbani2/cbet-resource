import { createContext } from 'react'
import type { TrainerDepartment } from '@shared/types'

export type AuthMode = 'signup' | 'signin'

export interface FormData {
  email: string
  password: string
  fullName: string
  department: string
}

export interface TrainerData {
  id: string
  email: string
  fullName: string
  department: string
  createdAt: string
  isVerified: boolean
  isAdmin?: boolean
}

export interface GoogleProfileState {
  email: string
  fullName: string
}

export interface AuthContextType {
  isInitialized: boolean
  isOpen: boolean
  mode: AuthMode
  currentStep: number
  formData: FormData
  isLoading: boolean
  error: string | null
  success: boolean
  isExistingUser: boolean
  trainerData: TrainerData | null
  googleProfile: GoogleProfileState | null
  openSignup: (source?: string) => void
  openSignin: () => void
  closeAuth: () => void
  switchMode: (newMode: AuthMode) => void
  nextStep: () => void
  prevStep: () => void
  updateFormData: (field: keyof FormData, value: string) => void
  submitForm: () => Promise<void>
  signInWithGoogle: (credential: string) => Promise<void>
  completeGoogleSignup: (department: TrainerDepartment, fullName?: string) => Promise<void>
  clearError: () => void
  setSignupError: (message: string) => void
  logout: () => void
  updateTrainerData: (updatedTrainer: TrainerData) => void
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)
