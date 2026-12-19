'use client'

import { useEffect, useMemo, useState } from 'react'
import { ATTEMPTS, GROUPS, LIFTS, formatKg, groupIdOf } from '../lib/contest.js'

export default function QuickCapture({
  participants,
  setAttempt,
  clearAttempt,
  focusRequest,
  onFocusHandled,
}) {
  const [selectedId, setSelectedId] = useState('')
  const [liftId, setLiftId] = useState('squat')
  const [attemptIndex, setAttemptIndex] = useState(0)
  const [weight, setWeight] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [savedMessage, setSavedMessage] = useState('')

  const grouped = useMemo(
    () =>
      GROUPS.map((group) => ({
        group,
        items: participants.filter((participant) => groupIdOf(participant) === group.id),
      })).filter((entry) => entry.items.length > 0),
    [participants],
  )

  useEffect(() => {
    if (participants.length === 0) {
      if (selectedId) setSelectedId('')
      return
    }
    if (!participants.some((participant) => participant.id === selectedId)) {
      setSelectedId(participants[0].id)
    }
  }, [participants, selectedId])

  useEffect(() => {
    if (!focusRequest) return
    setSelectedId(focusRequest.participantId)
    setLiftId(focusRequest.liftId)
    setAttemptIndex(focusRequest.attemptIndex)
    setError('')
    setSavedMessage('')
    onFocusHandled?.()
  }, [focusRequest, onFocusHandled])

  const selected = participants.find((participant) => participant.id === selectedId)
  const currentAttempt = selected?.attempts?.[liftId]?.[attemptIndex]
  const existingWeight = currentAttempt?.weight ?? null
  const existingResult = currentAttempt?.result ?? null

  useEffect(() => {
    setWeight(existingWeight === null ? '' : String(existingWeight))
    setResult(existingResult)
    setError('')
  }, [selectedId, liftId, attemptIndex, existingWeight, existingResult])

  const selectAttempt = (index) => {
    setAttemptIndex(index)
    setSavedMessage('')
    setError('')
  }

  const save = (event) => {
    event.preventDefault()
    if (!selected) {
      setError('Selecciona un participante.')
      return
    }
    const parsed = Number(String(weight).replace(',', '.'))
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Ingresa un peso mayor a 0 kg.')
      return
    }
    if (result !== 'valid' && result !== 'null') {
      setError('Marca el intento como Válido o Nulo.')
      return
    }
    setAttempt(selected.id, liftId, attemptIndex, { weight: parsed, result })
    setError('')
    setSavedMessage(
      `${selected.name}: ${LIFTS.find((l) => l.id === liftId).label} I${attemptIndex + 1} guardado como ${result === 'valid' ? 'Válido' : 'Nulo'}.`,
    )
  }

  const clear = () => {
    if (!selected) return
    clearAttempt(selected.id, liftId, attemptIndex)
    setWeight('')
    setResult(null)
    setError('')
    setSavedMessage('Intento borrado.')
  }

  return (
    <section className="capture-panel" aria-labelledby="capture-title">
      <div className="capture-head">
        <h2 id="capture-title">Captura rápida de intentos</h2>
        <p>Elige participante, movimiento e intento. Toca una celda de la tabla para corregirla.</p>
      </div>

      {participants.length === 0 ? (
        <p className="capture-empty">Registra un participante para comenzar a capturar intentos.</p>
      ) : (
        <form className="capture-form" onSubmit={save}>
          <label className="capture-field capture-participant">
            <span>Participante</span>
            <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
              {grouped.map(({ group, items }) => (
                <optgroup key={group.id} label={group.label}>
                  {items.map((participant) => (
                    <option key={participant.id} value={participant.id}>
                      {participant.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <div className="capture-field">
            <span>Movimiento</span>
            <div className="segmented" role="group" aria-label="Movimiento">
              {LIFTS.map((lift) => (
                <button
                  key={lift.id}
                  type="button"
                  className={liftId === lift.id ? 'active' : ''}
                  onClick={() => {
                    setLiftId(lift.id)
                    setSavedMessage('')
                  }}
                >
                  {lift.short} <span className="lift-en">({lift.en})</span>
                </button>
              ))}
            </div>
          </div>

          <div className="capture-field">
            <span>Intento</span>
            <div className="segmented attempt-picker" role="group" aria-label="Intento">
              {ATTEMPTS.map((index) => {
                const attempt = selected?.attempts?.[liftId]?.[index]
                const status =
                  attempt?.weight !== null && attempt?.weight !== undefined
                    ? attempt.result === 'valid'
                      ? 'valid'
                      : attempt.result === 'null'
                        ? 'null'
                        : ''
                    : ''
                return (
                  <button
                    key={index}
                    type="button"
                    className={`${attemptIndex === index ? 'active' : ''} ${status}`}
                    onClick={() => selectAttempt(index)}
                  >
                    I{index + 1}
                    {attempt?.weight !== null && attempt?.weight !== undefined && (
                      <small>{formatKg(attempt.weight)}</small>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <label className="capture-field capture-weight">
            <span>Peso intentado (kg)</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              placeholder="Ej. 120"
              value={weight}
              onChange={(event) => {
                setWeight(event.target.value)
                setSavedMessage('')
              }}
            />
          </label>

          <div className="capture-field">
            <span>Resultado</span>
            <div className="result-picker" role="group" aria-label="Resultado">
              <button
                type="button"
                className={`result-button valid ${result === 'valid' ? 'selected' : ''}`}
                onClick={() => {
                  setResult('valid')
                  setError('')
                  setSavedMessage('')
                }}
              >
                ✓ Válido
              </button>
              <button
                type="button"
                className={`result-button null ${result === 'null' ? 'selected' : ''}`}
                onClick={() => {
                  setResult('null')
                  setError('')
                  setSavedMessage('')
                }}
              >
                ✕ Nulo
              </button>
            </div>
          </div>

          <div className="capture-actions">
            <button type="submit" className="primary-button save-attempt">
              Guardar intento
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={clear}
              disabled={!currentAttempt || currentAttempt.weight === null}
            >
              Borrar intento
            </button>
          </div>

          {error && (
            <div className="form-message error" role="alert">
              {error}
            </div>
          )}
          {savedMessage && !error && (
            <div className="form-message success" role="status">
              {savedMessage}
            </div>
          )}
        </form>
      )}
    </section>
  )
}
