-- =============================================================================
-- Dashboard Personal - esquema para Supabase
-- Pegalo completo en el SQL Editor de tu proyecto y ejecutalo una sola vez.
-- Crea las 3 tablas y activa RLS para que cada usuario solo vea sus datos.
-- =============================================================================

create table if not exists public.projects (
  id          text primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  color       text not null default '#1E40AF',
  archived    boolean not null default false,
  position    double precision not null default 0,
  created_at  timestamptz not null default now(),
  constraint  projects_id_user_id_key unique (id, user_id)
);

create table if not exists public.tasks (
  id           text primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  title        text not null,
  notes        text not null default '',
  project_id   text,
  status       text not null default 'todo'
                 check (status in ('backlog', 'todo', 'doing', 'blocked', 'done')),
  priority     text not null default 'medium'
                 check (priority in ('urgent', 'high', 'medium', 'low')),
  tags         text[] not null default '{}',
  due_at       timestamptz,
  completed_at timestamptz,
  position     double precision not null default 0,
  parent_id    text,
  recurrence   jsonb,
  cover_color  text,
  links        jsonb not null default '[]'::jsonb,
  estimate_min integer,
  spent_min    integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete set null
);

create table if not exists public.resources (
  id             text primary key,
  user_id        uuid not null references auth.users (id) on delete cascade,
  kind           text not null default 'link'
                   check (kind in ('report', 'notebook', 'pipeline', 'lakehouse', 'link', 'note')),
  title          text not null,
  url            text not null default '',
  workspace      text not null default '',
  notes          text not null default '',
  pinned         boolean not null default false,
  position       double precision not null default 0,
  last_opened_at timestamptz,
  created_at     timestamptz not null default now()
);

-- Indices para las consultas que hace la app.
create index if not exists tasks_user_idx        on public.tasks (user_id);
create index if not exists tasks_user_status_idx on public.tasks (user_id, status);
create index if not exists tasks_user_done_idx   on public.tasks (user_id, completed_at);
create index if not exists projects_user_idx     on public.projects (user_id);
create index if not exists resources_user_idx    on public.resources (user_id);

-- =============================================================================
-- Row Level Security: cada fila pertenece a un usuario y solo el la ve.
-- =============================================================================

alter table public.projects  enable row level security;
alter table public.tasks     enable row level security;
alter table public.resources enable row level security;

drop policy if exists "projects son del dueño"  on public.projects;
drop policy if exists "tasks son del dueño"     on public.tasks;
drop policy if exists "resources son del dueño" on public.resources;

create policy "projects son del dueño" on public.projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "tasks son del dueño" on public.tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "resources son del dueño" on public.resources
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =============================================================================
-- Vistas de metricas con aislamiento del invocador (security_invoker = true):
-- Respetan automaticamente las politicas RLS del usuario que las invoca.
-- =============================================================================

create or replace view public.v_daily_throughput
with (security_invoker = true) as
select
  user_id,
  date_trunc('day', completed_at)::date as dia,
  count(*)                              as completadas,
  coalesce(sum(spent_min), 0)           as minutos
from public.tasks
where completed_at is not null
group by user_id, date_trunc('day', completed_at)::date;

create or replace view public.v_project_load
with (security_invoker = true) as
select
  t.user_id,
  coalesce(p.name, 'Sin proyecto')                              as proyecto,
  count(*) filter (where t.completed_at is null)                as abiertas,
  count(*) filter (where t.completed_at is not null)            as cerradas,
  coalesce(sum(t.spent_min), 0)                                 as minutos
from public.tasks t
left join public.projects p on p.id = t.project_id and p.user_id = t.user_id
group by t.user_id, coalesce(p.name, 'Sin proyecto');

-- =============================================================================
-- Reemplazo atomico y transaccional de datos del usuario (import_snapshot).
-- Se ejecuta en una sola transaccion: si algo falla, no se pierde ningun dato.
-- =============================================================================

create or replace function public.import_snapshot(
  p_projects jsonb default '[]'::jsonb,
  p_tasks jsonb default '[]'::jsonb,
  p_resources jsonb default '[]'::jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  if p_projects is not null and jsonb_array_length(p_projects) > 100 then
    raise exception 'El snapshot excede el límite de 100 proyectos' using errcode = 'check_violation';
  end if;
  if p_tasks is not null and jsonb_array_length(p_tasks) > 5000 then
    raise exception 'El snapshot excede el límite de 5000 tareas' using errcode = 'check_violation';
  end if;
  if p_resources is not null and jsonb_array_length(p_resources) > 300 then
    raise exception 'El snapshot excede el límite de 300 recursos' using errcode = 'check_violation';
  end if;

  -- 1. Eliminar datos existentes del usuario dentro de la transaccion
  delete from public.tasks where user_id = v_uid;
  delete from public.projects where user_id = v_uid;
  delete from public.resources where user_id = v_uid;

  -- 2. Insertar proyectos
  if p_projects is not null and jsonb_array_length(p_projects) > 0 then
    insert into public.projects (id, user_id, name, color, archived, position, created_at)
    select
      (elem->>'id')::text,
      v_uid,
      coalesce(elem->>'name', ''),
      coalesce(elem->>'color', '#1E40AF'),
      coalesce((elem->>'archived')::boolean, false),
      coalesce((elem->>'position')::double precision, 0),
      coalesce((elem->>'created_at')::timestamptz, now())
    from jsonb_array_elements(p_projects) as elem;
  end if;

  -- 3. Insertar tareas
  if p_tasks is not null and jsonb_array_length(p_tasks) > 0 then
    insert into public.tasks (
      id, user_id, title, notes, project_id, status, priority, tags,
      due_at, completed_at, position, parent_id, recurrence, cover_color, links, estimate_min, spent_min, created_at, updated_at
    )
    select
      (elem->>'id')::text,
      v_uid,
      coalesce(elem->>'title', ''),
      coalesce(elem->>'notes', ''),
      elem->>'project_id',
      coalesce(elem->>'status', 'todo'),
      coalesce(elem->>'priority', 'medium'),
      coalesce(array(select jsonb_array_elements_text(elem->'tags')), '{}'::text[]),
      (elem->>'due_at')::timestamptz,
      (elem->>'completed_at')::timestamptz,
      coalesce((elem->>'position')::double precision, 0),
      elem->>'parent_id',
      elem->'recurrence',
      elem->>'cover_color',
      coalesce(elem->'links', '[]'::jsonb),
      (elem->>'estimate_min')::integer,
      coalesce((elem->>'spent_min')::integer, 0),
      coalesce((elem->>'created_at')::timestamptz, now()),
      coalesce((elem->>'updated_at')::timestamptz, now())
    from jsonb_array_elements(p_tasks) as elem;
  end if;

  -- 4. Insertar recursos
  if p_resources is not null and jsonb_array_length(p_resources) > 0 then
    insert into public.resources (
      id, user_id, kind, title, url, workspace, notes, pinned, position, last_opened_at, created_at
    )
    select
      (elem->>'id')::text,
      v_uid,
      coalesce(elem->>'kind', 'link'),
      coalesce(elem->>'title', ''),
      coalesce(elem->>'url', ''),
      coalesce(elem->>'workspace', ''),
      coalesce(elem->>'notes', ''),
      coalesce((elem->>'pinned')::boolean, false),
      coalesce((elem->>'position')::double precision, 0),
      (elem->>'last_opened_at')::timestamptz,
      coalesce((elem->>'created_at')::timestamptz, now())
    from jsonb_array_elements(p_resources) as elem;
  end if;
end;
$$;

revoke execute on function public.import_snapshot(jsonb, jsonb, jsonb) from anon, public;
grant execute on function public.import_snapshot(jsonb, jsonb, jsonb) to authenticated;

