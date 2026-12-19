import { NextResponse } from 'next/server'
import { createSupabaseServerClient, isSupabaseConfigured } from '../../../../src/lib/supabaseServer.js'

export const dynamic = 'force-dynamic'

export async function POST() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient()
    await supabase?.auth.signOut()
  }
  return NextResponse.json({ ok: true })
}
