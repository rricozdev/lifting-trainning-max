import { NextResponse } from 'next/server'
import { buildContestFromRows } from '../../../src/lib/contest.js'
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from '../../../src/lib/supabaseServer.js'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, participants: [], updatedAt: null })
  }

  const supabase = await createSupabaseServerClient()
  if (!supabase) {
    return NextResponse.json({ configured: false, participants: [], updatedAt: null })
  }

  try {
    const [participantsResult, attemptsResult] = await Promise.all([
      supabase.from('participantes').select('id,nombre,nivel,rama,peso_corporal'),
      supabase
        .from('intentos')
        .select('participante_id,levantamiento,numero_intento,peso,valido,updated_at'),
    ])

    if (participantsResult.error || attemptsResult.error) {
      return NextResponse.json(
        {
          configured: true,
          error:
            participantsResult.error?.message || attemptsResult.error?.message || 'Error de Supabase',
          participants: [],
          updatedAt: null,
        },
        { status: 503 },
      )
    }

    const contest = buildContestFromRows(participantsResult.data, attemptsResult.data)
    return NextResponse.json({ configured: true, ...contest })
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Error de conexión' }, { status: 503 })
  }
}
