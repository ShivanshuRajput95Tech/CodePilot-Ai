-- Run this file in Supabase SQL Editor.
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

create index if not exists reviews_user_created_idx on public.reviews(user_id, created_at desc);
create index if not exists findings_review_idx on public.review_findings(review_id);

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.reviews enable row level security;
alter table public.review_findings enable row level security;

create policy "Users can read own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users can read own projects" on public.projects for select using (auth.uid() = user_id);
create policy "Users can insert own projects" on public.projects for insert with check (auth.uid() = user_id);
create policy "Users can manage own projects" on public.projects for delete using (auth.uid() = user_id);
create policy "Users can read own reviews" on public.reviews for select using (auth.uid() = user_id);
create policy "Users can delete own reviews" on public.reviews for delete using (auth.uid() = user_id);
create policy "Users can read own findings" on public.review_findings for select using (auth.uid() = user_id);
create policy "Users can delete own findings" on public.review_findings for delete using (auth.uid() = user_id);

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

-- Safe migration for databases created with an earlier schema version.
alter table public.reviews add column if not exists project_files jsonb not null default '[]'::jsonb;
