import { useCallback, useEffect, useRef, useState } from 'react'
import { sb, configured } from './supabase'
import { colorFor, copy, daysUntil, fdate, ini, money, parseDate, store, turnDate } from './lib'
import Ring from './components/Ring'
import PaySheet from './components/PaySheet'
import Crear from './components/Crear'

const TABS = [
  { id: 'ronda', label: 'Ronda', icon: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="4" r="2" fill="currentColor" /></> },
  { id: 'pagos', label: 'Pagos', icon: <><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18" /></> },
  { id: 'turnos', label: 'Turnos', icon: <path d="M5 7h14M5 12h14M5 17h9" /> },
  { id: 'mas', label: 'Más', icon: <><circle cx="5" cy="12" r="1.6" fill="currentColor" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /><circle cx="19" cy="12" r="1.6" fill="currentColor" /></> },
]

function initialCode() {
  try {
    const u = new URLSearchParams(location.search).get('c')
    if (u) {
      store.set('pz_code', u.trim().toUpperCase())
      history.replaceState(null, '', location.pathname)
    }
  } catch { /* nada */ }
  return store.get('pz_code')
}

export default function App() {
  const [code, setCode] = useState(initialCode)
  const [st, setSt] = useState(null)
  const [loadErr, setLoadErr] = useState('')
  const [tab, setTab] = useState('ronda')
  const [me, setMe] = useState(null)
  const [pin, setPin] = useState(null)
  const [msg, setMsg] = useState('')
  const [sheet, setSheet] = useState(false)
  const [swapSel, setSwapSel] = useState(null)
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState(false)
  const tRef = useRef(null)

  const toast = useCallback(m => {
    setMsg(m)
    clearTimeout(tRef.current)
    tRef.current = setTimeout(() => setMsg(''), 2800)
  }, [])

  useEffect(() => {
    if (!code) { setMe(null); setPin(null); return }
    setMe(store.get('pz_me_' + code))
    setPin(store.get('pz_pin_' + code))
  }, [code])

  const load = useCallback(async () => {
    if (!code || !sb) return
    const { data, error } = await sb.rpc('get_state', { p_code: code })
    if (error) { setLoadErr(error.message); return }
    setLoadErr('')
    setSt(data)
  }, [code])

  useEffect(() => {
    setSt(null)
    if (!code) return
    load()
    const id = setInterval(load, 15000)
    const onVis = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis) }
  }, [code, load])

  async function call(fn, args, okMsg) {
    setBusy(true)
    const { data, error } = await sb.rpc(fn, { p_code: code, ...args })
    setBusy(false)
    if (error) { toast(error.message); return null }
    if (okMsg) toast(okMsg)
    await load()
    return data ?? true
  }

  function join(c) {
    const v = c.trim().toUpperCase()
    if (!v) return
    store.set('pz_code', v)
    setLoadErr('')
    setCode(v)
    setTab('ronda')
  }

  function leave() {
    store.set('pz_code', null)
    setCode(null)
    setSt(null)
    setTab('ronda')
  }

  function chooseMe(id) {
    store.set('pz_me_' + code, id)
    setMe(id)
  }

  async function createGroup(args) {
    setBusy(true)
    const { data, error } = await sb.rpc('create_pasanaco', args)
    setBusy(false)
    if (error) { toast(error.message); return }
    store.set('pz_pin_' + data, args.p_pin)
    store.set('pz_code', data)
    setCreating(false)
    setCode(data)
    setTab('mas')
    toast(`Pasanaco creado. Código: ${data}`)
  }

  // ---------- Pantallas sin grupo ----------
  if (!configured) {
    return (
      <div className="app"><div className="welcome">
        <h1>Falta configurar Supabase</h1>
        <p>Creá el archivo <b>.env</b> con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (mirá el README).</p>
      </div></div>
    )
  }

  if (creating || !code) {
    return (
      <div className="app">
        <Toast msg={msg} />
        {creating ? (
          <>
            <Header title="Pasanaco" sub="Armá un círculo nuevo" />
            <main><Crear onCreate={createGroup} onCancel={() => setCreating(false)} toast={toast} busy={busy} /></main>
          </>
        ) : (
          <Join onJoin={join} onCreate={() => setCreating(true)} err={loadErr} />
        )}
      </div>
    )
  }

  if (!st) {
    return (
      <div className="app">
        <Toast msg={msg} />
        {loadErr ? (
          <Join onJoin={join} onCreate={() => setCreating(true)} err={loadErr} />
        ) : (
          <div className="welcome"><p className="empty">Cargando…</p></div>
        )}
      </div>
    )
  }

  // ---------- Datos ----------
  const members = st.members
  const n = members.length
  const cur = st.current_turn
  const fin = cur >= n
  const paid = new Set(st.payments.map(p => p.member_id))
  const paidN = members.filter(m => paid.has(m.id)).length
  const receiver = members[cur]
  const pozo = st.cuota * n
  const isAdmin = Boolean(pin)
  const meM = members.find(m => m.id === me)
  const payoutDate = Object.fromEntries(st.payouts.map(p => [p.turn, p.done_at]))

  if (!meM) {
    return (
      <div className="app">
        <Toast msg={msg} />
        <Header title={st.name} sub="¿Quién sos?" />
        <main className="screen">
          <h2>¿Quién sos?</h2>
          <p className="hint">Elegí tu nombre. Queda guardado en este celular.</p>
          {members.map(m => (
            <button key={m.id} className="row" onClick={() => chooseMe(m.id)}>
              <span className="av" style={{ background: colorFor(m.name) }}>{ini(m.name)}</span>
              <span className="nm">{m.name}</span>
            </button>
          ))}
          <button className="btn alt" onClick={leave}>Entrar con otro código</button>
        </main>
      </div>
    )
  }

  const sub = st.schedule === '5y20'
    ? `${n} turnos · ${money(st.cuota)} el 5 y el 20`
    : `${n} turnos · ${money(st.cuota)} cada ${st.every_days} días`

  // ---------- Acciones ----------
  async function markMine() {
    const ok = await call('mark_paid', { p_member: me }, `Listo, avisamos al grupo que pagaste ${money(st.cuota)}.`)
    if (ok) setSheet(false)
  }

  async function togglePaid(m) {
    if (!isAdmin) {
      if (m.id === me && !paid.has(m.id)) setSheet(true)
      else toast('Solo Lau puede cambiar los pagos de los demás')
      return
    }
    const now = !paid.has(m.id)
    await call('admin_set_paid', { p_pin: pin, p_member: m.id, p_paid: now },
      now ? `Marcaste el pago de ${m.name}` : `Desmarcaste el pago de ${m.name}`)
  }

  async function payout() {
    const who = receiver.name
    await call('confirm_payout', { p_pin: pin }, `Lau le pasó ${money(pozo)} a ${who}.`)
  }

  async function tapTurn(i) {
    if (!isAdmin) { toast('Solo Lau puede cambiar el orden'); return }
    if (i < cur) { toast('Ese turno ya cobró'); return }
    if (swapSel === null) { setSwapSel(i); return }
    if (swapSel === i) { setSwapSel(null); return }
    const a = members[swapSel], b = members[i]
    setSwapSel(null)
    await call('swap_turns', { p_pin: pin, p_a: a.id, p_b: b.id }, `${a.name} y ${b.name} cambiaron de turno`)
  }

  // ---------- Vistas ----------
  return (
    <div className="app">
      <Toast msg={msg} />
      <Header title={st.name} sub={sub} />

      <main>
        {tab === 'ronda' && (
          <div className="screen">
            <Ring members={members} cur={cur} pozo={pozo} />
            <div className="cardx">
              <div className="big">
                <div>
                  <div className="lbl">{fin ? 'Pasanaco' : 'Próximo cobro'}</div>
                  <b>{fin ? '¡Ronda terminada!' : receiver.id === me ? '¡Te toca a vos!' : receiver.name}</b>
                  <div className="lbl">{fin ? 'Todos cobraron' : `${fdate(turnDate(st, cur))} · ${money(pozo)}`}</div>
                </div>
                {!fin && (
                  <div className="cd">
                    {Math.max(daysUntil(turnDate(st, cur)), 0)}
                    <small>días</small>
                  </div>
                )}
              </div>
            </div>
            {!fin && (
              <div className="cardx">
                <div className="lbl">{paidN} de {n} transfirieron a Lau esta quincena</div>
                <div className="bar"><i style={{ width: `${(paidN / n) * 100}%` }} /></div>
                <div className="lbl">{paid.has(me) ? 'Tu cuota está pagada ✓' : `Te falta pagar ${money(st.cuota)}`}</div>
              </div>
            )}
            <div className="cardx">
              <div className="lbl">Cómo se paga</div>
              <div>Transferís al <b>alias de Lau</b>{st.alias ? ` (${st.alias})` : ''} y Lau le pasa el pozo a quien cobra.</div>
            </div>
            <button className="btn" disabled={fin || paid.has(me)} onClick={() => setSheet(true)}>
              {paid.has(me) ? 'Cuota pagada' : `Transferir ${money(st.cuota)} a Lau`}
            </button>
          </div>
        )}

        {tab === 'pagos' && (
          <div className="screen">
            <h2>Pagos de la quincena</h2>
            <p className="hint">
              {isAdmin ? 'Tocá a una persona para marcar o desmarcar su transferencia.' : 'Todos transfieren al alias de Lau. Lau confirma y pasa el turno.'}
            </p>
            {fin ? <p className="empty">La ronda terminó.</p> : members.map((m, i) => (
              <button key={m.id} className="row" onClick={() => togglePaid(m)}>
                <span className="av" style={{ background: colorFor(m.name) }}>{ini(m.name)}</span>
                <span className="nm">{m.name}{m.id === me ? ' (vos)' : ''}<small>{i === cur ? 'Cobra este turno' : money(st.cuota)}</small></span>
                <span className={'pill ' + (paid.has(m.id) ? 'p-ok' : 'p-pend')}>{paid.has(m.id) ? 'Pagó' : 'Pendiente'}</span>
              </button>
            ))}
            {isAdmin && !fin && (
              <>
                <div className="cardx">
                  <div className="lbl">Pozo para {receiver.name}</div>
                  <b style={{ fontSize: 26 }}>{money(pozo)}</b>
                  {receiver.alias ? (
                    <>
                      <div className="alias">
                        <input readOnly value={receiver.alias} aria-label={`Alias de ${receiver.name}`} onFocus={e => e.target.select()} />
                        <button type="button" className="btn small" onClick={async () => {
                          if (await copy(receiver.alias)) toast(`Alias de ${receiver.name} copiado`)
                          else toast('Mantené apretado el alias para copiarlo')
                        }}>Copiar</button>
                      </div>
                      <a className="btn mp" href="https://www.mercadopago.com.ar/" target="_blank" rel="noopener noreferrer">Abrir Mercado Pago</a>
                    </>
                  ) : (
                    <p className="hint">{receiver.name} todavía no cargó su alias. Pedile que lo cargue en Más → Vos.</p>
                  )}
                </div>
                <button className="btn" disabled={busy || paidN < n} onClick={payout}>
                  {paidN < n ? `Faltan ${n - paidN} transferencias` : `Ya le pasé el pozo a ${receiver.name}`}
                </button>
              </>
            )}
          </div>
        )}

        {tab === 'turnos' && (
          <div className="screen">
            <h2>Orden de turnos</h2>
            <p className="hint">{isAdmin ? 'Para cambiar dos turnos que no cobraron, tocá a las dos personas.' : 'Este es el orden de cobro.'}</p>
            {members.map((m, i) => {
              const s = i < cur ? ['p-done', 'Cobró'] : i === cur ? ['p-cur', 'Cobra ahora'] : ['p-pend', 'Espera']
              const done = payoutDate[i]
              return (
                <button key={m.id} className={'row' + (swapSel === i ? ' sel' : '')} onClick={() => tapTurn(i)}>
                  <span className="av" style={{ background: i < cur ? 'var(--mut)' : colorFor(m.name) }}>{i + 1}</span>
                  <span className="nm">{m.name}{m.id === me ? ' (vos)' : ''}
                    <small>{fdate(turnDate(st, i))}{done ? ` · pagado el ${fdate(parseDate(done))}` : ''}</small>
                  </span>
                  <span className={'pill ' + s[0]}>{s[1]}</span>
                </button>
              )
            })}
          </div>
        )}

        {tab === 'mas' && (
          <Mas st={st} code={code} me={meM} isAdmin={isAdmin} busy={busy} toast={toast} call={call}
            onPin={p => { store.set('pz_pin_' + code, p); setPin(p) }}
            onLogoutAdmin={() => { store.set('pz_pin_' + code, null); setPin(null) }}
            onChangeMe={() => { store.set('pz_me_' + code, null); setMe(null) }}
            onLeave={leave} onCreate={() => setCreating(true)} />
        )}
        <p className="note">Se actualiza solo cada 15 segundos</p>
      </main>

      <nav>
        {TABS.map(t => (
          <button key={t.id} className={'tab' + (tab === t.id ? ' on' : '')} onClick={() => { setTab(t.id); setSwapSel(null); load() }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{t.icon}</svg>
            {t.label}
          </button>
        ))}
      </nav>

      {sheet && (
        <PaySheet alias={st.alias} cuota={st.cuota} receiver={receiver?.name || ''} busy={busy}
          onPaid={markMine} onClose={() => setSheet(false)} toast={toast} />
      )}
    </div>
  )
}

function Header({ title, sub }) {
  return (
    <>
      <div className="top"><h1>{title}</h1><p>{sub}</p></div>
      <div className="stripe" />
    </>
  )
}

function Toast({ msg }) {
  return (
    <div className={'toast' + (msg ? ' on' : '')} role="status" aria-live="polite">
      <i /><span>{msg}</span>
    </div>
  )
}

function Join({ onJoin, onCreate, err }) {
  const [c, setC] = useState('')
  return (
    <>
      <div className="stripe" />
      <div className="welcome screen">
        <svg width="64" height="64" viewBox="0 0 512 512" aria-hidden="true">
          <rect width="512" height="512" rx="112" fill="#b0154f" />
          <circle cx="256" cy="256" r="150" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="28" />
          <path d="M256 106 A150 150 0 0 1 406 256" fill="none" stroke="#f26a1b" strokeWidth="28" strokeLinecap="round" />
          <circle cx="256" cy="106" r="40" fill="#ffc21a" />
        </svg>
        <h1>Pasanaco</h1>
        <p className="hint" style={{ fontSize: 16 }}>Entrá con el código que te pasaron por WhatsApp.</p>
        <form onSubmit={e => { e.preventDefault(); onJoin(c) }}>
          <label htmlFor="jCode">Código del pasanaco</label>
          <input id="jCode" value={c} onChange={e => setC(e.target.value.toUpperCase())} placeholder="PASANACO1" autoCapitalize="characters" />
          {err && <div className="err">{err}</div>}
          <button className="btn" type="submit">Entrar</button>
        </form>
        <button className="btn alt" onClick={onCreate}>Crear un pasanaco nuevo</button>
      </div>
    </>
  )
}

function Mas({ st, code, me, isAdmin, busy, toast, call, onPin, onLogoutAdmin, onChangeMe, onLeave, onCreate }) {
  const [pinIn, setPinIn] = useState('')
  const [alias, setAlias] = useState(st.alias)
  const [newPin, setNewPin] = useState('')
  const link = `${location.origin}/?c=${encodeURIComponent(code)}`

  const [myAlias, setMyAlias] = useState(me.alias || '')
  useEffect(() => { setAlias(st.alias) }, [st.alias])
  useEffect(() => { setMyAlias(me.alias || '') }, [me.alias])

  async function enterAdmin(e) {
    e.preventDefault()
    const ok = await call('check_pin', { p_pin: pinIn })
    if (ok === true) { onPin(pinIn); setPinIn(''); toast('Entraste como administradora') }
    else toast('PIN incorrecto')
  }

  async function share() {
    const text = `Sumate al ${st.name}: ${link}`
    if (await copy(text)) toast('Link copiado. Pegalo en el grupo de WhatsApp.')
    else toast(link)
  }

  return (
    <div className="screen">
      <h2>Compartir</h2>
      <p className="hint">Código para entrar</p>
      <div className="code">{code}</div>
      <button className="btn" onClick={share}>Copiar link para WhatsApp</button>
      <a className="btn alt" href={`https://wa.me/?text=${encodeURIComponent(`Sumate al ${st.name}: ${link}`)}`} target="_blank" rel="noopener noreferrer">Mandar por WhatsApp</a>

      <div className="section">
        <h2>Vos</h2>
        <p className="hint">Estás como <b>{me.name}</b> en este celular.</p>
        <label htmlFor="mMyAlias">Tu alias para cobrar</label>
        <p className="hint">Lau te transfiere el pozo a este alias cuando te toque.</p>
        <div className="addrow">
          <input id="mMyAlias" value={myAlias} onChange={e => setMyAlias(e.target.value)} placeholder="tu.alias.mp" autoCapitalize="none" />
          <button className="btn small" disabled={busy || myAlias.trim() === (me.alias || '')}
            onClick={() => call('set_member_alias', { p_member: me.id, p_alias: myAlias }, 'Alias guardado')}>Guardar</button>
        </div>
        <button className="btn alt" onClick={onChangeMe}>No soy {me.name}</button>
      </div>

      <div className="section">
        <h2>Administradora</h2>
        {!isAdmin ? (
          <form onSubmit={enterAdmin}>
            <p className="hint">Para Lau: con el PIN confirmás pagos, pasás el turno y cambiás el alias.</p>
            <label htmlFor="mPin">PIN</label>
            <input id="mPin" type="password" inputMode="numeric" value={pinIn} onChange={e => setPinIn(e.target.value.replace(/\D/g, ''))} />
            <button className="btn" type="submit" disabled={busy || pinIn.length < 4}>Entrar como administradora</button>
          </form>
        ) : (
          <>
            <label htmlFor="mAlias">Alias donde se transfiere</label>
            <div className="addrow">
              <input id="mAlias" value={alias} onChange={e => setAlias(e.target.value)} placeholder="alias.de.lau" />
              <button className="btn small" disabled={busy || alias.trim() === st.alias}
                onClick={() => call('set_alias', { p_pin: store.get('pz_pin_' + code) || '', p_alias: alias }, 'Alias guardado')}>Guardar</button>
            </div>
            <label htmlFor="mNew">Cambiar PIN</label>
            <div className="addrow">
              <input id="mNew" type="password" inputMode="numeric" value={newPin} onChange={e => setNewPin(e.target.value.replace(/\D/g, ''))} placeholder="PIN nuevo" />
              <button className="btn small" disabled={busy || newPin.length < 4}
                onClick={async () => {
                  const cur = store.get('pz_pin_' + code) || ''
                  const ok = await call('change_pin', { p_pin: cur, p_new: newPin }, 'PIN cambiado')
                  if (ok) { onPin(newPin); setNewPin('') }
                }}>Cambiar</button>
            </div>
            <button className="btn alt" onClick={onLogoutAdmin}>Salir del modo administradora</button>
          </>
        )}
      </div>

      <div className="section">
        <h2>Otros pasanacos</h2>
        <button className="btn" onClick={onCreate}>Crear un pasanaco nuevo</button>
        <button className="btn alt" onClick={onLeave}>Entrar con otro código</button>
      </div>
    </div>
  )
}
