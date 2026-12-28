# API reference (beginner version)

Base URL during local development: `http://localhost:5000`.

Every `/api/reviews` endpoint requires this header:

```http
Authorization: Bearer YOUR_SUPABASE_ACCESS_TOKEN
```

## Health check

`GET /api/health`

Returns whether the Express server is running. It does not verify Gemini or Supabase credentials.

## Create a review

`POST /api/reviews`

Header: `Content-Type: application/json`

Example body:

```json
{
  "code": "function add(a, b) { return a + b; }",
  "language": "javascript",
  "fileName": "example.js"
}
```

Supported language values: `javascript`, `typescript`, `python`, `java`, `cpp`, `c`, `go`, `rust`, `html`, `css`, `sql`.

The code field is required and may contain up to 60,000 characters. The response contains a saved review and its findings.

## List review history

`GET /api/reviews`

Returns the latest 100 reviews belonging to the signed-in user.

## Get one review

`GET /api/reviews/:id`

Returns one review and its findings. Users cannot read another user's review through this endpoint.

## Delete a review

`DELETE /api/reviews/:id`

Deletes the selected review belonging to the signed-in user. Related findings are removed by the database foreign-key cascade.

## Common errors

- `400`: missing source code or unsupported language.
- `401`: missing, invalid, or expired Supabase access token.
- `413`: submitted source code exceeds the size limit.
- `503`: server-side Supabase configuration is missing.
- `500`: Gemini, Supabase, or another server-side operation failed.

## Review pipeline

1. Express verifies the user's Supabase access token.
2. The backend validates the language and source length.
3. Text-based static checks and parser-only JavaScript/Python syntax checks inspect the code without executing it.
4. Gemini produces an AI review, improved-code suggestion, and documentation.
5. The backend calculates lightweight complexity estimates.
6. The review and findings are saved to Supabase under the authenticated user ID.

Static checks and complexity metrics are heuristics. They are useful learning aids, not full compiler, linter, or security-scanner replacements.
