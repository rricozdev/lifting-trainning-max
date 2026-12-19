export default function Logo({ compact = false }) {
  return (
    <span
      className={compact ? 'tm-brand tm-brand-compact' : 'tm-brand'}
      role="img"
      aria-label="TrainningMax Cast"
    >
      <img className="tm-logo-img" src="/logo.webp" alt="" aria-hidden="true" />
      <span className="tm-wordmark" aria-hidden="true">
        TrainningMax <b>Cast</b>
      </span>
    </span>
  )
}
