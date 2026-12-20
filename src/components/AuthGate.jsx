'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Logo from './Logo.jsx'

export default function AuthGate({ children }) {
  const [ready, setReady] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [configured, setConfigured] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/auth', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data) => {
        if (!active) return
        setAuthenticated(Boolean(data?.authenticated))
        setConfigured(data?.configured !== false)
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
    setError('')
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await response.json().catch(() => null)
      if (response.ok) {
        setAuthenticated(true)
        setPassword('')
      } else {
        setError(data?.error || 'No se pudo iniciar sesión.')
      }
    } catch {
      setError('No se pudo conectar con el servidor.')
    } finally {
      setChecking(false)
    }
  }

  if (!ready) {
    return (
      <div className="login-loading-page">
        <div className="pin-loading">Cargando panel...</div>
      </div>
    )
  }

  if (authenticated) return children

  return (
    <main className="login-page">
      <div className="login-content">
        <section className="login-hero">
          <Logo />
          <p className="login-tagline">Control en vivo de levantamiento de pesas</p>
          <div className="login-hero-points">
            <span>Ranking por categoría</span>
            <span>Captura rápida</span>
            <span>Sincronización en tiempo real</span>
          </div>
        </section>

        <section className="pin-card login-card" aria-labelledby="login-title">
          <p className="eyebrow">Acceso de mesa</p>
          <h1 id="login-title">Iniciar sesión</h1>
          <p>Ingresa con tu cuenta autorizada para capturar y editar resultados.</p>

          {!configured ? (
            <div className="form-message error" role="alert">
              Supabase no está configurado. Define SUPABASE_URL y SUPABASE_ANON_KEY en el servidor.
            </div>
          ) : (
            <form onSubmit={submit} className="login-form">
              <label>
                <span>Correo electrónico</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  autoFocus
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    setError('')
                  }}
                  placeholder="mesa@trainningmaxcast.com"
                />
              </label>
              <label>
                <span>Contraseña</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    setError('')
                  }}
                  placeholder="••••••••"
                />
              </label>
              <button type="submit" className="primary-button" disabled={checking}>
                {checking ? 'Ingresando...' : 'Entrar al panel'}
              </button>
            </form>
          )}

          {error && (
            <div className="form-message error" role="alert">
              {error}
            </div>
          )}

          <Link className="pin-public-link" href="/publico">
            Ver resultados públicos (solo lectura) →
          </Link>
        </section>
      </div>
    </main>
  )
}
