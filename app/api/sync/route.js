import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { ADMIN_COOKIE, isValidAdminToken } from '../../../src/lib/adminAuth.js'
import { getSupabaseServer, isSupabaseConfigured } from '../../../src/lib/supabaseServer.js'

export const dynamic = 'force-dynamic'

async function executeOp(supabase, op) {
  if (!op || typeof op !== 'object') {
    return { error: { message: 'Operación inválida' } }
  }

  if (op.entity === 'participante') {
    if (!op.data?.id) return { error: { message: 'Participante inválido' } }
    if (op.action === 'upsert') {
      return supabase.from('participantes').upsert(
        {
          id: op.data.id,
          nombre: op.data.nombre,
          nivel: op.data.nivel,
          rama: op.data.rama,
          peso_corporal: op.data.peso_corporal,
        },
        { onConflict: 'id' },
      )
    }
    if (op.action === 'delete') {
      return supabase.from('participantes').delete().eq('id', op.data.id)
    }
  }

  if (op.entity === 'intento') {
    if (!op.data?.participante_id) return { error: { message: 'Intento inválido' } }
    if (op.action === 'upsert') {
      return supabase
        .from('intentos')
        .upsert(
          {
            participante_id: op.data.participante_id,
            levantamiento: op.data.levantamiento,
            numero_intento: op.data.numero_intento,
            peso: op.data.peso,
            valido: op.data.valido,
          },
          { onConflict: 'participante_id,levantamiento,numero_intento' },
        )
    }
    if (op.action === 'delete') {
      return supabase
        .from('intentos')
        .delete()
        .match({
          participante_id: op.data.participante_id,
          levantamiento: op.data.levantamiento,
          numero_intento: op.data.numero_intento,
        })
    }
  }

  return { error: { message: 'Operación no soportada' } }
}

export async function POST(request) {
  const store = await cookies()
  if (!isValidAdminToken(store.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: 'No autorizado. Ingresa el PIN.' }, { status: 401 })
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase no configurado' }, { status: 503 })
  }

  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 })
  }

  const supabase = getSupabaseServer()
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase no configurado' }, { status: 503 })
  }

  const result = await executeOp(supabase, body?.op)
  if (result?.error) {
    return NextResponse.json({ error: result.error.message || 'Error al guardar' }, { status: 400 })
  }
  return NextResponse.json({ ok: true })
}
