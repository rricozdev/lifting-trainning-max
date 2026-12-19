import { createHmac, timingSafeEqual } from 'node:crypto'

export const ADMIN_COOKIE = 'tmg_admin'

export function getAdminPin() {
  return process.env.ADMIN_PIN || '1234'
}

export function createAdminToken() {
  return createHmac('sha256', getAdminPin()).update('trainningmax-cast-admin-session').digest('hex')
}

export function isValidAdminToken(token) {
  if (!token) return false
  const expected = createAdminToken()
  const a = Buffer.from(token)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  try {
    return timingSafeEqual(a, b)
  } catch {
    return false
  }
}
