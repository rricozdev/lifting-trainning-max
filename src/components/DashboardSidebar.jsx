'use client'

import Logo from './Logo.jsx'
import { GROUPS, groupIdOf } from '../lib/contest.js'

const NAV_ITEMS = [
  {
    id: 'resumen',
    label: 'Panel general',
    description: 'Resumen del concurso',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    id: 'registro',
    label: 'Registro',
    description: 'Participantes',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 20c.6-3.4 2.6-5.2 5.5-5.2s4.9 1.8 5.5 5.2" />
        <path d="M18 8v6M15 11h6" />
      </svg>
    ),
  },
  {
    id: 'captura',
    label: 'Captura rápida',
    description: 'Intentos',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M13 2 4.5 13H11l-1 9 8.5-11H12l1-9z" />
      </svg>
    ),
  },
  {
    id: 'ranking',
    label: 'Ranking',
    description: 'Tabla por grupo',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 21V9M16 21V3M4 21h16" />
        <path d="M8 13H4v8M16 9h4v12" />
      </svg>
    ),
  },
]

export default function DashboardSidebar({
  activeView,
  onNavigate,
  groupFilter,
  onGroupFilter,
  participants,
  syncLabel,
  syncStatus,
  updatedText,
}) {
  return (
    <aside className="dashboard-sidebar">
      <div className="sidebar-brand">
        <Logo compact />
      </div>

      <nav className="sidebar-nav" aria-label="Secciones del panel">
        <p className="sidebar-label">Panel</p>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`sidebar-nav-item ${activeView === item.id ? 'active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            <span className="sidebar-nav-icon">{item.icon}</span>
            <span className="sidebar-nav-text">
              <strong>{item.label}</strong>
              <small>{item.description}</small>
            </span>
          </button>
        ))}
      </nav>

      <div className="sidebar-categories">
        <p className="sidebar-label">Categorías</p>
        <button
          type="button"
          className={`sidebar-category ${activeView === 'ranking' && groupFilter === 'all' ? 'active' : ''}`}
          onClick={() => {
            onGroupFilter('all')
            onNavigate('ranking')
          }}
        >
          <span>Todas</span>
          <b>{participants.length}</b>
        </button>
        {GROUPS.map((group) => {
          const count = participants.filter((p) => groupIdOf(p) === group.id).length
          return (
            <button
              key={group.id}
              type="button"
              className={`sidebar-category ${activeView === 'ranking' && groupFilter === group.id ? 'active' : ''}`}
              onClick={() => {
                onGroupFilter(group.id)
                onNavigate('ranking')
              }}
            >
              <span>{group.shortLabel}</span>
              <b>{count}</b>
            </button>
          )
        })}
      </div>

      <div className="sidebar-footer">
        <span className={`sync-badge ${syncStatus === 'pending' ? 'pending' : 'synced'}`}>
          {syncLabel}
        </span>
        <span className="save-status">{updatedText}</span>
      </div>
    </aside>
  )
}
