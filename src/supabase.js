import { createClient } from '@supabase/supabase-js'

// Datos del proyecto de Supabase "Pasanaco".
// La publishable key es pública: está pensada para usarse en el navegador.
const url = 'https://ivnvixjlhtgqcxemujxb.supabase.co'
const key = 'sb_publishable_BtfAhYwhb7UqK0TiwjFu8A_eJiS8bcH'

export const configured = true

export const sb = createClient(url, key, { auth: { persistSession: false } })
