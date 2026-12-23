import { useEffect, useRef, useState } from 'react'
import { colorFor, fdate } from '../lib'

function slice(cx, cy, r, a0, a1) {
  const p = a => [cx + r * Math.sin(a), cy - r * Math.cos(a)]
  const [x0, y0] = p(a0), [x1, y1] = p(a1)
  return `M${cx} ${cy}L${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}Z`
}

// names: lista de nombres; dateFor(i): fecha del turno i; onDone(orden); onCancel()
export default function Ruleta({ names, dateFor, onDone, onCancel, busy: saving }) {
  const [left, setLeft] = useState(names)
  const [order, setOrder] = useState([])
  const [rot, setRot] = useState(0)
  const [anim, setAnim] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState('')
  const pick = useRef(null)
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  function spin() {
    if (spinning) return
    if (!left.length) { onDone(order); return }
    const k = left.length
    const j = Math.floor(Math.random() * k)
    const a = 360 / k
    const target = 360 - (j * a + a / 2) + (Math.random() - 0.5) * a * 0.6
    pick.current = j
    setWinner('')
    setSpinning(true)
    setAnim(true)
    setRot(r => r + 360 * 5 + (((target - (r % 360)) + 360) % 360))
    timer.current = setTimeout(finish, 4200)
  }

  function finish() {
    clearTimeout(timer.current)
    const j = pick.current
    if (j == null) return
    pick.current = null
    const rest = left.slice()
    const [w] = rest.splice(j, 1)
    let newOrder = [...order, w]
    if (rest.length === 1) { newOrder = [...newOrder, rest[0]]; rest.length = 0 }
    setWinner(`¡${w}!`)
    setOrder(newOrder)
    setLeft(rest)
    setAnim(false)
    setRot(0)
    setSpinning(false)
  }

  const k = left.length
  const total = names.length

  return (
    <div className="ov" role="dialog" aria-label="Ruleta de turnos">
      <div>
        <h2>Ruleta de turnos</h2>
        <p className="hint">{k ? `Turno ${order.length + 1} de ${total}: girá para ver quién cobra.` : '¡Listo! Este es el orden de cobro.'}</p>

        <div className="wheelBox">
          <div className="ptr" />
          <svg viewBox="0 0 300 300">
            <g className="wheel" style={{ transform: `rotate(${rot}deg)`, transition: anim ? undefined : 'none' }} onTransitionEnd={finish}>
              {k === 0 && <circle cx="150" cy="150" r="140" fill="var(--line)" />}
              {k === 1 && (
                <>
                  <circle cx="150" cy="150" r="140" fill={colorFor(left[0])} />
                  <text x="150" y="80" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="800">{left[0]}</text>
                </>
              )}
              {k > 1 && left.map((n, i) => {
                const a = (2 * Math.PI) / k, a0 = i * a, a1 = a0 + a
                const deg = ((a0 + a1) / 2) * 180 / Math.PI
                const nm = n.length > 11 ? n.slice(0, 10) + '…' : n
                return (
                  <g key={n + i}>
                    <path d={slice(150, 150, 140, a0, a1)} fill={colorFor(n)} stroke="var(--card)" strokeWidth="3" />
                    <text transform={`rotate(${deg - 90} 150 150)`} x={232} y={155} textAnchor="middle" fill="#fff" fontSize={k > 8 ? 12 : 14} fontWeight="800">{nm}</text>
                  </g>
                )
              })}
            </g>
            <circle cx="150" cy="150" r="22" fill="var(--card)" stroke="var(--line)" strokeWidth="4" />
          </svg>
        </div>

        <div className="winner" aria-live="polite">{winner}</div>
        <button className="btn" disabled={spinning || saving} onClick={spin}>
          {k ? (order.length ? 'Girar de nuevo' : 'Girar la ruleta') : (saving ? 'Creando…' : 'Crear pasanaco')}
        </button>

        <ol className="olist">
          {order.map((n, i) => (
            <li key={n + i}>
              <span className="av" style={{ background: colorFor(n) }}>{i + 1}</span>
              {n}
              <small>{fdate(dateFor(i))}</small>
            </li>
          ))}
        </ol>

        <button className="btn alt" disabled={spinning || saving} onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  )
}
