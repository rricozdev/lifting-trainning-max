import { NextResponse } from 'next/server'
import { createSupabaseServerClient, isSupabaseConfigured } from '../../../src/lib/supabaseServer.js'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ authenticated: false, configured: false, user: null })
  }

  const supabase = await createSupabaseServerClient()
  if (!supabase) {
    return NextResponse.json({ authenticated: false, configured: false, user: null })
  }

  const { data, error } = await supabase.auth.getUser()
  if (error || !data?.user) {
    return NextResponse.json({ authenticated: false, configured: true, user: null })
  }

  return NextResponse.json({
    authenticated: true,
    configured: true,
    user: { id: data.user.id, email: data.user.email },
  })
}
