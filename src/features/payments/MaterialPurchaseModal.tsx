import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AlertCircle, CheckCircle, Loader, Smartphone, X } from 'lucide-react'
import type { Resource } from '@shared/types'
import { checkMaterialAccess, initiateMaterialPurchase, rememberLearnerPhone } from '../../lib/materialAccess'

interface MaterialPurchaseModalProps {
  resource: Resource
  onClose: () => void
  onPurchased: () => void
}

export default function MaterialPurchaseModal({ resource, onClose, onPurchased }: MaterialPurchaseModalProps) {
  const [phone, setPhone] = useState('')
  const [status, setStatus] = useState<'idle' | 'starting' | 'polling' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const activeRef = useRef(true)

  useEffect(() => {
    activeRef.current = true
    return () => {
      activeRef.current = false
    }
  }, [])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const digits = phone.replace(/\D/g, '')

    if (!/^(?:0\d{9}|254\d{9})$/.test(digits)) {
      setStatus('error')
      setMessage('Enter a valid Kenyan phone number, for example 0712345678.')
      return
    }

    setStatus('starting')
    setMessage('Sending the M-Pesa prompt to your phone...')

    try {
      const response = await initiateMaterialPurchase(resource.id, digits)
      rememberLearnerPhone(digits)
      setStatus('polling')
      setMessage(response.message)

      for (let attempt = 0; attempt < 20; attempt += 1) {
        await new Promise(resolve => setTimeout(resolve, 3000))
        if (!activeRef.current) return

        const access = await checkMaterialAccess(resource.id, digits)
        if (access.purchased) {
          setStatus('success')
          setMessage('Payment confirmed. Your download is ready.')
          onPurchased()
          return
        }
      }

      if (activeRef.current) {
        setStatus('error')
        setMessage('Payment is still processing. Check your phone, then try your download again.')
      }
    } catch (error) {
      if (activeRef.current) {
        setStatus('error')
        setMessage(error instanceof Error ? error.message : 'Failed to start payment')
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          aria-label="Close payment dialog"
        >
          <X size={18} />
        </button>

        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <Smartphone size={22} />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900">Pay with M-Pesa</h2>
        <p className="mt-1 text-sm text-slate-500">
          {resource.title} · <span className="font-semibold text-slate-700">KES {resource.priceKes}</span>
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="mpesa-phone" className="mb-1.5 block text-sm font-medium text-slate-700">
              Phone number
            </label>
            <input
              id="mpesa-phone"
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={event => setPhone(event.target.value)}
              placeholder="0712345678"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
            <p className="mt-1.5 text-xs text-slate-400">We use this number to restore access later.</p>
          </div>

          {message && (
            <div className={`flex items-start gap-2 rounded-2xl p-3 text-sm ${
              status === 'error' ? 'bg-red-50 text-red-700' : 'bg-brand-50 text-brand-700'
            }`}>
              {status === 'error' ? (
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
              ) : status === 'success' ? (
                <CheckCircle size={16} className="mt-0.5 shrink-0" />
              ) : (
                <Loader size={16} className="mt-0.5 shrink-0 animate-spin" />
              )}
              <span>{message}</span>
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={status === 'starting' || status === 'polling' || status === 'success'}
              className="flex-1 rounded-2xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {status === 'starting' || status === 'polling' ? 'Waiting...' : `Pay KES ${resource.priceKes}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
