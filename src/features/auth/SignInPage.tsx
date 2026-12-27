import { useEffect, useMemo } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from './useAuth'
import { AuthForm } from './AuthForm'

export function SignInPage() {
  const { success, switchMode, trainerData, mode, isInitialized } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const nextPath = useMemo(() => {
    const next = searchParams.get('next')
    return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
  }, [searchParams])

  useEffect(() => {
    switchMode('signin')
  }, [switchMode])

  useEffect(() => {
    if (success && trainerData && mode === 'signin') {
      navigate(nextPath, { replace: true })
    }
  }, [success, trainerData, mode, navigate, nextPath])

  if (isInitialized && trainerData && !success) {
    return <Navigate to={nextPath} replace />
  }

  return (
    <div className="flex min-h-[calc(100vh-12rem)] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60">
          <div className="bg-gradient-to-br from-brand-500 via-brand-600 to-emerald-700 px-8 py-8 text-white">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/70">Trainer portal</p>
            <h1 className="mt-1 text-2xl font-bold">Welcome back</h1>
            <p className="mt-1 text-sm text-white/80">Sign in or create an account to manage your resources and profile.</p>
          </div>

          <div className="p-8">
            <AuthForm />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between text-sm">
          <Link to="/" className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-800">
            <ArrowLeft size={15} /> Back to site
          </Link>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          CBET Resource Platform — Trainer access
        </p>
      </div>
    </div>
  )
}
