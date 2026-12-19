'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ATTEMPTS,
  STORAGE_KEY,
  createId,
  normalizeContest,
  normalizeParticipant,
} from '../lib/contest.js'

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

function makeOpId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function useContest() {
  const [state, setState] = useState({ participants: [], updatedAt: null })
  const [pendingCount, setPendingCount] = useState(0)
  const [online, setOnline] = useState(true)
  const [serverConfigured, setServerConfigured] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  const stateRef = useRef(state)
  const pendingRef = useRef([])
  const syncingRef = useRef(false)
  const refreshTimerRef = useRef(null)
  const serverConfiguredRef = useRef(false)
  const broadcastRef = useRef(null)
  const realtimeClientRef = useRef(null)
  const realtimeChannelRef = useRef(null)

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
    try {
      const response = await fetch('/api/contest', { cache: 'no-store' })
      if (!response.ok) return
      const data = await response.json()
      if (!data || data.configured === false) {
        serverConfiguredRef.current = false
        setServerConfigured(false)
        return
      }
      serverConfiguredRef.current = true
      setServerConfigured(true)
      if (pendingRef.current.length > 0) return
      const parsed = normalizeContest({
        participants: data.participants || [],
        updatedAt: data.updatedAt || null,
      })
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
    if (syncingRef.current) return
    if (!serverConfiguredRef.current) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) return

    syncingRef.current = true
    try {
      while (pendingRef.current.length > 0) {
        const op = pendingRef.current[0]
        const response = await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op }),
        })
        if (!response.ok) break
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
      try {
        broadcastRef.current?.postMessage(stamped)
      } catch {
        // Broadcast channel is only a local convenience.
      }

      if (ops.length > 0) {
        const wrapped = ops.map((op) => ({ opId: makeOpId(), ...op }))
        setPendingOps([...pendingRef.current, ...wrapped])
        if (serverConfiguredRef.current && navigator.onLine) syncPending()
      }
    },
    [setPendingOps, setStateAndPersist, syncPending],
  )

  useEffect(() => {
    const local = readLocalContest()
    stateRef.current = local
    setState(local)
    const pending = readPending()
    pendingRef.current = pending
    setPendingCount(pending.length)
    setOnline(typeof navigator === 'undefined' ? true : navigator.onLine)
    setHydrated(true)

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('tmg-live-contest')
      channel.onmessage = (event) => {
        if (!event.data || !Array.isArray(event.data.participants)) return
        setStateAndPersist(normalizeContest(event.data))
      }
      broadcastRef.current = channel
    }

    const onOnline = () => {
      setOnline(true)
      if (serverConfiguredRef.current) syncPending()
    }
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    const init = async () => {
      try {
        const response = await fetch('/api/config', { cache: 'no-store' })
        if (!response.ok) return
        const config = await response.json()
        const configured = Boolean(config.configured)
        serverConfiguredRef.current = configured
        setServerConfigured(configured)
        if (!configured) return

        if (config.realtime && config.url && config.anonKey) {
          try {
            const { createClient } = await import('@supabase/supabase-js')
            const client = createClient(config.url, config.anonKey, {
              auth: { persistSession: false, autoRefreshToken: false },
            })
            realtimeClientRef.current = client
            const channel = client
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
            realtimeChannelRef.current = channel
          } catch {
            // Realtime is optional; polling/refresh still works.
          }
        }

        if (pendingRef.current.length > 0) await syncPending()
        else await refreshFromServer()
      } catch {
        serverConfiguredRef.current = false
        setServerConfigured(false)
      }
    }

    init()

    const retry = setInterval(() => {
      if (
        serverConfiguredRef.current &&
        pendingRef.current.length > 0 &&
        navigator.onLine
      ) {
        syncPending()
      }
    }, 8000)

    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      clearInterval(retry)
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
      try {
        broadcastRef.current?.close()
      } catch {
        // Ignore close errors.
      }
      broadcastRef.current = null
      try {
        if (realtimeClientRef.current && realtimeChannelRef.current) {
          realtimeClientRef.current.removeChannel(realtimeChannelRef.current)
        }
      } catch {
        // Ignore realtime cleanup errors.
      }
      realtimeClientRef.current = null
      realtimeChannelRef.current = null
    }
  }, [refreshFromServer, scheduleRefresh, setStateAndPersist, syncPending])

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

  const syncStatus = !serverConfigured
    ? 'local'
    : pendingCount > 0 || !online
      ? 'pending'
      : 'synced'

  return {
    participants: state.participants,
    updatedAt: state.updatedAt,
    hydrated,
    pendingCount,
    online,
    supabaseConfigured: serverConfigured,
    syncStatus,
    addParticipant,
    updateParticipant,
    removeParticipant,
    setAttempt,
    clearAttempt,
  }
}
