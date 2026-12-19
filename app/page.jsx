import Nav from '../src/components/Nav.jsx'
import PinGate from '../src/components/PinGate.jsx'
import LiveControl from '../src/views/LiveControl.jsx'

export default function Page() {
  return (
    <div className="page-shell">
      <Nav />
      <PinGate>
        <LiveControl />
      </PinGate>
    </div>
  )
}
