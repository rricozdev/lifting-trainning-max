'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ATTEMPTS,
  STORAGE_KEY,
  LIFTS,
  createId,
  normalizeContest,
  normalizeParticipant,
} from '../lib/contest.js'
import { supabase, supabaseConfigured } from '../lib/supabaseClient.js'

const PENDING_KEY = 'tmg-contest-pending-v1'

function readLocalContest() {
  if (typeof window === 'undefined') return { participants: [], updatedAt: null }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { participants: [], updatedAt: null }
    return normalizeContest(JSON.parse(raw))
  } catch {
    return { participants: [], updatedAt: null }
  }
}

function readPending() {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(PENDING_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeLocalContest(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage can be unavailable in private contexts.
  }
}

function writePending(ops) {
  try {
    if (ops.length === 0) window.localStorage.removeItem(PENDING_KEY)
    else window.localStorage.setItem(PENDING_KEY, JSON.stringify(ops))
  } catch {
    // Ignore storage failures.
  }
}

function toDbParticipant(participant) {
  return {
    id: participant.id,
    nombre: participant.name,
    nivel: participant.level,
    rama: participant.branch,
    peso_corporal: participant.bodyweight,
  }
}

function toDbAttempt(participantId, liftId, attemptIndex, attempt) {
  return {
    participante_id: participantId,
    levantamiento: liftId,
    numero_intento: attemptIndex + 1,
    peso: Number(attempt.weight),
    valido: attempt.result === 'valid',
  }
}

function buildContestFromServer(participantes = [], intentos = []) {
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

async function executeOp(op) {
  if (!supabase) return { error: new Error('Supabase not configured') }
  if (op.entity === 'participante') {
    if (op.action === 'upsert') {
      return supabase.from('participantes').upsert(op.data, { onConflict: 'id' })
    }
    if (op.action === 'delete') {
      return supabase.from('participantes').delete().eq('id', op.data.id)
    }
  }
  if (op.entity === 'intento') {
    if (op.action === 'upsert') {
      return supabase
        .from('intentos')
        .upsert(op.data, { onConflict: 'participante_id,levantamiento,numero_intento' })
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
  return { error: new Error('Unknown operation') }
}

function makeOpId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function useContest() {
  const [state, setState] = useState({ participants: [], updatedAt: null })
  const [pendingCount, setPendingCount] = useState(0)
  const [online, setOnline] = useState(true)
  const [hydrated, setHydrated] = useState(false)

  const stateRef = useRef(state)
  const pendingRef = useRef([])
  const syncingRef = useRef(false)
  const refreshTimerRef = useRef(null)

  const setStateAndPersist = useCallback((next) => {
    stateRef.current = next
    setState(next)
    writeLocalContest(next)
  }, [])

  const setPendingOps = useCallback((ops) => {
    pendingRef.current = ops
    writePending(ops)
    setPendingCount(ops.length)
  }, [])

  const refreshFromServer = useCallback(async () => {
    if (!supabase) return
    try {
      const [participantsResult, attemptsResult] = await Promise.all([
        supabase.from('participantes').select('id,nombre,nivel,rama,peso_corporal'),
        supabase
          .from('intentos')
          .select('participante_id,levantamiento,numero_intento,peso,valido,updated_at'),
      ])
      if (participantsResult.error || attemptsResult.error) return
      if (pendingRef.current.length > 0) return
      const parsed = buildContestFromServer(participantsResult.data, attemptsResult.data)
      setStateAndPersist(parsed)
    } catch {
      // Offline or network error: local copy remains active.
    }
  }, [setStateAndPersist])

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
    refreshTimerRef.current = setTimeout(() => {
      refreshFromServer()
    }, 180)
  }, [refreshFromServer])

  const syncPending = useCallback(async () => {
    if (!supabase || syncingRef.current) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) return

    syncingRef.current = true
    try {
      while (pendingRef.current.length > 0) {
        const op = pendingRef.current[0]
        const result = await executeOp(op)
        if (result?.error) break
        setPendingOps(pendingRef.current.slice(1))
      }
      if (pendingRef.current.length === 0) {
        await refreshFromServer()
      }
    } catch {
      // Network failure: keep pending queue for the next retry.
    } finally {
      syncingRef.current = false
    }
  }, [refreshFromServer, setPendingOps])

  const updateAndQueue = useCallback(
    (updater, ops = []) => {
      const nextBase = updater(stateRef.current)
      const stamped = { ...nextBase, updatedAt: new Date().toISOString() }
      setStateAndPersist(stamped)

      if (ops.length > 0 && supabase) {
        const wrapped = ops.map((op) => ({ opId: makeOpId(), ...op }))
        setPendingOps([...pendingRef.current, ...wrapped])
        syncPending()
      }
    },
    [setPendingOps, setStateAndPersist, syncPending],
  )

  // Load local snapshot, pending queue, server data and realtime subscription.
  useEffect(() => {
    const local = readLocalContest()
    stateRef.current = local
    setState(local)
    const pending = readPending()
    pendingRef.current = pending
    setPendingCount(pending.length)
    setOnline(typeof navigator === 'undefined' ? true : navigator.onLine)
    setHydrated(true)

    if (supabase) {
      if (pending.length === 0) refreshFromServer()
      else syncPending()
    }

    const onOnline = () => {
      setOnline(true)
      syncPending()
    }
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    const retry = setInterval(() => {
      if (pendingRef.current.length > 0 && navigator.onLine) syncPending()
    }, 8000)

    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      clearInterval(retry)
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
    }
  }, [refreshFromServer, syncPending])

  // Supabase Realtime: public view updates automatically.
  useEffect(() => {
    if (!supabase) return undefined
    const channel = supabase
      .channel('trainningmax-cast-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'participantes' },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'intentos' },
        scheduleRefresh,
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [scheduleRefresh])

  const addParticipant = useCallback(
    (payload) => {
      const participant = normalizeParticipant({ ...payload, id: createId() })
      updateAndQueue(
        (current) => ({
          ...current,
          participants: [...current.participants, participant],
        }),
        [{ entity: 'participante', action: 'upsert', data: toDbParticipant(participant) }],
      )
      return participant
    },
    [updateAndQueue],
  )

  const updateParticipant = useCallback(
    (id, payload) => {
      const updated = normalizeParticipant({
        ...(stateRef.current.participants.find((p) => p.id === id) || {}),
        ...payload,
        id,
      })
      updateAndQueue(
        (current) => ({
          ...current,
          participants: current.participants.map((participant) =>
            participant.id === id ? updated : participant,
          ),
        }),
        [{ entity: 'participante', action: 'upsert', data: toDbParticipant(updated) }],
      )
    },
    [updateAndQueue],
  )

  const removeParticipant = useCallback(
    (id) => {
      updateAndQueue(
        (current) => ({
          ...current,
          participants: current.participants.filter((participant) => participant.id !== id),
        }),
        [{ entity: 'participante', action: 'delete', data: { id } }],
      )
    },
    [updateAndQueue],
  )

  const setAttempt = useCallback(
    (participantId, liftId, attemptIndex, attempt) => {
      const weight = attempt.weight === null || attempt.weight === undefined ? null : Number(attempt.weight)
      const normalizedAttempt = {
        weight,
        result: weight === null ? null : attempt.result,
      }
      const op =
        weight === null
          ? {
              entity: 'intento',
              action: 'delete',
              data: {
                participante_id: participantId,
                levantamiento: liftId,
                numero_intento: attemptIndex + 1,
              },
            }
          : {
              entity: 'intento',
              action: 'upsert',
              data: toDbAttempt(participantId, liftId, attemptIndex, normalizedAttempt),
            }

      updateAndQueue(
        (current) => ({
          ...current,
          participants: current.participants.map((participant) => {
            if (participant.id !== participantId) return participant
            const attemptsForLift = ATTEMPTS.map((index) =>
              index === attemptIndex ? normalizedAttempt : participant.attempts[liftId][index],
            )
            return {
              ...participant,
              attempts: { ...participant.attempts, [liftId]: attemptsForLift },
            }
          }),
        }),
        [op],
      )
    },
    [updateAndQueue],
  )

  const clearAttempt = useCallback(
    (participantId, liftId, attemptIndex) => {
      setAttempt(participantId, liftId, attemptIndex, { weight: null, result: null })
    },
    [setAttempt],
  )

  const syncStatus = !supabaseConfigured
    ? pendingCount > 0
      ? 'pending'
      : 'local'
    : pendingCount > 0 || !online
      ? 'pending'
      : 'synced'

  return {
    participants: state.participants,
    updatedAt: state.updatedAt,
    hydrated,
    pendingCount,
    online,
    supabaseConfigured,
    syncStatus,
    addParticipant,
    updateParticipant,
    removeParticipant,
    setAttempt,
    clearAttempt,
  }
}
