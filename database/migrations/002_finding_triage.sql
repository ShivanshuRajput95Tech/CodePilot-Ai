-- Migration 002: Finding triage workflow.
alter table public.review_findings
  add column if not exists status text not null default 'open'
    check (status in ('open','accepted','dismissed','resolved')),
  add column if not exists resolution_note text,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists findings_review_status_idx on public.review_findings(review_id, status);
