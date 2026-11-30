import { createContext } from 'react'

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
  openSignup: (source?: string) => void
  openSignin: () => void
  closeAuth: () => void
  switchMode: (newMode: AuthMode) => void
  nextStep: () => void
  prevStep: () => void
  updateFormData: (field: keyof FormData, value: string) => void
  submitForm: () => Promise<void>
  clearError: () => void
  setSignupError: (message: string) => void
  logout: () => void
  updateTrainerData: (updatedTrainer: TrainerData) => void
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)
