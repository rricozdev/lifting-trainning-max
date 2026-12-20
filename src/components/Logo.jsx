export default function Logo({ compact = false }) {
  return (
    <span className={compact ? 'tm-brand tm-brand-compact' : 'tm-brand'}>
      <img className="tm-logo-img" src="/logo.webp" alt="TrainningMax Cast" />
      <span className="tm-wordmark-wrap">
        <span className="tm-wordmark">TrainningMax <b>Cast</b></span>
        <a
          className="tm-credit"
          href="https://zenkro.com.co"
          target="_blank"
          rel="noopener noreferrer"
        >
          Design by <b>Zenkro</b>
        </a>
      </span>
    </span>
  )
}
