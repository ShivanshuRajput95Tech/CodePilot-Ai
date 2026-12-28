-- Migration 004: Per-file metrics for multi-file project reviews.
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

create index if not exists review_file_metrics_review_idx on public.review_file_metrics(review_id);
alter table public.review_file_metrics enable row level security;

drop policy if exists "Users can read own file metrics" on public.review_file_metrics;
drop policy if exists "Users can insert own file metrics" on public.review_file_metrics;
drop policy if exists "Users can delete own file metrics" on public.review_file_metrics;

create policy "Users can read own file metrics" on public.review_file_metrics
  for select using (auth.uid() = user_id);
create policy "Users can insert own file metrics" on public.review_file_metrics
  for insert with check (auth.uid() = user_id);
create policy "Users can delete own file metrics" on public.review_file_metrics
  for delete using (auth.uid() = user_id);
