-- Migration 006: Review tags and review comments/discussion.
alter table public.reviews
  add column if not exists tags text[] not null default '{}'::text[];

create index if not exists reviews_tags_gin_idx on public.reviews using gin (tags);

create table if not exists public.review_comments (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists review_comments_review_idx on public.review_comments(review_id, created_at);
alter table public.review_comments enable row level security;

drop policy if exists "Users can read own comments" on public.review_comments;
drop policy if exists "Users can insert own comments" on public.review_comments;
drop policy if exists "Users can delete own comments" on public.review_comments;

create policy "Users can read own comments" on public.review_comments
  for select using (auth.uid() = user_id);
create policy "Users can insert own comments" on public.review_comments
  for insert with check (auth.uid() = user_id);
create policy "Users can delete own comments" on public.review_comments
  for delete using (auth.uid() = user_id);
