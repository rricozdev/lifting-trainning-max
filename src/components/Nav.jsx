'use client'

import { useState } from 'react'
import Link from 'next/link'
import Logo from './Logo.jsx'

const links = [
  { label: 'Control en vivo', to: '/' },
  { label: 'Vista pública (solo lectura)', to: '/publico' },
]

export default function Nav({ overlay = false }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <div className={overlay ? 'nav-wrap nav-wrap-home' : 'nav-wrap'}>
        <div className="nav-bar">
          <button
            type="button"
            className="nav-toggle"
            aria-label="Navigation Menu"
            aria-expanded={open}
            aria-controls="main-navigation"
            onClick={() => setOpen((v) => !v)}
          >
            <svg viewBox="0 0 448 512" aria-hidden="true">
              <path d="M16 132h416c8.837 0 16-7.163 16-16V76c0-8.837-7.163-16-16-16H16C7.163 60 0 67.163 0 76v40c0 8.837 7.163 16 16 16zm0 160h416c8.837 0 16-7.163 16-16v-40c0-8.837-7.163-16-16-16H16c-8.837 0-16 7.163-16 16v40c0 8.837 7.163 16 16 16zm0 160h416c8.837 0 16-7.163 16-16v-40c0-8.837-7.163-16-16-16H16c-8.837 0-16 7.163-16 16v40c0 8.837 7.163 16 16 16z" />
            </svg>
          </button>
          {!overlay && (
            <Link className="nav-logo" href="/" aria-label="TrainningMax Cast home" onClick={() => setOpen(false)}>
              <Logo compact />
            </Link>
          )}
        </div>
      </div>

      {open && (
        <div className="nav-drawer-overlay" onClick={() => setOpen(false)}>
          <aside
            id="main-navigation"
            className="nav-drawer"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="nav-drawer-head">
              <span>Menu</span>
              <button type="button" className="nav-close" onClick={() => setOpen(false)} aria-label="Close menu">
                ×
              </button>
            </div>
            <nav>
              {links.map((link) => (
                <Link key={link.to} href={link.to} onClick={() => setOpen(false)}>
                  {link.label}
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      )}
    </>
  )
}
