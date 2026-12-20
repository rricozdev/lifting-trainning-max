import AuthGate from '../src/components/AuthGate.jsx'
import LiveControl from '../src/views/LiveControl.jsx'

export default function Page() {
  return (
    <div className="page-shell">
      <AuthGate>
        <LiveControl />
      </AuthGate>
    </div>
  )
}
