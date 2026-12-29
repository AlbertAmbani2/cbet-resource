import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import './FAQ.css'

interface FAQItem {
  id: number
  question: string
  answer: string
}

export default function FAQ() {
  const [openId, setOpenId] = useState<number | null>(0)

  const faqs: FAQItem[] = [
    {
      id: 0,
      question: 'Do I need an account to download resources?',
      answer: 'No. You can browse and download published free resources without signing in. A trainer account is only needed if you want to upload materials.'
    },
    {
      id: 1,
      question: 'How do trainers share resources?',
      answer: 'Create a trainer account, choose your department, and upload lesson plans, notes, or schemes of work. Once approved, they appear in the library for educators and learners to find.'
    }
  ]

  return (
    <section id="faq" className="faq">
      <div className="container">
        <h2 className="faq-heading">Common Questions</h2>

        <div className="faq-container">
          {faqs.map((faq) => (
            <div
              key={faq.id}
              className={`faq-item ${openId === faq.id ? 'active' : ''}`}
            >
              <button
                type="button"
                className="faq-question"
                aria-expanded={openId === faq.id}
                onClick={() => setOpenId(openId === faq.id ? null : faq.id)}
              >
                <span>{faq.question}</span>
                <span className="toggle-icon">
                  {openId === faq.id ? <X size={18} /> : <Plus size={18} />}
                </span>
              </button>
              {openId === faq.id && (
                <div className="faq-answer">
                  <p>{faq.answer}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
