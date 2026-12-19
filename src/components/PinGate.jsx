'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Logo from './Logo.jsx'

const ADMIN_PIN = process.env.NEXT_PUBLIC_ADMIN_PIN || '1234'
const UNLOCK_KEY = 'tmg-admin-unlocked'

export default function PinGate({ children }) {
  const [ready, setReady] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    try {
      setUnlocked(window.sessionStorage.getItem(UNLOCK_KEY) === '1')
    } catch {
      setUnlocked(false)
    }
    setReady(true)
  }, [])

  const submit = (event) => {
    event.preventDefault()
    if (pin === ADMIN_PIN) {
      try {
        window.sessionStorage.setItem(UNLOCK_KEY, '1')
      } catch {
        // Session storage may be unavailable.
      }
      setUnlocked(true)
      setError('')
    } else {
      setError('PIN incorrecto. Intenta de nuevo.')
      setPin('')
    }
  }

  if (!ready) {
    return <div className="pin-loading">Cargando panel...</div>
  }

  if (unlocked) return children

  return (
    <main className="pin-screen">
      <Logo />
      <section className="pin-card" aria-labelledby="pin-title">
        <p className="eyebrow">Acceso de mesa</p>
        <h1 id="pin-title">Ingresa el PIN</h1>
        <p>El panel de captura y edición está protegido para el público.</p>
        <form onSubmit={submit} className="pin-form">
          <label>
            <span>PIN de administración</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              value={pin}
              onChange={(event) => {
                setPin(event.target.value)
                setError('')
              }}
              placeholder="••••"
            />
          </label>
          <button type="submit" className="primary-button">
            Desbloquear panel
          </button>
        </form>
        {error && (
          <div className="form-message error" role="alert">
            {error}
          </div>
        )}
        <Link className="pin-public-link" href="/publico">
          Ver resultados públicos (solo lectura) →
        </Link>
      </section>
    </main>
  )
}
