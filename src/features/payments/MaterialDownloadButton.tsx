import { useEffect, useRef, useState } from 'react'
import { CreditCard, Download, Loader } from 'lucide-react'
import type { Resource } from '@shared/types'
import { checkMaterialAccess, startMaterialDownload } from '../../lib/materialAccess'
import MaterialPurchaseModal from './MaterialPurchaseModal'

interface MaterialDownloadButtonProps {
  resource: Resource
  className?: string
  onDownloaded?: () => void
}

interface AccessResult {
  resourceId: string
  purchased: boolean
  checked: boolean
}

export default function MaterialDownloadButton({ resource, className, onDownloaded }: MaterialDownloadButtonProps) {
  const [accessResult, setAccessResult] = useState<AccessResult>({
    resourceId: '',
    purchased: false,
    checked: false,
  })
  const [purchaseOpen, setPurchaseOpen] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const resetTimerRef = useRef<number | null>(null)

  const free = resource.priceKes <= 0
  const currentResult = accessResult.resourceId === resource.id ? accessResult : null
  const purchased = free || Boolean(currentResult?.purchased)
  const checking = !free && !currentResult?.checked
  const requiresPayment = !free && !purchased

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (free) return

    let active = true
    checkMaterialAccess(resource.id)
      .then(access => {
        if (active) {
          setAccessResult({ resourceId: resource.id, purchased: access.purchased, checked: true })
        }
      })
      .catch(() => {
        if (active) {
          setAccessResult({ resourceId: resource.id, purchased: false, checked: true })
        }
      })

    return () => {
      active = false
    }
  }, [resource.id, free])

  const download = () => {
    startMaterialDownload(resource.id)
    setDownloaded(true)
    onDownloaded?.()
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current)
    resetTimerRef.current = window.setTimeout(() => setDownloaded(false), 2000)
  }

  const handleClick = () => {
    if (requiresPayment) {
      setPurchaseOpen(true)
      return
    }
    download()
  }

  const label = checking
    ? 'Checking access...'
    : downloaded
      ? 'Download started'
      : requiresPayment
        ? `Pay KES ${resource.priceKes}`
        : 'Download'

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={handleClick}
        disabled={checking}
      >
        {checking ? (
          <Loader size={16} className="animate-spin" />
        ) : requiresPayment ? (
          <CreditCard size={16} />
        ) : (
          <Download size={16} />
        )}
        {label}
      </button>

      {purchaseOpen && !purchased && (
        <MaterialPurchaseModal
          resource={resource}
          onClose={() => setPurchaseOpen(false)}
          onPurchased={() => {
            setAccessResult({ resourceId: resource.id, purchased: true, checked: true })
            setPurchaseOpen(false)
            download()
          }}
        />
      )}
    </>
  )
}
