'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Logo from './Logo.jsx'

export default function PinGate({ children }) {
  const [ready, setReady] = useState(false)
  const [unlocked, setUnlocked] = useState(false)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/auth', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => {
        if (!active) return
        setUnlocked(Boolean(data?.unlocked))
      })
      .catch(() => {})
      .finally(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
    }
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    setChecking(true)
    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      })
      if (response.ok) {
        setUnlocked(true)
        setError('')
      } else {
        const data = await response.json().catch(() => null)
        setError(data?.error || 'PIN incorrecto. Intenta de nuevo.')
        setPin('')
      }
    } catch {
      setError('No se pudo conectar con el servidor.')
    } finally {
      setChecking(false)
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
          <button type="submit" className="primary-button" disabled={checking}>
            {checking ? 'Verificando...' : 'Desbloquear panel'}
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
