-- Migration 001: Project workspace persistence.
-- Extends projects and stores per-file snapshots used by project reviews.
alter table public.projects
  add column if not exists description text,
  add column if not exists default_language text,
  add column if not exists file_count integer not null default 0,
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  language text not null,
  content text not null,
  char_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, file_name)
);

create index if not exists project_files_project_idx on public.project_files(project_id);
alter table public.project_files enable row level security;

drop policy if exists "Users can read own project files" on public.project_files;
drop policy if exists "Users can insert own project files" on public.project_files;
drop policy if exists "Users can update own project files" on public.project_files;
drop policy if exists "Users can delete own project files" on public.project_files;

create policy "Users can read own project files" on public.project_files
  for select using (auth.uid() = user_id);
create policy "Users can insert own project files" on public.project_files
  for insert with check (auth.uid() = user_id);
create policy "Users can update own project files" on public.project_files
  for update using (auth.uid() = user_id);
create policy "Users can delete own project files" on public.project_files
  for delete using (auth.uid() = user_id);
