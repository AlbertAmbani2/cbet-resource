import { Link } from 'react-router-dom'
import { useTrainerSignup } from '../features/onboarding/hooks/useTrainerSignup'
import './Footer.css'

export default function Footer() {
  const { openSignup } = useTrainerSignup()

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-content">
          <div className="footer-section brand">
            <h3 className="footer-logo">tvet-resource</h3>
            <p className="footer-description">
              Lesson plans, notes, and assessments from Kenyan TVET trainers.
            </p>
          </div>

          <div className="footer-section">
            <h4>Explore</h4>
            <ul>
              <li><Link to="/#resources">Resources</Link></li>
              <li><Link to="/leaderboard">Leaderboard</Link></li>
              <li><Link to="/#faq">FAQ</Link></li>
            </ul>
          </div>

          <div className="footer-section">
            <h4>For Trainers</h4>
            <ul>
              <li><Link to="/#trainer-cta">Share resources</Link></li>
              <li>
                <button
                  type="button"
                  className="footer-link-button"
                  onClick={() => openSignup('footer')}
                >
                  Become a Trainer
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-divider"></div>

        <div className="footer-bottom">
          <p>Copyright tvet-resource. All rights reserved | Empowering TVET Education in Kenya</p>
        </div>
      </div>
    </footer>
  )
}
