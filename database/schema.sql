-- Run this file in Supabase SQL Editor. Safe to rerun on existing databases.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_name text not null default 'Untitled review',
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  language text not null,
  file_name text,
  review_type text not null default 'code',
  overall_score integer check (overall_score between 0 and 100),
  summary text,
  complexity jsonb not null default '{}'::jsonb,
  improved_code text,
  documentation text,
  project_files jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.review_findings (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  severity text not null check (severity in ('critical','high','medium','low','info')),
  issue text not null,
  explanation text,
  suggested_fix text,
  file_name text,
  line_number integer,
  category text default 'quality',
  created_at timestamptz not null default now()
);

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

create table if not exists public.review_file_metrics (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  language text not null,
  overall_score integer check (overall_score between 0 and 100),
  complexity jsonb not null default '{}'::jsonb,
  findings_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (review_id, file_name)
);

create table if not exists public.review_comments (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- Additive columns for databases created with an earlier schema version.
alter table public.reviews
  add column if not exists project_files jsonb not null default '[]'::jsonb,
  add column if not exists tags text[] not null default '{}'::text[],
  add column if not exists fixes jsonb not null default '[]'::jsonb,
  add column if not exists base_code_hash text,
  add column if not exists analysis_meta jsonb not null default '{}'::jsonb;

alter table public.review_findings
  add column if not exists status text not null default 'open'
    check (status in ('open','accepted','dismissed','resolved')),
  add column if not exists resolution_note text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.projects
  add column if not exists description text,
  add column if not exists default_language text,
  add column if not exists file_count integer not null default 0,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists reviews_user_created_idx on public.reviews(user_id, created_at desc);
create index if not exists findings_review_idx on public.review_findings(review_id);
create index if not exists project_files_project_idx on public.project_files(project_id);
create index if not exists findings_review_status_idx on public.review_findings(review_id, status);
create index if not exists review_file_metrics_review_idx on public.review_file_metrics(review_id);
create index if not exists review_comments_review_idx on public.review_comments(review_id, created_at);
create index if not exists reviews_user_language_idx on public.reviews(user_id, language, created_at desc);
create index if not exists reviews_user_score_idx on public.reviews(user_id, overall_score, created_at desc);
create index if not exists reviews_project_idx on public.reviews(project_id, created_at desc);
create index if not exists reviews_tags_gin_idx on public.reviews using gin (tags);

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.reviews enable row level security;
alter table public.review_findings enable row level security;
alter table public.project_files enable row level security;
alter table public.review_file_metrics enable row level security;
alter table public.review_comments enable row level security;

-- Drop existing policies first so this script is safe to paste and rerun.
drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can read own projects" on public.projects;
drop policy if exists "Users can insert own projects" on public.projects;
drop policy if exists "Users can manage own projects" on public.projects;
drop policy if exists "Users can read own reviews" on public.reviews;
drop policy if exists "Users can insert own reviews" on public.reviews;
drop policy if exists "Users can update own reviews" on public.reviews;
drop policy if exists "Users can delete own reviews" on public.reviews;
drop policy if exists "Users can read own findings" on public.review_findings;
drop policy if exists "Users can update own findings" on public.review_findings;
drop policy if exists "Users can delete own findings" on public.review_findings;
drop policy if exists "Users can read own project files" on public.project_files;
drop policy if exists "Users can insert own project files" on public.project_files;
drop policy if exists "Users can update own project files" on public.project_files;
drop policy if exists "Users can delete own project files" on public.project_files;
drop policy if exists "Users can read own file metrics" on public.review_file_metrics;
drop policy if exists "Users can insert own file metrics" on public.review_file_metrics;
drop policy if exists "Users can delete own file metrics" on public.review_file_metrics;
drop policy if exists "Users can read own comments" on public.review_comments;
drop policy if exists "Users can insert own comments" on public.review_comments;
drop policy if exists "Users can delete own comments" on public.review_comments;

create policy "Users can read own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users can read own projects" on public.projects for select using (auth.uid() = user_id);
create policy "Users can insert own projects" on public.projects for insert with check (auth.uid() = user_id);
create policy "Users can update own projects" on public.projects for update using (auth.uid() = user_id);
create policy "Users can manage own projects" on public.projects for delete using (auth.uid() = user_id);
create policy "Users can read own reviews" on public.reviews for select using (auth.uid() = user_id);
create policy "Users can insert own reviews" on public.reviews for insert with check (auth.uid() = user_id);
create policy "Users can update own reviews" on public.reviews for update using (auth.uid() = user_id);
create policy "Users can delete own reviews" on public.reviews for delete using (auth.uid() = user_id);
create policy "Users can read own findings" on public.review_findings for select using (auth.uid() = user_id);
create policy "Users can insert own findings" on public.review_findings for insert with check (auth.uid() = user_id);
create policy "Users can update own findings" on public.review_findings for update using (auth.uid() = user_id);
create policy "Users can delete own findings" on public.review_findings for delete using (auth.uid() = user_id);
create policy "Users can read own project files" on public.project_files for select using (auth.uid() = user_id);
create policy "Users can insert own project files" on public.project_files for insert with check (auth.uid() = user_id);
create policy "Users can update own project files" on public.project_files for update using (auth.uid() = user_id);
create policy "Users can delete own project files" on public.project_files for delete using (auth.uid() = user_id);
create policy "Users can read own file metrics" on public.review_file_metrics for select using (auth.uid() = user_id);
create policy "Users can insert own file metrics" on public.review_file_metrics for insert with check (auth.uid() = user_id);
create policy "Users can delete own file metrics" on public.review_file_metrics for delete using (auth.uid() = user_id);
create policy "Users can read own comments" on public.review_comments for select using (auth.uid() = user_id);
create policy "Users can insert own comments" on public.review_comments for insert with check (auth.uid() = user_id);
create policy "Users can delete own comments" on public.review_comments for delete using (auth.uid() = user_id);

-- Create a profile row automatically when a new Auth user signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();
