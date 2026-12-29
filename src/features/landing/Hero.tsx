import { ArrowRight } from 'lucide-react'
import { SparklesCore } from '../../components/ui'
import './Hero.css'

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function Hero() {
  const handleBrowseClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    scrollToSection('resources')
    window.setTimeout(() => {
      document.getElementById('resource-search')?.focus({ preventScroll: true })
    }, 450)
  }

  const handleTrainerClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    scrollToSection('trainer-cta')
  }

  return (
    <section id="hero" className="hero">
      <div className="hero-sparkles" aria-hidden="true">
        <SparklesCore
          background="transparent"
          minSize={0.6}
          maxSize={1.6}
          particleDensity={60}
          particleColor="#0aa26d"
          speed={1.2}
          className="hero-sparkles-canvas"
        />
      </div>
      <div className="hero-inner">
        <span className="hero-eyebrow">Kenya&apos;s TVET Resource Library</span>
        <h1 className="hero-heading">
          Download TVET <span className="hero-highlight">lesson plans, notes &amp; assessments.</span>
        </h1>
        <p className="hero-subtext">
          Teaching materials shared by Kenyan TVET trainers. Search by department or topic, preview, and download in minutes.
        </p>

        <div className="hero-actions">
          <a href="#resources" className="hero-primary-cta" onClick={handleBrowseClick}>
            Browse resources
            <ArrowRight size={18} aria-hidden="true" />
          </a>
          <a href="#trainer-cta" className="hero-trainer-link" onClick={handleTrainerClick}>
            Are you a trainer? Share resources
          </a>
        </div>
      </div>
    </section>
  )
}
