# Database Migrations

Run these files in order in the Supabase SQL Editor (or with `database/migrate.js` when `DATABASE_URL` is available).
Every migration is additive and idempotent (`if not exists` / `add column if not exists`), so they are safe to re-run.

| File | Purpose |
|---|---|
| `001_projects.sql` | Project metadata, file snapshots (`project_files`), RLS |
| `002_finding_triage.sql` | Finding `status`, `resolution_note`, `updated_at` |
| `003_review_diffs.sql` | `fixes`, `base_code_hash`, `analysis_meta` on reviews |
| `004_project_review_metrics.sql` | `review_file_metrics` table with RLS |
| `005_review_indexes.sql` | Indexes for search/filter/pagination |
| `006_tags_comments.sql` | `tags` on reviews, `review_comments` table with RLS |

For a brand-new database, `../schema.sql` already includes the complete baseline plus all migrations.
