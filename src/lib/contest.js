export const STORAGE_KEY = 'tmg-live-contest-v1'

export const GROUPS = [
  { id: 'novatos-M', level: 'novatos', branch: 'M', label: 'Novatos Masculino', shortLabel: 'Novatos M' },
  { id: 'novatos-F', level: 'novatos', branch: 'F', label: 'Novatos Femenino', shortLabel: 'Novatos F' },
  { id: 'avanzados-M', level: 'avanzados', branch: 'M', label: 'Avanzados Masculino', shortLabel: 'Avanzados M' },
  { id: 'avanzados-F', level: 'avanzados', branch: 'F', label: 'Avanzados Femenino', shortLabel: 'Avanzados F' },
]

export const LEVELS = [
  { value: 'novatos', label: 'Novatos' },
  { value: 'avanzados', label: 'Avanzados' },
]

export const BRANCHES = [
  { value: 'M', label: 'Masculino' },
  { value: 'F', label: 'Femenino' },
]

export const LIFTS = [
  { id: 'squat', label: 'Sentadilla', short: 'Sentadilla', en: 'squat' },
  { id: 'deadlift', label: 'Peso muerto', short: 'Peso muerto', en: 'deadlift' },
  { id: 'bench', label: 'Press de pecho', short: 'Pecho', en: 'bench press' },
]

export const ATTEMPTS = [0, 1, 2]

export function makeEmptyAttempts() {
  return {
    squat: [emptyAttempt(), emptyAttempt(), emptyAttempt()],
    deadlift: [emptyAttempt(), emptyAttempt(), emptyAttempt()],
    bench: [emptyAttempt(), emptyAttempt(), emptyAttempt()],
  }
}

function emptyAttempt() {
  return { weight: null, result: null }
}

function normalizeAttempt(attempt) {
  if (!attempt || typeof attempt !== 'object') return emptyAttempt()
  const weight =
    attempt.weight === null || attempt.weight === undefined || attempt.weight === ''
      ? null
      : Number(attempt.weight)
  const result = attempt.result === 'valid' || attempt.result === 'null' ? attempt.result : null
  return {
    weight: Number.isFinite(weight) ? weight : null,
    result: weight !== null ? result : null,
  }
}

export function normalizeParticipant(participant) {
  const level = participant.level === 'avanzados' ? 'avanzados' : 'novatos'
  const branch = participant.branch === 'F' ? 'F' : 'M'
  const attempts = {}
  for (const lift of LIFTS) {
    const source = participant.attempts?.[lift.id]
    attempts[lift.id] = ATTEMPTS.map((index) => normalizeAttempt(source?.[index]))
  }
  return {
    id: String(participant.id || createId()),
    name: String(participant.name || '').trim(),
    level,
    branch,
    bodyweight: Number.isFinite(Number(participant.bodyweight)) ? Number(participant.bodyweight) : 0,
    attempts,
  }
}

export function normalizeContest(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.participants)) {
    return { participants: [], updatedAt: null }
  }
  return {
    participants: data.participants.map(normalizeParticipant).filter((p) => p.name),
    updatedAt: data.updatedAt || null,
  }
}

export function createId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `p-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function groupIdOf(participant) {
  return `${participant.level}-${participant.branch}`
}

export function bestLift(participant, liftId) {
  let best = 0
  for (const attempt of participant.attempts?.[liftId] || []) {
    if (
      attempt &&
      attempt.result === 'valid' &&
      attempt.weight !== null &&
      attempt.weight !== undefined &&
      Number(attempt.weight) > best
    ) {
      best = Number(attempt.weight)
    }
  }
  return best
}

export function totalOf(participant) {
  return LIFTS.reduce((sum, lift) => sum + bestLift(participant, lift.id), 0)
}

export function rankGroup(participants, groupId) {
  const rows = participants
    .filter((participant) => groupIdOf(participant) === groupId)
    .map((participant) => ({
      participant,
      best: Object.fromEntries(LIFTS.map((lift) => [lift.id, bestLift(participant, lift.id)])),
      total: totalOf(participant),
    }))
    .sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total
      if (a.participant.bodyweight !== b.participant.bodyweight) {
        return a.participant.bodyweight - b.participant.bodyweight
      }
      return a.participant.name.localeCompare(b.participant.name, 'es')
    })

  let previous = null
  let previousPosition = 0
  rows.forEach((row, index) => {
    const tied =
      previous &&
      row.total === previous.total &&
      row.participant.bodyweight === previous.participant.bodyweight
    row.position = tied ? previousPosition : index + 1
    previous = row
    previousPosition = row.position
  })
  return rows
}

export function formatKg(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  const num = Number(value)
  return `${Number.isInteger(num) ? num : num.toFixed(1)} kg`
}

export function buildContestFromRows(participantes = [], intentos = []) {
  const map = new Map()
  for (const row of participantes) {
    const participant = normalizeParticipant({
      id: row.id,
      name: row.nombre,
      level: row.nivel,
      branch: row.rama,
      bodyweight: Number(row.peso_corporal),
      attempts: {},
    })
    map.set(participant.id, participant)
  }

  let latestUpdate = null
  for (const row of intentos) {
    const participant = map.get(row.participante_id)
    if (!participant) continue
    const liftId = row.levantamiento
    const index = Number(row.numero_intento) - 1
    if (!LIFTS.some((lift) => lift.id === liftId) || index < 0 || index >= ATTEMPTS.length) continue
    participant.attempts[liftId][index] = {
      weight: Number(row.peso),
      result: row.valido ? 'valid' : 'null',
    }
    if (row.updated_at && (!latestUpdate || row.updated_at > latestUpdate)) {
      latestUpdate = row.updated_at
    }
  }

  return normalizeContest({
    participants: Array.from(map.values()),
    updatedAt: latestUpdate || new Date().toISOString(),
  })
}
