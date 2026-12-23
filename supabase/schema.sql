-- =====================================================================
-- PASANACO · esquema para Supabase
-- Pegá todo este archivo en Supabase > SQL Editor y tocá "Run".
-- ANTES de correrlo, cambiá el PIN '1234' de la sección del final
-- (es el PIN de administradora que va a usar Lau).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Tablas ----------
create table if not exists public.pasanacos (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (length(trim(name)) > 0),
  cuota          integer not null check (cuota > 0),
  alias          text not null default '',
  schedule       text not null default '5y20' check (schedule in ('5y20', 'dias')),
  every_days     integer not null default 15 check (every_days > 0),
  start_date     date not null,
  current_turn   integer not null default 0,
  code           text not null unique,
  admin_pin_hash text not null,
  created_at     timestamptz not null default now()
);

create table if not exists public.members (
  id          uuid primary key default gen_random_uuid(),
  pasanaco_id uuid not null references public.pasanacos(id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  turn_order  integer not null,
  constraint members_turn_uniq unique (pasanaco_id, turn_order) deferrable initially deferred
);

create table if not exists public.payments (
  pasanaco_id uuid not null references public.pasanacos(id) on delete cascade,
  member_id   uuid not null references public.members(id) on delete cascade,
  turn        integer not null,
  paid_at     timestamptz not null default now(),
  primary key (member_id, turn)
);

create table if not exists public.payouts (
  pasanaco_id uuid not null references public.pasanacos(id) on delete cascade,
  turn        integer not null,
  done_at     timestamptz not null default now(),
  primary key (pasanaco_id, turn)
);

-- Nadie lee ni escribe las tablas directo: todo pasa por las funciones de abajo.
alter table public.pasanacos enable row level security;
alter table public.members   enable row level security;
alter table public.payments  enable row level security;
alter table public.payouts   enable row level security;
revoke all on public.pasanacos, public.members, public.payments, public.payouts from anon, authenticated;

-- ---------- Funciones ----------

-- Verifica el PIN de administradora y devuelve el id del pasanaco
create or replace function public._admin(p_code text, p_pin text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v uuid;
begin
  select id into v from pasanacos
   where code = upper(trim(p_code))
     and admin_pin_hash = crypt(coalesce(p_pin, ''), admin_pin_hash);
  if v is null then raise exception 'PIN incorrecto'; end if;
  return v;
end $$;

-- Estado completo del pasanaco (lo que ve la app)
create or replace function public.get_state(p_code text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare v uuid; r json;
begin
  select id into v from pasanacos where code = upper(trim(p_code));
  if v is null then raise exception 'No encontramos un pasanaco con ese código'; end if;
  select json_build_object(
    'id', p.id, 'name', p.name, 'cuota', p.cuota, 'alias', p.alias,
    'schedule', p.schedule, 'every_days', p.every_days, 'start_date', p.start_date,
    'current_turn', p.current_turn, 'code', p.code,
    'members', (select coalesce(json_agg(json_build_object('id', m.id, 'name', m.name, 'turn_order', m.turn_order)
                 order by m.turn_order), '[]'::json) from members m where m.pasanaco_id = v),
    'payments', (select coalesce(json_agg(json_build_object('member_id', x.member_id, 'paid_at', x.paid_at)), '[]'::json)
                 from payments x where x.pasanaco_id = v and x.turn = p.current_turn),
    'payouts', (select coalesce(json_agg(json_build_object('turn', o.turn, 'done_at', o.done_at) order by o.turn), '[]'::json)
                 from payouts o where o.pasanaco_id = v)
  ) into r from pasanacos p where p.id = v;
  return r;
end $$;

-- ¿El PIN es correcto?
create or replace function public.check_pin(p_code text, p_pin text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  perform _admin(p_code, p_pin);
  return true;
exception when others then
  return false;
end $$;

-- Un miembro avisa "Ya pagué" en el turno actual
create or replace function public.mark_paid(p_code text, p_member uuid)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v uuid; t int;
begin
  select id, current_turn into v, t from pasanacos where code = upper(trim(p_code));
  if v is null then raise exception 'No encontramos un pasanaco con ese código'; end if;
  if not exists (select 1 from members where id = p_member and pasanaco_id = v) then
    raise exception 'Miembro no encontrado';
  end if;
  if t >= (select count(*) from members where pasanaco_id = v) then
    raise exception 'La ronda ya terminó';
  end if;
  insert into payments (pasanaco_id, member_id, turn) values (v, p_member, t)
  on conflict do nothing;
end $$;

-- La administradora marca o desmarca el pago de cualquiera
create or replace function public.admin_set_paid(p_code text, p_pin text, p_member uuid, p_paid boolean)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v uuid; t int;
begin
  v := _admin(p_code, p_pin);
  if p_paid then
    perform mark_paid(p_code, p_member);
  else
    select current_turn into t from pasanacos where id = v;
    delete from payments where pasanaco_id = v and member_id = p_member and turn = t;
  end if;
end $$;

-- La administradora confirma que le pasó el pozo a quien cobra, y pasa al turno siguiente
create or replace function public.confirm_payout(p_code text, p_pin text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v uuid; t int; n int; paid int;
begin
  v := _admin(p_code, p_pin);
  select current_turn into t from pasanacos where id = v for update;
  select count(*) into n from members where pasanaco_id = v;
  if t >= n then raise exception 'La ronda ya terminó'; end if;
  select count(*) into paid from payments where pasanaco_id = v and turn = t;
  if paid < n then raise exception 'Faltan % pagos', n - paid; end if;
  insert into payouts (pasanaco_id, turn) values (v, t) on conflict do nothing;
  update pasanacos set current_turn = t + 1 where id = v;
end $$;

-- Intercambiar dos turnos que todavía no cobraron
create or replace function public.swap_turns(p_code text, p_pin text, p_a uuid, p_b uuid)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v uuid; t int; oa int; ob int;
begin
  v := _admin(p_code, p_pin);
  select current_turn into t from pasanacos where id = v;
  select turn_order into oa from members where id = p_a and pasanaco_id = v;
  select turn_order into ob from members where id = p_b and pasanaco_id = v;
  if oa is null or ob is null then raise exception 'Miembro no encontrado'; end if;
  if oa < t or ob < t then raise exception 'Solo se pueden cambiar turnos que todavía no cobraron'; end if;
  update members set turn_order = case when id = p_a then ob else oa end where id in (p_a, p_b);
end $$;

-- Cambiar el alias donde se transfiere
create or replace function public.set_alias(p_code text, p_pin text, p_alias text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v uuid;
begin
  v := _admin(p_code, p_pin);
  update pasanacos set alias = trim(coalesce(p_alias, '')) where id = v;
end $$;

-- Cambiar el PIN de administradora
create or replace function public.change_pin(p_code text, p_pin text, p_new text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v uuid;
begin
  v := _admin(p_code, p_pin);
  if length(coalesce(p_new, '')) < 4 then raise exception 'El PIN tiene que tener al menos 4 números'; end if;
  update pasanacos set admin_pin_hash = crypt(p_new, gen_salt('bf')) where id = v;
end $$;

-- Crear un pasanaco nuevo (los miembros llegan ya ordenados, por ruleta o como se cargaron)
create or replace function public.create_pasanaco(
  p_name text, p_cuota integer, p_alias text, p_schedule text, p_every integer,
  p_start date, p_pin text, p_members text[])
returns text language plpgsql security definer set search_path = public, extensions as $$
declare v uuid; c text; i int;
begin
  if coalesce(array_length(p_members, 1), 0) < 2 then raise exception 'Necesitás al menos 2 miembros'; end if;
  if array_length(p_members, 1) > 30 then raise exception 'Máximo 30 miembros'; end if;
  if length(coalesce(p_pin, '')) < 4 then raise exception 'El PIN tiene que tener al menos 4 números'; end if;
  loop
    c := upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6));
    exit when not exists (select 1 from pasanacos where code = c);
  end loop;
  insert into pasanacos (name, cuota, alias, schedule, every_days, start_date, code, admin_pin_hash)
  values (trim(p_name), p_cuota, trim(coalesce(p_alias, '')), p_schedule, coalesce(p_every, 15),
          p_start, c, crypt(p_pin, gen_salt('bf')))
  returning id into v;
  for i in 1 .. array_length(p_members, 1) loop
    insert into members (pasanaco_id, name, turn_order) values (v, trim(p_members[i]), i - 1);
  end loop;
  return c;
end $$;

-- Permisos: la app (anon) solo puede usar estas funciones
revoke execute on function public._admin(text, text) from public, anon, authenticated;
grant execute on function public.get_state(text) to anon, authenticated;
grant execute on function public.check_pin(text, text) to anon, authenticated;
grant execute on function public.mark_paid(text, uuid) to anon, authenticated;
grant execute on function public.admin_set_paid(text, text, uuid, boolean) to anon, authenticated;
grant execute on function public.confirm_payout(text, text) to anon, authenticated;
grant execute on function public.swap_turns(text, text, uuid, uuid) to anon, authenticated;
grant execute on function public.set_alias(text, text, text) to anon, authenticated;
grant execute on function public.change_pin(text, text, text) to anon, authenticated;
grant execute on function public.create_pasanaco(text, integer, text, text, integer, date, text, text[]) to anon, authenticated;

-- ---------- Datos de PASANACO 1 ----------
-- Código para entrar: PASANACO1
-- Cambiá '1234' por el PIN que quiera Lau antes de correr.
-- Si el 20/12 todavía no se le pagó a Cinthia, cambiá current_turn a 1
-- y borrá la fila del turno 1 en payouts.
do $$
declare v uuid;
begin
  if exists (select 1 from public.pasanacos where code = 'PASANACO1') then return; end if;
  insert into public.pasanacos (name, cuota, alias, schedule, every_days, start_date, current_turn, code, admin_pin_hash)
  values ('PASANACO 1', 100000, 'tasa.mesa.plato.mp', '5y20', 15, '2026-12-05', 2, 'PASANACO1',
          extensions.crypt('1234', extensions.gen_salt('bf')))
  returning id into v;
  insert into public.members (pasanaco_id, name, turn_order)
  select v, n, o - 1
    from unnest(array['Juan', 'Cinthia', 'Egidio', 'Gonza', 'Fede y Lau', 'Florentina']) with ordinality as t(n, o);
  insert into public.payouts (pasanaco_id, turn, done_at)
  values (v, 0, '2026-12-05'), (v, 1, '2026-12-20');
end $$;
