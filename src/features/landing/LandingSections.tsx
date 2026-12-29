import { CheckCircle2, GraduationCap, ShieldCheck } from 'lucide-react'
import ResourceBrowser from '../resources/ResourceBrowser'
import TrainerBand from './TrainerBand'
import FAQ from './FAQ'
import ErrorBoundary from '../../components/ui/ErrorBoundary'
import './landingSections.css'

const TRUST_ITEMS = [
  { icon: CheckCircle2, label: 'Free to download' },
  { icon: ShieldCheck, label: 'Reviewed by admin/trainers' },
  { icon: GraduationCap, label: 'Built for Kenyan TVET trainers' },
]

export default function LandingSections() {
  return (
    <>
      <div className="trust-strip" aria-label="Why use tvet-resource">
        <ul className="trust-strip-list">
          {TRUST_ITEMS.map(({ icon: Icon, label }) => (
            <li key={label} className="trust-strip-item">
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </div>
      <ErrorBoundary><ResourceBrowser /></ErrorBoundary>
      <TrainerBand />
      <FAQ />
    </>
  )
}
