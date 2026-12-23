-- =====================================================================
-- PASANACO · actualización: alias de cada miembro + alias de Lau
-- Correlo en Supabase > SQL Editor DESPUÉS de schema.sql.
-- Se puede correr más de una vez sin problema.
-- =====================================================================

-- Cada miembro puede guardar su alias para cobrar
alter table public.members add column if not exists alias text not null default '';

-- Estado completo del pasanaco, ahora con el alias de cada miembro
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
    'members', (select coalesce(json_agg(json_build_object('id', m.id, 'name', m.name, 'turn_order', m.turn_order, 'alias', m.alias)
                 order by m.turn_order), '[]'::json) from members m where m.pasanaco_id = v),
    'payments', (select coalesce(json_agg(json_build_object('member_id', x.member_id, 'paid_at', x.paid_at)), '[]'::json)
                 from payments x where x.pasanaco_id = v and x.turn = p.current_turn),
    'payouts', (select coalesce(json_agg(json_build_object('turn', o.turn, 'done_at', o.done_at) order by o.turn), '[]'::json)
                 from payouts o where o.pasanaco_id = v)
  ) into r from pasanacos p where p.id = v;
  return r;
end $$;

-- Un miembro guarda su propio alias
create or replace function public.set_member_alias(p_code text, p_member uuid, p_alias text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v uuid;
begin
  select id into v from pasanacos where code = upper(trim(p_code));
  if v is null then raise exception 'No encontramos un pasanaco con ese código'; end if;
  if length(trim(coalesce(p_alias, ''))) > 60 then raise exception 'El alias es demasiado largo'; end if;
  update members set alias = trim(coalesce(p_alias, '')) where id = p_member and pasanaco_id = v;
  if not found then raise exception 'Miembro no encontrado'; end if;
end $$;

grant execute on function public.get_state(text) to anon, authenticated;
grant execute on function public.set_member_alias(text, uuid, text) to anon, authenticated;

-- Alias de Lau para PASANACO 1
update public.pasanacos set alias = 'tasa.mesa.plato.mp' where code = 'PASANACO1';
