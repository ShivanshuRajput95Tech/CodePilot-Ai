-- Migration 005: Indexes for server-side history search and filtering.
create index if not exists reviews_user_language_idx on public.reviews(user_id, language, created_at desc);
create index if not exists reviews_user_score_idx on public.reviews(user_id, overall_score, created_at desc);
create index if not exists reviews_project_idx on public.reviews(project_id, created_at desc);
