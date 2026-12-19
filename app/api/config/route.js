import { NextResponse } from 'next/server'
import { isSupabaseConfigured } from '../../../src/lib/supabaseServer.js'

export const dynamic = 'force-dynamic'

export async function GET() {
  const configured = isSupabaseConfigured()
  const url = process.env.SUPABASE_URL || null
  const anonKey = process.env.SUPABASE_ANON_KEY || null
  return NextResponse.json({
    configured,
    realtime: Boolean(configured && url && anonKey),
    url,
    anonKey,
  })
}
