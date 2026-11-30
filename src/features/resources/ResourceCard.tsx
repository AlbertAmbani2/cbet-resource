import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Star, Award, CheckCircle, MessageSquare, User } from 'lucide-react'
import './ResourceCard.css'
import type { Resource } from '@shared/types'
import { ResourceReviewModal } from './ResourceReviewModal'
import MaterialDownloadButton from '../payments/MaterialDownloadButton'

interface ResourceCardProps {
  resource: Resource
  onDownload?: (resource: Resource) => void
  showReviewModal?: boolean
}

export default function ResourceCard({ resource, onDownload }: ResourceCardProps) {
  const [showReviews, setShowReviews] = useState(false)

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return ''
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  const formatNumber = (num?: number): string => {
    if (!num) return '0'
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toString()
  }

  return (
    <div className="resource-card">
      <div className="card-header">
        <div className="meta-badges">
          <span className="badge badge-department">{resource.department}</span>
          <span className="badge badge-type">{resource.resourceType.replace(/_/g, ' ')}</span>
          <span className={`badge ${resource.priceKes > 0 ? 'badge-type' : 'badge-department'}`}>
            {resource.priceKes > 0 ? `KES ${resource.priceKes}` : 'Free'}
          </span>
        </div>
      </div>

      <Link to={`/resources/${resource.id}`} className="card-title-link">
        <h3 className="card-title">{resource.title}</h3>
      </Link>

      {resource.cbetUnits && (
        <div className="cbet-units">
          <Award size={14} />
          <span>{resource.cbetUnits}</span>
        </div>
      )}

      <p className="card-description">
        {resource.description && resource.description.length > 100
          ? resource.description.substring(0, 100) + '...'
          : resource.description || 'No description provided'}
      </p>

      <div className="card-stats">
        <div className="stat-item">
          <Download size={14} />
          <span>{formatNumber(resource.downloadCount)}</span>
        </div>
        <div className="stat-item">
          <Star size={14} fill={resource.rating > 0 ? 'currentColor' : 'none'} />
          <span>{resource.rating > 0 ? resource.rating.toFixed(1) : '—'}</span>
        </div>
        <button type="button" className="stat-item stat-link" onClick={() => setShowReviews(true)}>
          <MessageSquare size={14} />
          <span>Reviews</span>
        </button>
        {resource.approvalDate && (
          <div className="stat-item approval-date">
            <CheckCircle size={14} />
            {formatDate(resource.approvalDate)}
          </div>
        )}
      </div>

      <div className="card-actions">
        <Link
          to={`/trainer/${resource.trainerId}`}
          className="btn-preview"
        >
          <User size={14} />
          Trainer
        </Link>
        <MaterialDownloadButton
          resource={resource}
          className="btn-download"
          onDownloaded={() => onDownload?.(resource)}
        />
      </div>

      {showReviews && (
        <ResourceReviewModal
          resourceId={resource.id}
          resourceTitle={resource.title}
          onClose={() => setShowReviews(false)}
        />
      )}
    </div>
  )
}
