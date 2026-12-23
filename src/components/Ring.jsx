import { colorFor, ini, money } from '../lib'

export default function Ring({ members, cur, pozo, spin }) {
  const n = members.length
  const cx = 160, cy = 160, R = 122
  const frac = Math.min(cur, n) / n
  let arc = null
  if (frac > 0 && frac < 1) {
    const a = frac * 2 * Math.PI
    const x = cx + R * Math.sin(a), y = cy - R * Math.cos(a)
    arc = <path d={`M${cx} ${cy - R} A${R} ${R} 0 ${frac > 0.5 ? 1 : 0} 1 ${x} ${y}`} fill="none" stroke="var(--ora)" strokeWidth="10" strokeLinecap="round" />
  } else if (frac >= 1) {
    arc = <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--ora)" strokeWidth="10" />
  }

  return (
    <svg className={'ring' + (spin ? ' spin' : '')} viewBox="0 0 320 320" aria-label="Ronda del pasanaco">
      <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--line)" strokeWidth="10" />
      {arc}
      {members.map((m, i) => {
        const a = (i / n) * 2 * Math.PI
        const x = cx + R * Math.sin(a), y = cy - R * Math.cos(a)
        const isC = i === cur, done = i < cur
        const r = isC ? 27 : 20
        return (
          <g key={m.id}>
            {isC && <circle cx={x} cy={y} r={r + 7} fill="var(--yel)" />}
            <circle cx={x} cy={y} r={r} fill={done ? 'var(--line)' : colorFor(m.name)} stroke="var(--card)" strokeWidth="3" />
            <text x={x} y={y + 5} textAnchor="middle" fontSize={isC ? 16 : 13} fontWeight="800" fill={done ? 'var(--mut)' : '#fff'}>{ini(m.name)}</text>
            {done && <text x={x + r - 2} y={y - r + 6} fontSize="13" fill="var(--ok)" fontWeight="800">✓</text>}
          </g>
        )
      })}
      <text x={cx} y={cy - 26} textAnchor="middle" fontSize="14" fill="var(--mut)">Pozo de cada turno</text>
      <text x={cx} y={cy + 12} textAnchor="middle" fontSize="34" fontWeight="800" fill="var(--ink)">{money(pozo)}</text>
      <text x={cx} y={cy + 38} textAnchor="middle" fontSize="15" fill="var(--mag2)" fontWeight="700">
        {cur >= n ? 'Ronda completa' : `Turno ${cur + 1} de ${n}`}
      </text>
    </svg>
  )
}
