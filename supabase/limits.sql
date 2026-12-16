-- =============================================================================
-- Dashboard Personal - topes para que el plan gratis de Supabase no se desborde
-- Ejecutalo en el SQL Editor DESPUES de schema.sql. Es idempotente.
--
-- Cubre las tres formas realistas de reventar el limite:
--   1. Textos enormes en un campo suelto      -> CHECK de longitud
--   2. Una cuenta creando filas sin freno     -> cuota por usuario
--   3. Registros masivos de bots              -> lista blanca opcional (al final)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Longitudes maximas. Sin esto, un solo campo puede guardar megabytes.
-- -----------------------------------------------------------------------------

alter table public.tasks     drop constraint if exists tasks_id_len;
alter table public.tasks     drop constraint if exists tasks_title_len;
alter table public.tasks     drop constraint if exists tasks_notes_len;
alter table public.tasks     drop constraint if exists tasks_tags_len;
alter table public.tasks     drop constraint if exists tasks_recurrence_size;
alter table public.projects  drop constraint if exists projects_id_len;
alter table public.projects  drop constraint if exists projects_name_len;
alter table public.projects  drop constraint if exists projects_color_len;
alter table public.resources drop constraint if exists resources_id_len;
alter table public.resources drop constraint if exists resources_text_len;

-- Postgres no admite subconsultas dentro de un CHECK, asi que la longitud de la
-- etiqueta mas larga se calcula en una funcion IMMUTABLE, que si esta permitida.
create or replace function public.max_tag_len(tags text[])
returns integer
language sql
immutable
strict
as $$ select coalesce(max(char_length(t)), 0) from unnest(tags) as t $$;

alter table public.tasks
  add constraint tasks_id_len          check (char_length(id) <= 64),
  add constraint tasks_title_len       check (char_length(title) <= 300),
  add constraint tasks_notes_len       check (char_length(notes) <= 10000),
  add constraint tasks_tags_len        check (
    cardinality(tags) <= 20 and public.max_tag_len(tags) <= 40
  ),
  add constraint tasks_recurrence_size check (
    recurrence is null or pg_column_size(recurrence) <= 1024
  );

alter table public.projects
  add constraint projects_id_len    check (char_length(id) <= 64),
  add constraint projects_name_len  check (char_length(name) <= 80),
  add constraint projects_color_len check (char_length(color) <= 32);

alter table public.resources
  add constraint resources_id_len   check (char_length(id) <= 64),
  add constraint resources_text_len check (
    char_length(title) <= 200
    and char_length(url) <= 2000
    and char_length(workspace) <= 120
    and char_length(notes) <= 10000
  );

-- -----------------------------------------------------------------------------
-- 2. Cuota de filas por usuario.
--
-- Con estos topes, una cuenta llena como mucho unos pocos MB. Con 500 MB de
-- base de datos caben del orden de cientos de usuarios activos de verdad.
--
-- Nota: la app hace UPSERT constantemente, y en Postgres el trigger BEFORE
-- INSERT se dispara aunque la fila acabe siendo un UPDATE. Por eso lo primero
-- que hace es dejar pasar las filas que ya existen: si no, al llegar al tope
-- dejarias de poder editar lo que ya tienes.
-- -----------------------------------------------------------------------------

create or replace function public.enforce_row_quota()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  max_rows     integer;
  used_rows    integer;
  already_here boolean;
begin
  execute format('select exists (select 1 from public.%I where id = $1 and user_id = $2)', tg_table_name)
    into already_here using new.id, new.user_id;
  if already_here then
    return new;  -- es un upsert sobre una fila existente del mismo usuario: no consume cuota
  end if;

  max_rows := case tg_table_name
                when 'tasks'     then 5000
                when 'projects'  then 100
                when 'resources' then 300
                else 1000
              end;

  -- Serializa la comprobacion por tabla y usuario para evitar condiciones de carrera
  -- de tipo count-then-insert entre transacciones concurrentes
  perform pg_advisory_xact_lock(hashtext(tg_table_name), hashtext(new.user_id::text));

  execute format('select count(*) from public.%I where user_id = $1', tg_table_name)
    into used_rows using new.user_id;

  if used_rows >= max_rows then
    raise exception 'Alcanzaste el limite de % elementos en %', max_rows, tg_table_name
      using errcode = 'check_violation',
            hint = 'Borra lo que ya no uses o exporta y archiva desde Ajustes.';
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_row_quota() from anon, authenticated, public;

drop trigger if exists tasks_quota     on public.tasks;
drop trigger if exists projects_quota  on public.projects;
drop trigger if exists resources_quota on public.resources;

create trigger tasks_quota
  before insert on public.tasks
  for each row execute function public.enforce_row_quota();

create trigger projects_quota
  before insert on public.projects
  for each row execute function public.enforce_row_quota();

create trigger resources_quota
  before insert on public.resources
  for each row execute function public.enforce_row_quota();

-- -----------------------------------------------------------------------------
-- 3. Panel de consumo. Consultalo de vez en cuando desde el SQL Editor.
-- -----------------------------------------------------------------------------

create or replace view public.v_uso_por_usuario as
select
  u.id                                                        as user_id,
  u.email,
  u.created_at                                                as alta,
  u.last_sign_in_at                                           as ultimo_acceso,
  (select count(*) from public.tasks     t where t.user_id = u.id) as tareas,
  (select count(*) from public.projects  p where p.user_id = u.id) as proyectos,
  (select count(*) from public.resources r where r.user_id = u.id) as accesos
from auth.users u
order by u.created_at desc;

-- Vista de uso interno administrativo: revocar acceso a roles de la API publica
revoke all on public.v_uso_por_usuario from anon, authenticated, public;

-- Tamaño total ocupado por las tablas de la app:
--   select pg_size_pretty(
--     pg_total_relation_size('public.tasks')
--     + pg_total_relation_size('public.projects')
--     + pg_total_relation_size('public.resources')
--   );

-- Cuentas registradas que nunca llegaron a entrar (señal tipica de bots):
--   select count(*) from auth.users where last_sign_in_at is null;

-- =============================================================================
-- 4. OPCIONAL - registro solo por invitacion.
--
-- La proteccion mas fuerte contra un alta masiva de bots. Solo podran crear
-- cuenta los correos que metas en la tabla, o los de los dominios permitidos.
--
-- Descomenta el bloque entero si quieres activarlo. Para volver a abrir el
-- registro: drop trigger solo_invitados on auth.users;
-- =============================================================================

-- create table if not exists public.invitados (
--   email      text primary key,
--   dominio    boolean not null default false,  -- true = permite todo un dominio
--   created_at timestamptz not null default now()
-- );
--
-- alter table public.invitados enable row level security;
-- -- sin politicas: nadie accede desde la app, solo tu desde el panel de Supabase.
--
-- insert into public.invitados (email) values ('tu-correo@ejemplo.com')
--   on conflict do nothing;
-- -- para permitir un dominio entero:
-- -- insert into public.invitados (email, dominio) values ('miempresa.com', true);
--
-- create or replace function public.solo_invitados()
-- returns trigger
-- language plpgsql
-- security definer
-- set search_path = public
-- as $$
-- begin
--   if exists (
--     select 1 from public.invitados
--     where (not dominio and lower(email) = lower(new.email))
--        or (dominio and lower(split_part(new.email, '@', 2)) = lower(email))
--   ) then
--     return new;
--   end if;
--   raise exception 'Este correo no esta invitado';
-- end;
-- $$;
--
-- drop trigger if exists solo_invitados on auth.users;
-- create trigger solo_invitados
--   before insert on auth.users
--   for each row execute function public.solo_invitados();
