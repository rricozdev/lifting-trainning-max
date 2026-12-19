'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import GroupTable from '../components/GroupTable.jsx'
import QuickCapture from '../components/QuickCapture.jsx'
import { useContest } from '../hooks/useContest.js'
import { exportContestToExcel } from '../lib/exportExcel.js'
import { BRANCHES, GROUPS, LEVELS, groupIdOf } from '../lib/contest.js'

function formatTime(iso) {
  if (!iso) return 'Sin guardar aún'
  const date = new Date(iso)
  return `Guardado ${date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
}

export default function LiveControl() {
  const {
    participants,
    updatedAt,
    pendingCount,
    online,
    supabaseConfigured,
    syncStatus,
    addParticipant,
    updateParticipant,
    removeParticipant,
    setAttempt,
    clearAttempt,
  } = useContest()

  const [form, setForm] = useState({
    name: '',
    level: 'novatos',
    branch: 'M',
    bodyweight: '',
  })
  const [editingId, setEditingId] = useState(null)
  const [formError, setFormError] = useState('')
  const [groupFilter, setGroupFilter] = useState('all')
  const [focusRequest, setFocusRequest] = useState(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  const activeGroups = useMemo(
    () => (groupFilter === 'all' ? GROUPS : GROUPS.filter((group) => group.id === groupFilter)),
    [groupFilter],
  )

  const onChange = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
    setFormError('')
  }

  const submitParticipant = (event) => {
    event.preventDefault()
    const name = form.name.trim()
    const bodyweight = Number(String(form.bodyweight).replace(',', '.'))
    if (!name) {
      setFormError('Ingresa el nombre del participante.')
      return
    }
    if (!Number.isFinite(bodyweight) || bodyweight <= 0) {
      setFormError('Ingresa un peso corporal válido en kg.')
      return
    }
    if (editingId) {
      updateParticipant(editingId, { ...form, name, bodyweight })
      setEditingId(null)
    } else {
      addParticipant({ ...form, name, bodyweight })
    }
    setForm({ name: '', level: form.level, branch: form.branch, bodyweight: '' })
    setFormError('')
  }

  const startEdit = (participant) => {
    setEditingId(participant.id)
    setForm({
      name: participant.name,
      level: participant.level,
      branch: participant.branch,
      bodyweight: String(participant.bodyweight),
    })
    setFormError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setForm({ name: '', level: 'novatos', branch: 'M', bodyweight: '' })
    setFormError('')
  }

  const deleteParticipant = (participant) => {
    const ok = window.confirm(
      `¿Eliminar a ${participant.name} y todos sus intentos registrados? Esta acción no se puede deshacer.`,
    )
    if (!ok) return
    removeParticipant(participant.id)
    if (editingId === participant.id) cancelEdit()
  }

  const selectAttempt = (participantId, liftId, attemptIndex) => {
    setFocusRequest({ participantId, liftId, attemptIndex, key: Date.now() })
    document.getElementById('capture-panel-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleExport = async () => {
    setExporting(true)
    setExportError('')
    try {
      await exportContestToExcel(participants)
    } catch (error) {
      setExportError(`No se pudo exportar: ${error?.message || 'error desconocido'}`)
    } finally {
      setExporting(false)
    }
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      window.location.reload()
    }
  }

  const syncLabel =
    syncStatus === 'pending'
      ? `Pendiente${pendingCount > 0 ? ` (${pendingCount})` : ''}`
      : syncStatus === 'local'
        ? 'Sincronizado (local)'
        : 'Sincronizado'

  return (
    <main className="app live-app">
      <header className="live-header">
        <div>
          <p className="eyebrow">Control en vivo · Concurso de levantamiento de pesas</p>
          <h1>Panel de mesa</h1>
          <p className="live-subtitle">
            Registro de participantes, captura de intentos y ranking por grupo en tiempo real.
          </p>
        </div>
        <div className="live-header-actions">
          <div className="header-badges">
            <span
              className={`sync-badge ${syncStatus === 'pending' ? 'pending' : 'synced'}`}
              title={
                supabaseConfigured
                  ? online
                    ? 'Conectado a Supabase'
                    : 'Sin internet: los cambios quedan en cola local'
                  : 'Configura SUPABASE_URL y SUPABASE_ANON_KEY en el servidor para sincronizar'
              }
            >
              {syncLabel}
            </span>
            <span className="save-status">{formatTime(updatedAt)}</span>
          </div>
          <div className="header-buttons">
            <button
              type="button"
              className="export-button"
              onClick={handleExport}
              disabled={exporting}
            >
              {exporting ? 'Exportando...' : 'Exportar a Excel'}
            </button>
            <Link className="public-link" href="/publico" target="_blank">
              Abrir vista pública ↗
            </Link>
            <button type="button" className="logout-button" onClick={handleLogout}>
              Cerrar sesión
            </button>
          </div>
          {exportError && (
            <div className="form-message error" role="alert">
              {exportError}
            </div>
          )}
        </div>
      </header>

      <div className="live-grid">
        <section className="registration-panel" aria-labelledby="registration-title">
          <div className="panel-heading">
            <h2 id="registration-title">{editingId ? 'Editar participante' : 'Registrar participante'}</h2>
            <span className="panel-hint">Nivel, rama y peso corporal definen el grupo y desempate.</span>
          </div>
          <form className="registration-form" onSubmit={submitParticipant}>
            <label>
              <span>Nombre</span>
              <input
                type="text"
                value={form.name}
                onChange={onChange('name')}
                placeholder="Nombre completo"
                autoComplete="off"
              />
            </label>
            <label>
              <span>Nivel</span>
              <select value={form.level} onChange={onChange('level')}>
                {LEVELS.map((level) => (
                  <option key={level.value} value={level.value}>
                    {level.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Rama</span>
              <select value={form.branch} onChange={onChange('branch')}>
                {BRANCHES.map((branch) => (
                  <option key={branch.value} value={branch.value}>
                    {branch.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Peso corporal (kg)</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.1"
                value={form.bodyweight}
                onChange={onChange('bodyweight')}
                placeholder="Ej. 72.5"
              />
            </label>
            <div className="registration-actions">
              <button type="submit" className="primary-button">
                {editingId ? 'Guardar cambios' : 'Registrar participante'}
              </button>
              {editingId && (
                <button type="button" className="ghost-button" onClick={cancelEdit}>
                  Cancelar edición
                </button>
              )}
            </div>
            {formError && (
              <div className="form-message error" role="alert">
                {formError}
              </div>
            )}
          </form>

          {participants.length > 0 && (
            <div className="participant-manager">
              <h3>Participantes ({participants.length})</h3>
              <ul>
                {participants.map((participant) => {
                  const group = GROUPS.find((item) => item.id === groupIdOf(participant))
                  return (
                    <li key={participant.id}>
                      <div>
                        <strong>{participant.name}</strong>
                        <span>
                          {group?.shortLabel} · {participant.bodyweight} kg
                        </span>
                      </div>
                      <div className="row-actions">
                        <button type="button" className="mini-button" onClick={() => startEdit(participant)}>
                          Editar
                        </button>
                        <button
                          type="button"
                          className="mini-button danger"
                          onClick={() => deleteParticipant(participant)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </section>

        <div id="capture-panel-anchor">
          <QuickCapture
            participants={participants}
            setAttempt={setAttempt}
            clearAttempt={clearAttempt}
            focusRequest={focusRequest}
            onFocusHandled={() => setFocusRequest(null)}
          />
        </div>
      </div>

      <section className="ranking-panel" aria-labelledby="ranking-title">
        <div className="ranking-head">
          <div>
            <p className="eyebrow">Tabla por grupo</p>
            <h2 id="ranking-title">Ranking en vivo</h2>
          </div>
          <div className="filter-pills" role="group" aria-label="Filtrar grupo">
            <button
              type="button"
              className={groupFilter === 'all' ? 'active' : ''}
              onClick={() => setGroupFilter('all')}
            >
              Todos
            </button>
            {GROUPS.map((group) => (
              <button
                key={group.id}
                type="button"
                className={groupFilter === group.id ? 'active' : ''}
                onClick={() => setGroupFilter(group.id)}
              >
                {group.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="legend" aria-label="Leyenda">
          <span>
            <i className="legend-dot valid" /> Válido: cuenta para Mejor y Total
          </span>
          <span>
            <i className="legend-dot null" /> Nulo: visible, no suma
          </span>
          <span>
            <i className="legend-dot pending" /> Sin registro
          </span>
          <span>Desempate: menor peso corporal</span>
        </div>

        {activeGroups.map((group) => (
          <GroupTable
            key={group.id}
            group={group}
            participants={participants}
            editable
            onSelectAttempt={selectAttempt}
          />
        ))}
      </section>

      <footer className="live-footer">
        <Link href="/publico">Ir a vista de solo lectura para público</Link>
      </footer>
    </main>
  )
}
