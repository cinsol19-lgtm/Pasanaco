# Pasanaco

App para manejar el pasanaco: quién pagó, a quién le toca cobrar y cuánto falta.
Hecha con React + Vite + Supabase, se publica en Vercel y se instala en el celular como app (PWA).

Ya viene cargado **PASANACO 1** (código `PASANACO1`):

| Turno | Fecha  | Cobra       |
|------:|--------|-------------|
| 1     | 5 dic  | Juan ✓      |
| 2     | 20 dic | Cinthia ✓   |
| 3     | 5 ene  | Egidio      |
| 4     | 20 ene | Gonza       |
| 5     | 5 feb  | Fede y Lau  |
| 6     | 20 feb | Florentina  |

Cuota $100.000 · pozo $600.000 · se transfiere al alias de Lau.

## 1. Supabase

1. Creá un proyecto en https://supabase.com.
2. Abrí `supabase/schema.sql` y cambiá el PIN `'1234'` (sección del final) por el que quiera Lau.
   - Si el 20/12 todavía no se le pagó a Cinthia, cambiá `current_turn` de `2` a `1` y borrá `(v, 1, '2026-12-20')`.
3. En Supabase > **SQL Editor**, pegá todo el archivo y tocá **Run**.
4. En **Project Settings > API** copiá la *Project URL* y la *anon public key*.

## 2. Probar en tu compu

```bash
cp .env.example .env      # y pegá la URL y la anon key
npm install
npm run dev
```

## 3. Publicar en Vercel

1. Subí la carpeta a un repo de GitHub.
2. En https://vercel.com > **Add New Project**, importá el repo (Vercel detecta Vite solo).
3. En **Environment Variables** agregá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
4. **Deploy**.

## 4. Pasarla al grupo

- Mandá por WhatsApp: `https://TU-APP.vercel.app/?c=PASANACO1`
- Cada uno elige su nombre la primera vez.
- Para instalarla: en el celular, menú del navegador > **Agregar a pantalla de inicio**.
- Lau entra en **Más > Administradora** con el PIN y carga el alias.

## Cómo funciona

- **Ronda**: círculo con todos, a quién le toca, días que faltan y quiénes pagaron.
- **Pagar**: copiar alias de Lau → abrir Mercado Pago → "Ya pagué".
- **Pagos**: Lau ve quién pagó, puede corregir y, cuando están todos, toca "Ya le pasé el pozo a…" y pasa al turno siguiente.
- **Turnos**: el orden con fechas. Lau puede intercambiar dos turnos que todavía no cobraron.
- **Más**: compartir el link, cambiar quién sos, modo administradora (alias y PIN), crear un pasanaco nuevo con ruleta o en el orden cargado.

La app se actualiza sola cada 15 segundos.

## Seguridad

- Las tablas están cerradas: la app solo usa funciones de la base.
- Con el código cualquiera puede ver el pasanaco y avisar "Ya pagué". Confirmar pagos, pasar el turno, cambiar el orden o el alias pide el PIN.
- No compartas el código fuera del grupo y usá un PIN que no sea fácil de adivinar.
