import { OAuth2Client, type TokenPayload } from 'google-auth-library';

const clientId = process.env.GOOGLE_CLIENT_ID;

const googleClient = clientId ? new OAuth2Client(clientId) : null;

export interface GoogleIdentity {
  sub: string;
  email: string;
  name: string;
}

export async function verifyGoogleIdToken(credential: string): Promise<GoogleIdentity> {
  if (!googleClient || !clientId) {
    throw new Error('GOOGLE_CLIENT_ID is not configured');
  }

  const ticket = await googleClient.verifyIdToken({
    idToken: credential,
    audience: clientId,
  });

  const payload: TokenPayload | undefined = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email || payload.email_verified !== true) {
    throw new Error('Google account email is not verified');
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    name: (payload.name || payload.given_name || payload.email.split('@')[0]).trim(),
  };
}
