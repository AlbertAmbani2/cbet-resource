import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

export const MATERIALS_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'materials'

const supabaseUrl = process.env.SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

function looksLikeServiceRoleKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true
  if (key.startsWith('sb_publishable_') || key.startsWith('sb_anon_')) return false

  const parts = key.split('.')
  if (parts.length !== 3) return true

  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { role?: string }
    if (typeof payload.role === 'string') {
      return payload.role === 'service_role'
    }
  } catch {
    return true
  }

  return true
}

function getStorageConfigError(): string | null {
  if (!supabaseUrl) {
    return 'SUPABASE_URL is not set'
  }
  if (!serviceRoleKey) {
    return 'SUPABASE_SERVICE_ROLE_KEY is not set'
  }
  if (!looksLikeServiceRoleKey(serviceRoleKey)) {
    return 'SUPABASE_SERVICE_ROLE_KEY must be the Supabase service_role secret key (Project Settings > API), not a publishable/anon key'
  }
  return null
}

const configError = getStorageConfigError()

if (configError) {
  console.error(`[Storage] ${configError}. File uploads/downloads will fail until configured.`)
}

let client: SupabaseClient | null = null

export function isStorageConfigured(): boolean {
  return getStorageConfigError() === null
}

export function getSupabaseStorage(): SupabaseClient {
  const error = getStorageConfigError()
  if (error || !supabaseUrl || !serviceRoleKey) {
    throw new Error(error ?? 'Supabase Storage is not configured')
  }

  if (!client) {
    client = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  }

  return client
}
