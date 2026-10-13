import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * La Project URL es solo el origen (https://xxxxx.supabase.co). En el panel de
 * Supabase es facil copiar por error el endpoint REST, y entonces el cliente
 * arma rutas como /rest/v1/auth/v1/signup y todo devuelve 404. Aqui se limpia.
 */
function normalizeUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/(rest|auth|storage|realtime)\/v1$/, '')
}

const url = normalizeUrl(import.meta.env.VITE_SUPABASE_URL || '')
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()

/** Hay backend en la nube configurado? Si no, la app corre en modo local. */
export const isCloud = Boolean(url && anonKey)

export const supabase: SupabaseClient | null = isCloud
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null
