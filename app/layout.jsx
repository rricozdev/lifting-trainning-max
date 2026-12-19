import './globals.css'

export const metadata = {
  title: 'TrainningMax Cast',
  description:
    'TrainningMax Cast: control en vivo de concurso de levantamiento de pesas con ranking por grupo, vista pública y exportación a Excel.',
  icons: {
    icon: '/logo.webp',
  },
}

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Roboto+Condensed:wght@400;700&family=Roboto:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
