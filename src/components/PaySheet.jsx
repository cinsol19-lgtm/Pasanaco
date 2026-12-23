import { useState } from 'react'
import { copy, money } from '../lib'

export default function PaySheet({ alias, cuota, receiver, busy, onPaid, onClose, toast }) {
  const [copied, setCopied] = useState(false)

  async function doCopy() {
    if (!alias) { toast('Lau todavía no cargó el alias'); return }
    const ok = await copy(alias)
    if (ok) { setCopied(true); toast(`Alias copiado: ${alias}`) }
    else toast('Mantené apretado el alias para copiarlo')
  }

  return (
    <div className="sheet" onClick={e => e.target === e.currentTarget && onClose()} role="dialog" aria-label="Pagar cuota">
      <div>
        <h2>Pagar mi cuota</h2>
        <p className="hint">Transferí {money(cuota)} a Lau. Lau le pasa el pozo a {receiver}.</p>

        <div className="step">
          <span>1</span>
          <div>
            Copiá el alias de Lau
            <div className="alias">
              <input readOnly value={alias || 'Falta cargar el alias'} aria-label="Alias de Lau" onFocus={e => e.target.select()} />
              <button type="button" className="btn small" onClick={doCopy}>{copied ? 'Copiado' : 'Copiar'}</button>
            </div>
          </div>
        </div>

        <div className="step">
          <span>2</span>
          <div>
            Abrí Mercado Pago y transferí {money(cuota)}
            <a className="btn mp" href="https://www.mercadopago.com.ar/" target="_blank" rel="noopener noreferrer">Abrir Mercado Pago</a>
          </div>
        </div>

        <div className="step">
          <span>3</span>
          <div>
            Cuando transferiste, avisá
            <button type="button" className="btn" disabled={busy} onClick={onPaid}>Ya pagué</button>
          </div>
        </div>

        <button type="button" className="btn alt" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  )
}
