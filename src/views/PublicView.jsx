'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import GroupTable from '../components/GroupTable.jsx'
import Logo from '../components/Logo.jsx'
import { useContest } from '../hooks/useContest.js'
import { GROUPS } from '../lib/contest.js'

export default function PublicView() {
  const { participants, updatedAt } = useContest()
  const [groupFilter, setGroupFilter] = useState('all')

  const activeGroups = useMemo(
    () => (groupFilter === 'all' ? GROUPS : GROUPS.filter((group) => group.id === groupFilter)),
    [groupFilter],
  )

  const time = updatedAt
    ? new Date(updatedAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
    : '—'

  return (
    <main className="app live-app public-app">
      <header className="live-header public-header">
        <div>
          <div className="public-brand">
            <Logo compact />
          </div>
          <p className="eyebrow">Resultados en vivo · Solo lectura</p>
          <h1>Lifting Trainning Max</h1>
          <p className="live-subtitle">
            Concurso de levantamiento de pesas · Ranking oficial por grupo. Verde = intento válido ·
            Rojo = intento nulo (no suma).
          </p>
        </div>
        <div className="live-header-actions">
          <span className="live-badge">Actualizado {time}</span>
          <Link className="public-link" href="/">
            Panel de mesa
          </Link>
        </div>
      </header>

      <div className="public-filter">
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

      {participants.length === 0 && (
        <div className="empty-public">Aún no hay participantes registrados.</div>
      )}

      {activeGroups.map((group) => (
        <GroupTable key={group.id} group={group} participants={participants} compact />
      ))}
    </main>
  )
}
