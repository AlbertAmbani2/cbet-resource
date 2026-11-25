import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Loader, AlertTriangle, CheckCircle, XCircle, Clock, FileText, User, Calendar, CreditCard } from 'lucide-react'
import { useAuth } from '../auth'
import { api } from '../../lib/api'
import { API_ENDPOINTS } from '@shared/constants'
import { PageHeader, StatCard } from '../../components/ui'
import type { Resource, ResourceStatus } from '@shared/types'

interface AdminResource extends Resource {
  trainerName?: string
  trainerDepartment?: string
}

interface AdminStats {
  pending: number
  approved: number
  rejected: number
  paid: number
}

const statusStyles: Record<ResourceStatus, string> = {
  draft: 'bg-slate-100 text-slate-600',
  pending_review: 'bg-amber-50 text-amber-700',
  approved: 'bg-emerald-50 text-emerald-700',
  rejected: 'bg-red-50 text-red-700',
}

export default function AdminPage() {
  const { trainerData } = useAuth()

  const [resources, setResources] = useState<AdminResource[]>([])
  const [stats, setStats] = useState<AdminStats>({ pending: 0, approved: 0, rejected: 0, paid: 0 })
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [rejectModal, setRejectModal] = useState<{ resourceId: string; title: string } | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const isAdmin = trainerData?.isAdmin

  const fetchResources = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.get<{ data: AdminResource[]; stats: AdminStats }>(
        API_ENDPOINTS.ADMIN_RESOURCES,
        { status: 'all' }
      )
      setResources(data.data)
      setPriceDrafts(Object.fromEntries(data.data.map(resource => [resource.id, String(resource.priceKes)])))
      if (data.stats) setStats(data.stats)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load resources')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isAdmin) return
    void fetchResources()
  }, [isAdmin, fetchResources])

  const handleApprove = async (resourceId: string) => {
    setActionLoading(`approve:${resourceId}`)
    try {
      const updated = await api.put<Resource>(API_ENDPOINTS.ADMIN_APPROVE_RESOURCE(resourceId))
      setResources(prev => prev.map(resource => resource.id === resourceId ? { ...resource, ...updated } : resource))
      setStats(prev => ({ ...prev, pending: prev.pending - 1, approved: prev.approved + 1 }))
      setNotice('Resource approved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve resource')
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async () => {
    if (!rejectModal) return
    setActionLoading(`reject:${rejectModal.resourceId}`)
    try {
      const updated = await api.put<Resource>(
        API_ENDPOINTS.ADMIN_REJECT_RESOURCE(rejectModal.resourceId),
        { reason: rejectReason || undefined }
      )
      setResources(prev => prev.map(resource => (
        resource.id === rejectModal.resourceId ? { ...resource, ...updated } : resource
      )))
      setStats(prev => ({ ...prev, pending: prev.pending - 1, rejected: prev.rejected + 1 }))
      setRejectModal(null)
      setRejectReason('')
      setNotice('Resource rejected.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject resource')
    } finally {
      setActionLoading(null)
    }
  }

  const handleSavePrice = async (resourceId: string, priceKes: number) => {
    if (!Number.isInteger(priceKes) || priceKes < 0 || priceKes > 1000000) {
      setError('Price must be an integer between 0 and 1000000')
      return
    }

    setActionLoading(`price:${resourceId}`)
    setError(null)
    setNotice(null)
    try {
      const updated = await api.put<Resource>(
        API_ENDPOINTS.ADMIN_SET_RESOURCE_PRICING(resourceId),
        { priceKes }
      )
      setResources(prev => prev.map(resource => resource.id === resourceId ? { ...resource, ...updated } : resource))
      setPriceDrafts(prev => ({ ...prev, [resourceId]: String(updated.priceKes) }))
      setNotice(priceKes === 0 ? 'Material is now free.' : `Price set to KES ${priceKes}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update pricing')
    } finally {
      setActionLoading(null)
    }
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <AlertTriangle size={26} />
        </span>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Access denied</h1>
          <p className="mt-1 text-sm text-slate-500">You do not have permission to view the admin panel.</p>
        </div>
        <Link
          to="/dashboard"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Back to overview
        </Link>
      </div>
    )
  }

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Admin panel"
        description="Review submissions and set per-material prices. KES 0 means free access."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Clock} label="Pending review" value={stats.pending} tone="amber" />
        <StatCard icon={CheckCircle} label="Approved" value={stats.approved} tone="brand" />
        <StatCard icon={CreditCard} label="Paid materials" value={stats.paid} tone="sky" />
        <StatCard icon={XCircle} label="Rejected" value={stats.rejected} tone="red" />
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-red-500" />
          <p className="flex-1 text-sm text-red-700">{error}</p>
          <button type="button" onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
            <XCircle size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <CheckCircle size={18} className="mt-0.5 shrink-0 text-emerald-500" />
          <p className="flex-1 text-sm text-emerald-700">{notice}</p>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-400 hover:text-emerald-600">
            <XCircle size={16} />
          </button>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="flex items-center gap-3 text-slate-500">
            <Loader size={20} className="animate-spin" />
            <span>Loading resources...</span>
          </div>
        </div>
      )}

      {!loading && !error && resources.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <CheckCircle size={40} className="mx-auto mb-3 text-emerald-300" />
          <p className="font-semibold text-slate-900">No resources yet</p>
          <p className="mt-1 text-sm text-slate-500">Trainer submissions will appear here.</p>
        </div>
      )}

      {!loading && resources.length > 0 && (
        <div className="space-y-4">
          {resources.map(resource => {
            const isPending = resource.status === 'pending_review'
            const busy = actionLoading === `approve:${resource.id}`
              || actionLoading === `reject:${resource.id}`
              || actionLoading === `price:${resource.id}`
            const draft = priceDrafts[resource.id] ?? String(resource.priceKes)

            return (
              <div key={resource.id} className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                        <FileText size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate font-semibold text-slate-900">{resource.title}</h3>
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusStyles[resource.status]}`}>
                            {resource.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <User size={11} /> {resource.trainerName || 'Unknown Trainer'}
                          </span>
                          <span>{resource.trainerDepartment || resource.department}</span>
                          <span className="capitalize">{resource.resourceType?.replace(/_/g, ' ')}</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={11} /> {formatDate(resource.uploadedAt || resource.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <p className="ml-12 mt-2 line-clamp-2 text-sm text-slate-600">
                      {resource.description || 'No description'}
                    </p>
                  </div>

                  {isPending && (
                    <div className="flex shrink-0 items-center gap-2 md:flex-col md:items-stretch">
                      <button
                        type="button"
                        onClick={() => void handleApprove(resource.id)}
                        disabled={busy}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <CheckCircle size={14} /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectModal({ resourceId: resource.id, title: resource.title })}
                        disabled={busy}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                      >
                        <XCircle size={14} /> Reject
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor={`price-${resource.id}`}>
                      Price (KES)
                    </label>
                    <input
                      id={`price-${resource.id}`}
                      type="number"
                      min="0"
                      step="1"
                      value={draft}
                      onChange={event => setPriceDrafts(prev => ({ ...prev, [resource.id]: event.target.value }))}
                      className="w-32 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSavePrice(resource.id, Number(draft))}
                    disabled={busy}
                    className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
                  >
                    {actionLoading === `price:${resource.id}` ? 'Saving...' : 'Save price'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSavePrice(resource.id, 0)}
                    disabled={busy}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
                  >
                    Mark free
                  </button>
                  <p className="text-xs text-slate-400">
                    {resource.priceKes > 0 ? `Learners pay KES ${resource.priceKes} once` : 'Free access'}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => { setRejectModal(null); setRejectReason('') }}
          />
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="mb-1 text-lg font-semibold text-slate-900">Reject Resource</h3>
            <p className="mb-4 truncate text-sm text-slate-500">"{rejectModal.title}"</p>
            <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="reject-reason">
              Rejection Reason <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="reject-reason"
              value={rejectReason}
              onChange={event => setRejectReason(event.target.value)}
              rows={3}
              placeholder="Explain why this resource was rejected..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
            />
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => { setRejectModal(null); setRejectReason('') }}
                className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleReject()}
                disabled={actionLoading === `reject:${rejectModal.resourceId}`}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                <XCircle size={14} /> Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
