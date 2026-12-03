import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

export const MATERIALS_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'materials'

const supabaseUrl = process.env.SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

function getStorageConfigError(): string | null {
  if (!supabaseUrl) {
    return 'SUPABASE_URL is not set'
  }
  if (!serviceRoleKey) {
    return 'SUPABASE_SERVICE_ROLE_KEY is not set'
  }
  return null
}

const configError = getStorageConfigError()

if (configError && process.env.NODE_ENV === 'production') {
  throw new Error(`${configError}. Supabase Storage is required in production.`)
}

if (configError) {
  console.warn(`[Storage] ${configError}. File uploads/downloads will fail until configured.`)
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
