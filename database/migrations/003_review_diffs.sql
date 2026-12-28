-- Migration 003: Diff-based fixes and base-code fingerprint.
alter table public.reviews
  add column if not exists fixes jsonb not null default '[]'::jsonb,
  add column if not exists base_code_hash text,
  add column if not exists analysis_meta jsonb not null default '{}'::jsonb;
