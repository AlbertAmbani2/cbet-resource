import { API_BASE_URL, API_ENDPOINTS } from '@shared/constants'
import type { MaterialAccessResponse, MpesaStkResponse } from '@shared/types'
import { api } from './api'

const PHONE_STORAGE_KEY = 'cbetLearnerPhone'

export function getLearnerPhone(): string {
  return localStorage.getItem(PHONE_STORAGE_KEY) ?? ''
}

export function rememberLearnerPhone(phone: string): void {
  localStorage.setItem(PHONE_STORAGE_KEY, phone)
}

function withPhone(path: string, phone: string): string {
  if (!phone) return path
  return `${path}?${new URLSearchParams({ phone }).toString()}`
}

export async function checkMaterialAccess(
  resourceId: string,
  phone: string = getLearnerPhone()
): Promise<MaterialAccessResponse> {
  if (!phone) {
    return { purchased: false, resourceId }
  }

  return api.get<MaterialAccessResponse>(API_ENDPOINTS.MATERIAL_ACCESS(resourceId), { phone })
}

export async function initiateMaterialPurchase(resourceId: string, phone: string): Promise<MpesaStkResponse> {
  const response = await api.post<MpesaStkResponse>(API_ENDPOINTS.MPESA_STK, { resourceId, phone })
  rememberLearnerPhone(phone)
  return response
}

export function materialDownloadUrl(resourceId: string, phone: string = getLearnerPhone()): string {
  return `${API_BASE_URL}${withPhone(API_ENDPOINTS.MATERIAL_DOWNLOAD(resourceId), phone)}`
}

export function startMaterialDownload(resourceId: string, phone: string = getLearnerPhone()): void {
  window.location.assign(materialDownloadUrl(resourceId, phone))
}
