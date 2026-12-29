import { ArrowRight } from 'lucide-react'
import { useTrainerSignup } from '../onboarding/hooks/useTrainerSignup'
import './TrainerBand.css'

export default function TrainerBand() {
  const { openSignup } = useTrainerSignup()

  return (
    <section id="trainer-cta" className="trainer-band">
      <div className="container">
        <div className="trainer-band-card">
          <div className="trainer-band-copy">
            <span className="trainer-band-kicker">For TVET Trainers</span>
            <h2 className="trainer-band-title">Are you a TVET trainer? Share your resources.</h2>
            <p className="trainer-band-subtitle">
              Upload lesson plans, notes, and schemes of work to help educators and learners across Kenya.
            </p>
          </div>

          <button
            type="button"
            className="trainer-band-btn"
            onClick={() => openSignup('trainer-cta')}
          >
            Become a Trainer
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  )
}
