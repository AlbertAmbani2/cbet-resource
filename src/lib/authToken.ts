import { AUTH_TOKEN_STORAGE_KEY } from '@shared/constants'

export function getAuthToken(): string | null {
  return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
}

export function setAuthToken(token: string): void {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token)
}

export function clearAuthToken(): void {
  localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
}

export function hasAuthToken(): boolean {
  return Boolean(getAuthToken())
}

export function getAuthorizationHeader(): string | null {
  const token = getAuthToken()
  return token ? `Bearer ${token}` : null
}
