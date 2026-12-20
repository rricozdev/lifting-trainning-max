'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import DashboardSidebar from '../components/DashboardSidebar.jsx'
import GroupTable from '../components/GroupTable.jsx'
import QuickCapture from '../components/QuickCapture.jsx'
import { useContest } from '../hooks/useContest.js'
import { exportContestToExcel } from '../lib/exportExcel.js'
import {
  ATTEMPTS,
  BRANCHES,
  GROUPS,
  LEVELS,
  LIFTS,
  formatKg,
  groupIdOf,
  rankGroup,
} from '../lib/contest.js'

const VIEW_META = {
  resumen: {
    eyebrow: 'Panel general',
    title: 'Resumen del concurso',
    subtitle: 'Estado actual del concurso, intentos registrados y líderes por categoría.',
  },
  registro: {
    eyebrow: 'Participantes',
    title: 'Registro de participantes',
    subtitle: 'Inscribe, edita o elimina participantes. El grupo y desempate se calculan automáticamente.',
  },
  captura: {
    eyebrow: 'Mesa de control',
    title: 'Captura rápida de intentos',
    subtitle: 'Registra o corrige intentos desde celular, tablet o computadora.',
  },
  ranking: {
    eyebrow: 'Resultados en vivo',
    title: 'Ranking por grupo',
    subtitle: 'Mejor intento válido, total y posición con desempate por menor peso corporal.',
  },
}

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

  const [activeView, setActiveView] = useState('resumen')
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

  const stats = useMemo(() => {
    let valid = 0
    let nulls = 0
    for (const participant of participants) {
      for (const lift of LIFTS) {
        for (const attempt of participant.attempts[lift.id] || []) {
          if (attempt?.weight === null || attempt?.weight === undefined) continue
          if (attempt.result === 'valid') valid += 1
          else if (attempt.result === 'null') nulls += 1
        }
      }
    }
    const groupsActive = GROUPS.filter((group) =>
      participants.some((participant) => groupIdOf(participant) === group.id),
    ).length
    return { valid, nulls, totalAttempts: valid + nulls, groupsActive }
  }, [participants])

  const groupSummaries = useMemo(
    () =>
      GROUPS.map((group) => {
        const rows = rankGroup(participants, group.id)
        return { group, count: rows.length, leader: rows[0] || null }
      }),
    [participants],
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
    setActiveView('registro')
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
    setActiveView('captura')
    setFocusRequest({ participantId, liftId, attemptIndex, key: Date.now() })
    setTimeout(() => {
      document.getElementById('capture-panel-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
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

  const meta = VIEW_META[activeView] || VIEW_META.resumen

  const registrationPanel = (
    <section className="registration-panel dashboard-panel" aria-labelledby="registration-title">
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
  )

  const capturePanel = (
    <div id="capture-panel-anchor" className="capture-layout">
      <QuickCapture
        participants={participants}
        setAttempt={setAttempt}
        clearAttempt={clearAttempt}
        focusRequest={focusRequest}
        onFocusHandled={() => setFocusRequest(null)}
      />
      <aside className="capture-help dashboard-panel">
        <h3>Guía de captura</h3>
        <ul>
          <li>
            <span className="legend-dot valid" /> Válido: el peso entra en Mejor y Total.
          </li>
          <li>
            <span className="legend-dot null" /> Nulo: se conserva visible en rojo, pero no suma.
          </li>
          <li>Puedes corregir cualquier intento tocando la celda en la tabla de ranking.</li>
          <li>Sin conexión los cambios quedan pendientes y se sincronizan al volver internet.</li>
        </ul>
      </aside>
    </div>
  )

  const rankingPanel = (
    <section className="ranking-panel dashboard-panel" aria-labelledby="ranking-title">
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
  )

  return (
    <main className="dashboard-shell">
      <DashboardSidebar
        activeView={activeView}
        onNavigate={setActiveView}
        groupFilter={groupFilter}
        onGroupFilter={setGroupFilter}
        participants={participants}
        syncLabel={syncLabel}
        syncStatus={syncStatus}
        updatedText={formatTime(updatedAt)}
      />

      <div className="dashboard-content">
        <header className="dashboard-topbar">
          <div>
            <p className="eyebrow">{meta.eyebrow}</p>
            <h1>{meta.title}</h1>
            <p className="live-subtitle">{meta.subtitle}</p>
          </div>
          <div className="live-header-actions">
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
                Vista pública ↗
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

        {activeView === 'resumen' && (
          <div className="dashboard-view">
            <section className="kpi-grid" aria-label="Resumen del concurso">
              <article className="kpi-card">
                <span>Participantes</span>
                <strong>{participants.length}</strong>
                <small>{stats.groupsActive} de 4 grupos activos</small>
              </article>
              <article className="kpi-card kpi-valid">
                <span>Intentos válidos</span>
                <strong>{stats.valid}</strong>
                <small>Cuentan para Mejor y Total</small>
              </article>
              <article className="kpi-card kpi-null">
                <span>Intentos nulos</span>
                <strong>{stats.nulls}</strong>
                <small>Visibles, no suman</small>
              </article>
              <article className="kpi-card">
                <span>Intentos registrados</span>
                <strong>{stats.totalAttempts}</strong>
                <small>de {participants.length * 9} posibles</small>
              </article>
            </section>

            <section className="overview-panel dashboard-panel">
              <div className="panel-heading">
                <h2>Líderes por categoría</h2>
                <span className="panel-hint">Orden actual según total y peso corporal.</span>
              </div>
              <div className="leader-grid">
                {groupSummaries.map(({ group, count, leader }) => (
                  <article key={group.id} className="leader-card">
                    <div className="leader-card-head">
                      <h3>{group.shortLabel}</h3>
                      <span>{count} part.</span>
                    </div>
                    {leader ? (
                      <>
                        <p className="leader-name">{leader.participant.name}</p>
                        <div className="leader-stats">
                          <span>
                            Total <b>{formatKg(leader.total)}</b>
                          </span>
                          <span>
                            Peso <b>{formatKg(leader.participant.bodyweight)}</b>
                          </span>
                        </div>
                      </>
                    ) : (
                      <p className="leader-empty">Sin participantes</p>
                    )}
                    <button
                      type="button"
                      className="mini-button leader-button"
                      onClick={() => {
                        setGroupFilter(group.id)
                        setActiveView('ranking')
                      }}
                    >
                      Ver ranking
                    </button>
                  </article>
                ))}
              </div>
            </section>

            <div className="overview-actions">
              <button type="button" className="quick-action" onClick={() => setActiveView('registro')}>
                <strong>Registrar participante</strong>
                <span>Alta y edición de competidores</span>
              </button>
              <button type="button" className="quick-action" onClick={() => setActiveView('captura')}>
                <strong>Capturar intento</strong>
                <span>Mesa rápida para celular o tablet</span>
              </button>
              <button type="button" className="quick-action" onClick={() => setActiveView('ranking')}>
                <strong>Ver ranking completo</strong>
                <span>Tablas por grupo y corrección de intentos</span>
              </button>
            </div>
          </div>
        )}

        {activeView === 'registro' && <div className="dashboard-view">{registrationPanel}</div>}
        {activeView === 'captura' && <div className="dashboard-view">{capturePanel}</div>}
        {activeView === 'ranking' && <div className="dashboard-view">{rankingPanel}</div>}

        <footer className="live-footer">
          <Link href="/publico">Ir a vista de solo lectura para público</Link>
        </footer>
      </div>
    </main>
  )
}
