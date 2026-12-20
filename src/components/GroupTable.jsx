'use client'

import { ATTEMPTS, LIFTS, formatKg, rankGroup } from '../lib/contest.js'

function AttemptCell({ attempt, editable, onClick, label }) {
  const hasValue = attempt && attempt.weight !== null
  const status = hasValue && attempt.result === 'valid' ? 'valid' : hasValue && attempt.result === 'null' ? 'null' : 'pending'
  const content = hasValue ? formatKg(attempt.weight) : '—'

  if (editable) {
    return (
      <td className={`attempt-cell ${status}`}>
        <button
          type="button"
          className="attempt-button"
          onClick={onClick}
          title={`Corregir ${label}`}
          aria-label={`${label}: ${hasValue ? `${content} ${attempt.result === 'valid' ? 'válido' : 'nulo'}` : 'sin registro'}. Corregir`}
        >
          {content}
        </button>
      </td>
    )
  }

  return (
    <td className={`attempt-cell ${status}`}>
      <span className="attempt-value">{content}</span>
    </td>
  )
}

export default function GroupTable({
  group,
  participants,
  editable = false,
  onSelectAttempt,
  compact = false,
}) {
  const rows = rankGroup(participants, group.id)

  return (
    <section className={`group-section ${compact ? 'compact' : ''}`} aria-labelledby={`group-${group.id}`}>
      <div className="group-heading">
        <h2 id={`group-${group.id}`}>{group.label}</h2>
        <span className="group-count">
          {rows.length} {rows.length === 1 ? 'participante' : 'participantes'}
        </span>
      </div>

      <div className="group-table-scroll">
        <table className="group-table">
          <thead>
            <tr>
              <th rowSpan={2} className="col-participant">
                Participante
              </th>
              {LIFTS.map((lift) => (
                <th key={lift.id} colSpan={4} className="lift-heading">
                  {lift.label} <span className="lift-en">({lift.en})</span>
                </th>
              ))}
              <th rowSpan={2} className="col-total">
                Total
              </th>
              <th rowSpan={2} className="col-position">
                Posición
              </th>
            </tr>
            <tr>
              {LIFTS.map((lift) => (
                <AttemptHeaders key={lift.id} liftLabel={lift.label} />
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={15} className="group-empty">
                  Sin participantes en este grupo.
                </td>
              </tr>
            ) : (
              rows.map(({ participant, best, total, position }) => (
                <tr key={participant.id} className={position === 1 && total > 0 ? 'leader-row' : ''}>
                  <td className="participant-cell">
                    <div className="participant-name">{participant.name}</div>
                    <div className="participant-meta">{formatKg(participant.bodyweight)} corporal</div>
                  </td>
                  {LIFTS.map((lift) => (
                    <FragmentLift
                      key={lift.id}
                      participant={participant}
                      lift={lift}
                      best={best[lift.id]}
                      editable={editable}
                      onSelectAttempt={onSelectAttempt}
                    />
                  ))}
                  <td className="total-cell">{formatKg(total)}</td>
                  <td className="position-cell">
                    <span className={`position-badge ${position === 1 && total > 0 ? 'first' : ''}`}>
                      {position}°
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function AttemptHeaders({ liftLabel }) {
  return ATTEMPTS.map((index) => (
    <th
      key={index}
      className="attempt-heading"
      aria-label={`${liftLabel} intento ${index + 1}`}
    >
      I{index + 1}
    </th>
  )).concat(
    <th key="best" className="best-heading">
      Mejor
    </th>,
  )
}

function FragmentLift({ participant, lift, best, editable, onSelectAttempt }) {
  const attempts = participant.attempts[lift.id]
  return (
    <>
      {ATTEMPTS.map((index) => (
        <AttemptCell
          key={index}
          attempt={attempts[index]}
          editable={editable}
          onClick={() => onSelectAttempt?.(participant.id, lift.id, index)}
          label={`${lift.label} intento ${index + 1} de ${participant.name}`}
        />
      ))}
      <td className={`best-cell ${best > 0 ? 'has-best' : ''}`}>{formatKg(best)}</td>
    </>
  )
}
