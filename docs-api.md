# API reference

Base URL during local development: `http://localhost:5000`.

Every endpoint except `/api/health` and `/api/ready` requires:

```http
Authorization: Bearer YOUR_SUPABASE_ACCESS_TOKEN
```

## Health & readiness

- `GET /api/health` — liveness check.
- `GET /api/ready` — reports whether Supabase and Gemini credentials are configured.

## Reviews

### Create a single-file review
`POST /api/reviews`
```json
{
  "code": "function add(a, b) { return a + b; }",
  "language": "javascript",
  "fileName": "example.js",
  "projectId": "optional-uuid"
}
```
Supported languages: `javascript`, `typescript`, `python`, `java`, `cpp`, `c`, `go`, `rust`, `html`, `css`, `sql`. Max 60,000 characters per review. Rate limited per user.

### Create a multi-file project review
`POST /api/reviews/project`
```json
{
  "files": [
    { "fileName": "a.js", "language": "javascript", "code": "..." },
    { "fileName": "b.js", "language": "javascript", "code": "..." }
  ],
  "projectId": "optional-uuid"
}
```
Requires 2–20 files with a combined limit of 60,000 characters. Response includes `fileMetrics` and `dependencyHints`.

### List / search / export history
`GET /api/reviews?q=&language=&scoreBand=high|medium|low&projectId=&cursor=&limit=25&format=json|csv|md`
- Returns `{ items, nextCursor }` for JSON (keyset pagination).
- `format=csv` or `format=md` returns a downloadable report.
- `scoreBand`: `high` (<60), `medium` (60–79), `low` (80+).

### Get one review
`GET /api/reviews/:id` — includes findings, `triage` counts, `fileMetrics`, `fixes`, `fullDiff`, `comments`.

### Export one review
`GET /api/reviews/:id/export?format=csv|md` — downloadable report for a single review.

### Delete a review
`DELETE /api/reviews/:id` — cascades findings, metrics, and comments.

### Compare two reviews
`GET /api/reviews/compare?a=<uuid>&b=<uuid>` — score and finding-count delta.

### Triage findings
- `PATCH /api/reviews/:reviewId/findings/:findingId` with `{ "status": "open|accepted|dismissed|resolved", "note": "..." }`
- `PATCH /api/reviews/:reviewId/findings/bulk` with `{ "findingIds": ["uuid"], "status": "...", "note": "..." }`

### Tags & comments
- `PATCH /api/reviews/:id/tags` with `{ "tags": ["security"] }`
- `GET /api/reviews/:id/comments`, `POST /api/reviews/:id/comments` (`{ "body": "..." }`), `DELETE /api/reviews/:id/comments/:commentId`

## Projects

- `GET /api/projects` — list projects.
- `POST /api/projects` — `{ "projectName", "description", "defaultLanguage", "files" }`
- `GET /api/projects/:id` — project + file list.
- `PATCH /api/projects/:id` — update metadata.
- `DELETE /api/projects/:id` — delete project and files.
- `PUT /api/projects/:id/files` — upsert file snapshots (`{ "files": [...] }`).
- `GET /api/projects/:id/files/:fileName` — load file content.
- `DELETE /api/projects/:id/files/:fileName` — remove a file snapshot.

## Account

- `GET /api/account/export` — download all user data as JSON.
- `DELETE /api/account` — permanently delete the account and cascaded data.

## Common errors

- `400`: invalid request.
- `401`: missing/invalid/expired token.
- `404`: resource not found (or not owned by caller).
- `413`: submitted source exceeds size limit.
- `422`: schema validation failure (includes `details`).
- `429`: rate limit exceeded.
- `503`: server-side Supabase configuration missing.
- `500`: Gemini, Supabase, or another operation failed.

Every response includes an `X-Request-Id` header for support/debugging.

## Review pipeline

1. Express verifies the Supabase access token and validates the request schema.
2. Built-in analyzers (static heuristics, parser-only syntax checks) and optional external analyzers inspect code without executing it.
3. Gemini returns structured review JSON (with retry/fallback to static-only mode).
4. Lightweight complexity estimates and unified diff/fix patches are computed.
5. Review, findings, per-file metrics, and optional project file snapshots are saved under the user ID.
