import dotenv from 'dotenv'

dotenv.config()

function getAppUrl():string {
    const appUrl = process.env.APP_URL || process.env.FRONTEND_URL || 'http://localhost:5173'
  return appUrl.replace(/\/$/, '')
}

export async function sendVerificationEmail(to: string, rawToken: string): Promise<void> {
  const verifyUrl = `${getAppUrl()}/verify-email?token=${encodeURIComponent(rawToken)}`
  const resendApiKey = process.env.RESEND_API_KEY
  const emailFrom = process.env.EMAIL_FROM || 'CBET Resource <no-reply@example.com>'
  const ttlMinutes = process.env.EMAIL_VERIFICATION_TTL_MINUTES || '60'

  if (!resendApiKey) {
    console.log('[Mailer] RESEND_API_KEY not set. Verification link (dev fallback):')
    console.log(`[Mailer] To: ${to}`)
    console.log(`[Mailer] Link: ${verifyUrl}`)
    return
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: emailFrom,
      to: [to],
      subject: 'Verify your TVET Resource email',
      html: `
        <p>Welcome to CBET Resource.</p>
        <p>Please verify your email address by clicking the link below:</p>
        <p><a href="${verifyUrl}">Verify email</a></p>
        <p>This link expires in ${ttlMinutes} minutes.</p>
        <p>If you did not create this account, you can ignore this email.</p>
      `,
    }),
  })

  if (!response.ok) {
    const details = await response.text().catch(() => '')
    throw new Error(`Failed to send verification email: ${response.status} ${details}`.trim())
  }
}