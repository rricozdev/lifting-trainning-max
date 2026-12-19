import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import {
  ADMIN_COOKIE,
  createAdminToken,
  getAdminPin,
  isValidAdminToken,
} from '../../../src/lib/adminAuth.js'

export const dynamic = 'force-dynamic'

export async function GET() {
  const store = await cookies()
  const token = store.get(ADMIN_COOKIE)?.value
  return NextResponse.json({ unlocked: isValidAdminToken(token) })
}

export async function POST(request) {
  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 })
  }

  if (String(body?.pin ?? '') !== getAdminPin()) {
    return NextResponse.json({ error: 'PIN incorrecto' }, { status: 401 })
  }

  const response = NextResponse.json({ ok: true })
  response.cookies.set(ADMIN_COOKIE, createAdminToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  })
  return response
}
