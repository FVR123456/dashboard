-- =============================================================================
-- Notas rapidas por proyecto (con fotos). Ejecutalo en el SQL Editor DESPUES de
-- schema.sql y limits.sql. Es idempotente: puedes correrlo varias veces.
-- =============================================================================

do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.projects'::regclass and conname = 'projects_id_user_id_key'
  ) then
    alter table public.projects add constraint projects_id_user_id_key unique (id, user_id);
  end if;
end $$;

create table if not exists public.notes (
  id          text primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  project_id  text,
  text        text not null default '',
  images      text[] not null default '{}',
  pinned      boolean not null default false,
  archived    boolean not null default false,
  color       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- set null (project_id): al borrar el proyecto la nota queda "sin proyecto" (PG15+)
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete set null (project_id)
);

alter table public.notes add column if not exists archived boolean not null default false;
alter table public.notes add column if not exists color text;

create index if not exists notes_user_idx on public.notes (user_id);

alter table public.notes drop constraint if exists notes_len;
alter table public.notes add constraint notes_len check (
  char_length(id) <= 64 and char_length(text) <= 5000 and cardinality(images) <= 6
);

alter table public.notes enable row level security;
drop policy if exists "notes son del dueño" on public.notes;
create policy "notes son del dueño" on public.notes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Cuota: reutiliza el trigger de limits.sql (tablas no listadas => 1000 filas).
drop trigger if exists notes_quota on public.notes;
create trigger notes_quota
  before insert on public.notes
  for each row execute function public.enforce_row_quota();

-- =============================================================================
-- Fotos: bucket privado. Cada usuario solo toca su carpeta "<user_id>/...".
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('note-images', 'note-images', false, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

drop policy if exists "note-images del dueño" on storage.objects;
create policy "note-images del dueño" on storage.objects
  for all to authenticated
  using (bucket_id = 'note-images' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'note-images' and (storage.foldername(name))[1] = auth.uid()::text);
