import { useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, CircleCheckBig, Eye, EyeOff, Laptop, Briefcase, Car, Hotel, HardHat, Plane, Palmtree, Stethoscope, Users, X } from 'lucide-react'
import { useAuth } from './useAuth'
import { GoogleSignInButton } from './GoogleSignInButton'
import { TRAINER_SIGNUP_FLOW } from '../../config/trainerOnboarding'
import { VALIDATION } from '@shared/constants'
import type { TrainerDepartment } from '@shared/types'
import '../onboarding/TrainerOnboarding.css'

const DEPARTMENT_ICONS: Record<string, React.ReactNode> = {
  'ICT': <Laptop size={22} />,
  'Business': <Briefcase size={22} />,
  'Automotive': <Car size={22} />,
  'Hospitality': <Hotel size={22} />,
  'Construction': <HardHat size={22} />,
  'Tourism': <Plane size={22} />,
  'Agriculture': <Palmtree size={22} />,
  'Health': <Stethoscope size={22} />,
  'Other': <Users size={22} />,
}

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  let score = 0
  if (password.length >= 8) score++
  if (/[a-z]/.test(password)) score++
  if (/[A-Z]/.test(password)) score++
  if (/[0-9]/.test(password)) score++

  if (score <= 1) return { score, label: 'Weak', color: '#ef4444' }
  if (score <= 3) return { score, label: 'Medium', color: '#f59e0b' }
  return { score, label: 'Strong', color: '#10b981' }
}

interface FieldErrors {
  email?: string
  password?: string
  fullName?: string
  department?: string
}

export function AuthForm() {
  const {
    mode,
    switchMode,
    formData,
    isLoading,
    error,
    success,
    isExistingUser,
    googleProfile,
    updateFormData,
    submitForm,
    completeGoogleSignup,
    clearError,
  } = useAuth()

  const [showPassword, setShowPassword] = useState(false)
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<FieldErrors>({})

  useEffect(() => {
    setTouched({})
    setErrors({})
    setShowPassword(false)
  }, [mode, googleProfile])

  const strength = getPasswordStrength(formData.password)

  const validate = (): FieldErrors => {
    const errs: FieldErrors = {}
    if (!formData.email) errs.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errs.email = 'Invalid email format'

    if (!formData.password) errs.password = 'Password is required'
    else if (mode === 'signup' && (
      formData.password.length < VALIDATION.PASSWORD.MIN_LENGTH
      || !/[A-Z]/.test(formData.password)
      || !/[a-z]/.test(formData.password)
      || !/[0-9]/.test(formData.password)
    )) errs.password = VALIDATION.PASSWORD.ERROR_MESSAGE

    if (mode === 'signup') {
      if (!formData.fullName) errs.fullName = 'Full name is required'
      if (!formData.department) errs.department = 'Select a department'
    }
    return errs
  }

  const handleFieldChange = (field: keyof typeof formData, value: string) => {
    updateFormData(field, value)
    if (touched[field]) {
      const newErrors = validate()
      setErrors(prev => ({ ...prev, [field]: newErrors[field as keyof FieldErrors] }))
    }
  }

  const handleBlur = (field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }))
    const newErrors = validate()
    setErrors(prev => ({ ...prev, [field]: newErrors[field as keyof FieldErrors] }))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const newErrors = validate()
    setErrors(newErrors)
    setTouched({ email: true, password: true, fullName: true, department: true })
    if (Object.keys(newErrors).length > 0) return
    await submitForm()
  }

  const handleGoogleComplete = async (e: FormEvent) => {
    e.preventDefault()
    if (!formData.department) {
      setErrors({ department: 'Select a department' })
      return
    }
    await completeGoogleSignup(formData.department as TrainerDepartment, formData.fullName || undefined)
  }

  return (
    <div className="auth-form">
      {error && (
        <div className="modal-error" role="alert">
          <div className="error-content">
            <AlertTriangle size={16} />
            <span>{error}</span>
            <button className="error-close" onClick={clearError} aria-label="Dismiss error">
              <X size={14} />
            </button>
          </div>
          {isExistingUser && (
            <div className="error-action">
              <p>This email is already registered.</p>
              <button type="button" className="btn-primary" onClick={() => switchMode('signin')}>
                Switch to Sign In
              </button>
            </div>
          )}
        </div>
      )}

      {success && (
        <div className="modal-success" role="status">
          <div className="success-content">
            <CircleCheckBig size={20} />
            <span>{mode === 'signup' ? 'Account created successfully!' : 'Signed in successfully!'}</span>
            <p className="success-subtext">Taking you to your dashboard…</p>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="modal-loading">
          <div className="spinner" />
          <p>Continuing…</p>
        </div>
      )}

      {!isLoading && !success && (
        <>
          <GoogleSignInButton />

          {!googleProfile && (
            <>
              <div className="auth-divider"><span>or with email</span></div>

              <div className="auth-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  className={mode === 'signup' ? 'active' : ''}
                  onClick={() => switchMode('signup')}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signin'}
                  className={mode === 'signin' ? 'active' : ''}
                  onClick={() => switchMode('signin')}
                >
                  Sign In
                </button>
              </div>

              {mode === 'signup' ? (
                <form className="signup-form" onSubmit={handleSubmit} noValidate>
                  <div className={`form-group ${errors.email ? 'has-error' : ''}`}>
                    <label htmlFor="signup-email">Email Address</label>
                    <input
                      id="signup-email"
                      type="email"
                      placeholder="your@email.com"
                      autoComplete="email"
                      value={formData.email}
                      onChange={e => handleFieldChange('email', e.target.value)}
                      onBlur={() => handleBlur('email')}
                    />
                    {errors.email && <span className="field-error">{errors.email}</span>}
                  </div>

                  <div className={`form-group ${errors.password ? 'has-error' : ''}`}>
                    <label htmlFor="signup-password">Password</label>
                    <div className="password-wrapper">
                      <input
                        id="signup-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Create a strong password"
                        autoComplete="new-password"
                        value={formData.password}
                        onChange={e => handleFieldChange('password', e.target.value)}
                        onBlur={() => handleBlur('password')}
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowPassword(prev => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {errors.password && <span className="field-error">{errors.password}</span>}
                    {formData.password && (
                      <div className="strength-meter">
                        <div
                          className="strength-bar"
                          style={{ width: `${(strength.score / 4) * 100}%`, background: strength.color }}
                        />
                        <span className="strength-label" style={{ color: strength.color }}>{strength.label}</span>
                      </div>
                    )}
                  </div>

                  <div className={`form-group ${errors.fullName ? 'has-error' : ''}`}>
                    <label htmlFor="signup-fullName">Full Name</label>
                    <input
                      id="signup-fullName"
                      type="text"
                      placeholder="Your full name"
                      autoComplete="name"
                      value={formData.fullName}
                      onChange={e => handleFieldChange('fullName', e.target.value)}
                      onBlur={() => handleBlur('fullName')}
                    />
                    {errors.fullName && <span className="field-error">{errors.fullName}</span>}
                  </div>

                  <div className={`form-group ${errors.department ? 'has-error' : ''}`}>
                    <label>Department</label>
                    <div className="dept-grid">
                      {TRAINER_SIGNUP_FLOW.departments.map(dept => (
                        <button
                          key={dept}
                          type="button"
                          className={`dept-card ${formData.department === dept ? 'selected' : ''}`}
                          onClick={() => {
                            updateFormData('department', dept)
                            setTouched(prev => ({ ...prev, department: true }))
                            setErrors(prev => ({ ...prev, department: undefined }))
                          }}
                        >
                          <span className="dept-card-icon">{DEPARTMENT_ICONS[dept]}</span>
                          <span className="dept-card-name">{dept}</span>
                        </button>
                      ))}
                    </div>
                    {errors.department && <span className="field-error">{errors.department}</span>}
                  </div>

                  <button type="submit" className="btn-primary btn-submit" disabled={isLoading}>
                    Create Account
                  </button>

                  <p className="form-footer-text">
                    Already have an account?{' '}
                    <button type="button" className="link-btn" onClick={() => switchMode('signin')}>
                      Sign in
                    </button>
                  </p>
                </form>
              ) : (
                <form className="signup-form" onSubmit={handleSubmit} noValidate>
                  <div className={`form-group ${errors.email ? 'has-error' : ''}`}>
                    <label htmlFor="signin-email">Email Address</label>
                    <input
                      id="signin-email"
                      type="email"
                      placeholder="your@email.com"
                      autoComplete="email"
                      value={formData.email}
                      onChange={e => handleFieldChange('email', e.target.value)}
                      onBlur={() => handleBlur('email')}
                    />
                    {errors.email && <span className="field-error">{errors.email}</span>}
                  </div>

                  <div className={`form-group ${errors.password ? 'has-error' : ''}`}>
                    <label htmlFor="signin-password">Password</label>
                    <div className="password-wrapper">
                      <input
                        id="signin-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        value={formData.password}
                        onChange={e => handleFieldChange('password', e.target.value)}
                        onBlur={() => handleBlur('password')}
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowPassword(prev => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {errors.password && <span className="field-error">{errors.password}</span>}
                  </div>

                  <button type="submit" className="btn-primary btn-submit" disabled={isLoading}>
                    Sign In
                  </button>

                  <p className="form-footer-text">
                    New here?{' '}
                    <button type="button" className="link-btn" onClick={() => switchMode('signup')}>
                      Create an account
                    </button>
                  </p>
                </form>
              )}
            </>
          )}

          {googleProfile && (
            <form className="signup-form" onSubmit={handleGoogleComplete} noValidate>
              <p className="google-profile-hint">
                Finish setting up your Google account for <strong>{googleProfile.email}</strong>
              </p>

              <div className={`form-group ${errors.fullName ? 'has-error' : ''}`}>
                <label htmlFor="google-fullName">Full Name</label>
                <input
                  id="google-fullName"
                  type="text"
                  value={formData.fullName}
                  onChange={e => handleFieldChange('fullName', e.target.value)}
                  autoComplete="name"
                />
              </div>

              <div className={`form-group ${errors.department ? 'has-error' : ''}`}>
                <label>Department</label>
                <div className="dept-grid">
                  {TRAINER_SIGNUP_FLOW.departments.map(dept => (
                    <button
                      key={dept}
                      type="button"
                      className={`dept-card ${formData.department === dept ? 'selected' : ''}`}
                      onClick={() => {
                        updateFormData('department', dept)
                        setErrors(prev => ({ ...prev, department: undefined }))
                      }}
                    >
                      <span className="dept-card-icon">{DEPARTMENT_ICONS[dept]}</span>
                      <span className="dept-card-name">{dept}</span>
                    </button>
                  ))}
                </div>
                {errors.department && <span className="field-error">{errors.department}</span>}
              </div>

              <button type="submit" className="btn-primary btn-submit" disabled={isLoading}>
                Complete Sign Up
              </button>
            </form>
          )}
        </>
      )}
    </div>
  )
}
