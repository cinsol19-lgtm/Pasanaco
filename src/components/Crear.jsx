import { useState } from 'react'
import { money, next5o20, parseDate, toISO, turnDate } from '../lib'
import Ruleta from './Ruleta'

export default function Crear({ onCreate, onCancel, toast, busy }) {
  const [name, setName] = useState('')
  const [cuota, setCuota] = useState(100000)
  const [alias, setAlias] = useState('')
  const [schedule, setSchedule] = useState('5y20')
  const [every, setEvery] = useState(15)
  const [start, setStart] = useState(toISO(next5o20()))
  const [pin, setPin] = useState('')
  const [members, setMembers] = useState([])
  const [add, setAdd] = useState('')
  const [mode, setMode] = useState('ruleta')
  const [wheel, setWheel] = useState(false)

  const n = members.length
  const cfg = { schedule, every_days: Number(every) || 15, start_date: start }
  const dateFor = i => turnDate(cfg, i)
  const months = n ? Math.round((n * (schedule === '5y20' ? 15 : Number(every) || 0)) / 30) : 0

  function addMember() {
    const v = add.trim()
    if (!v) return
    if (members.some(m => m.toLowerCase() === v.toLowerCase())) { toast('Ese nombre ya está'); return }
    if (n >= 30) { toast('Máximo 30 miembros'); return }
    setMembers([...members, v])
    setAdd('')
  }

  function validate() {
    if (!name.trim()) return 'Ponele un nombre al grupo'
    if (!(Number(cuota) > 0)) return 'Revisá la cuota'
    if (schedule === 'dias' && !(Number(every) > 0)) return 'Revisá cada cuántos días'
    if (!start) return 'Elegí la fecha del primer cobro'
    if (schedule === '5y20') {
      const d = parseDate(start).getDate()
      if (d !== 5 && d !== 20) return 'Con "el 5 y el 20", el primer cobro tiene que ser un 5 o un 20'
    }
    if (n < 2) return 'Sumá al menos 2 miembros'
    if (!/^\d{4,}$/.test(pin)) return 'El PIN tiene que tener al menos 4 números'
    return ''
  }

  function submit(e) {
    e.preventDefault()
    const err = validate()
    if (err) { toast(err); return }
    if (mode === 'ruleta') setWheel(true)
    else save(members)
  }

  function save(order) {
    onCreate({
      p_name: name.trim(),
      p_cuota: Number(cuota),
      p_alias: alias.trim(),
      p_schedule: schedule,
      p_every: Number(every) || 15,
      p_start: start,
      p_pin: pin,
      p_members: order,
    })
  }

  return (
    <div className="screen">
      <h2>Nuevo pasanaco</h2>
      <form onSubmit={submit} autoComplete="off">
        <label htmlFor="cName">Nombre del grupo</label>
        <input id="cName" value={name} onChange={e => setName(e.target.value)} placeholder="PASANACO 2" />

        <label htmlFor="cCuota">Cuota por persona ($)</label>
        <input id="cCuota" type="number" inputMode="numeric" min="1" step="1000" value={cuota} onChange={e => setCuota(e.target.value)} />

        <label>Cuándo se paga</label>
        <div className="seg">
          <button type="button" className={schedule === '5y20' ? 'on' : ''} onClick={() => { setSchedule('5y20'); setStart(toISO(next5o20())) }}>El 5 y el 20</button>
          <button type="button" className={schedule === 'dias' ? 'on' : ''} onClick={() => setSchedule('dias')}>Cada X días</button>
        </div>

        <div className="two">
          <div>
            <label htmlFor="cStart">Primer cobro</label>
            <input id="cStart" type="date" value={start} onChange={e => setStart(e.target.value)} />
          </div>
          {schedule === 'dias' && (
            <div>
              <label htmlFor="cEvery">Cada (días)</label>
              <input id="cEvery" type="number" inputMode="numeric" min="1" value={every} onChange={e => setEvery(e.target.value)} />
            </div>
          )}
        </div>

        <label htmlFor="cAlias">Alias donde se transfiere</label>
        <input id="cAlias" value={alias} onChange={e => setAlias(e.target.value)} placeholder="alias.de.quien.recibe" />

        <label htmlFor="cPin">PIN de administradora</label>
        <input id="cPin" type="password" inputMode="numeric" value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} placeholder="Mínimo 4 números" />
        <p className="hint">Con este PIN se confirman los pagos y se pasa el turno. Guardalo bien.</p>

        <label htmlFor="cAdd">Miembros</label>
        <div className="addrow">
          <input id="cAdd" value={add} onChange={e => setAdd(e.target.value)} placeholder="Nombre"
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addMember() } }} />
          <button type="button" className="btn small" onClick={addMember}>Sumar</button>
        </div>
        <div className="chips">
          {members.map((m, i) => (
            <span className="chip" key={m}>
              {i + 1}. {m}
              <button type="button" aria-label={`Quitar ${m}`} onClick={() => setMembers(members.filter((_, j) => j !== i))}>×</button>
            </span>
          ))}
        </div>

        <label>Orden de cobro</label>
        <div className="seg">
          <button type="button" className={mode === 'ruleta' ? 'on' : ''} onClick={() => setMode('ruleta')}>Con ruleta</button>
          <button type="button" className={mode === 'lista' ? 'on' : ''} onClick={() => setMode('lista')}>Como los cargué</button>
        </div>

        <div className="res">
          <span>Pozo por turno</span>
          <b>{money((Number(cuota) || 0) * n)}</b>
          <span>{n ? `${n} turnos · la ronda dura unos ${months} meses` : 'Sumá miembros'}</span>
        </div>

        <button className="btn" type="submit" disabled={busy}>{mode === 'ruleta' ? 'Crear y girar la ruleta' : (busy ? 'Creando…' : 'Crear pasanaco')}</button>
        {onCancel && <button className="btn alt" type="button" onClick={onCancel}>Volver</button>}
      </form>

      {wheel && (
        <Ruleta names={members} dateFor={dateFor} busy={busy} onDone={save} onCancel={() => setWheel(false)} />
      )}
    </div>
  )
}
