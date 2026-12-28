# AI Code Review Assistant

A beginner-friendly full-stack internship project based on the supplied requirements. It reviews pasted code and uploaded source files using Google Gemini, adds lightweight static checks, and stores review history in Supabase.

## Stack
- React + Vite + Tailwind CSS + Monaco Editor
- Node.js + Express
- Google Gemini via the official `@google/genai` SDK
- Supabase Auth + PostgreSQL
- Dependency-free static heuristics plus parser-only syntax checks for JavaScript and Python (not a replacement for ESLint/Pylint)

GitHub repository integration is intentionally not included, as requested in the project brief.

## Requirements
- Node.js 22+
- A Supabase project
- A Gemini API key from https://aistudio.google.com/app/apikey

## 1. Configure Supabase
1. Create a Supabase project.
2. Open **SQL Editor** and run `database/schema.sql`.
3. In **Authentication → Providers → Email**, enable email/password.
4. In **Authentication → URL Configuration**, set the Site URL to `http://localhost:5173` during local development and add it to Redirect URLs. Update these values when deploying.
5. Copy the Project URL, Publishable (anon) key, and service role key from Project Settings → API Keys.
6. Keep the service role key private. Never put it in the frontend.

## 2. Configure environment variables
Copy `server/.env.example` to `server/.env` and fill in the values.
Copy `client/.env.example` to `client/.env` and fill in the public Supabase values.

## 3. Install and run
Open two terminals from the project root.

Terminal 1:
```bash
cd server
npm install
npm run dev
```

To run the backend helper tests, use `npm test` from the `server` folder.

Terminal 2:
```bash
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally http://localhost:5173).

## 4. How to use
1. Create an account or sign in.
2. Paste code into the editor or upload a supported source file.
3. Choose the language and click **Review code**.
4. Explore the summary, score, findings, complexity metrics, improved code, and generated documentation.
5. Open **History** to revisit or delete previous reviews.

See [docs-api.md](docs-api.md) for request examples, authentication headers, and error codes.

## API routes
- `GET /api/health` – health check
- `POST /api/reviews` – analyze and save code
- `GET /api/reviews` – list the signed-in user's reviews
- `GET /api/reviews/:id` – get one review and findings
- `DELETE /api/reviews/:id` – delete a review

All review routes require a Supabase access token in `Authorization: Bearer <token>`.

## Security notes
- Gemini API key and Supabase service role key are backend-only.
- Supabase Auth verifies the access token on protected routes.
- Database tables use Row Level Security (RLS).
- The server limits request size and accepted source-file size.
- Static analysis inspects submitted text; it does not execute uploaded code.
- AI findings are suggestions, not a substitute for human security review. Always verify generated fixes.

## Beginner learning path
1. Start with `client/src/App.jsx` to understand the screen.
2. Read `client/src/lib/supabase.js` to see how login works.
3. Read `server/src/middleware/auth.js` to understand protected APIs.
4. Read `server/src/services/gemini.js` to see the Gemini prompt and response parsing.
5. Read `server/src/routes/reviews.js` to follow the full review workflow.
6. Read `database/schema.sql` to understand the data model.

## Troubleshooting
- **Missing Gemini key:** check `GEMINI_API_KEY` in `server/.env`, then restart the server.
- **Supabase error:** confirm URL/keys and that `database/schema.sql` ran successfully.
- **Email confirmation:** depending on Supabase Auth settings, you may need to confirm your email before signing in.
- **Model unavailable:** set `GEMINI_MODEL` in `server/.env` to a model enabled for your Google AI Studio project. The starter default is `gemini-2.5-flash`.

## Additional account features
- Forgot-password email flow using Supabase Auth.
- Password recovery screen for the email link callback.
- Profile name editing using Supabase Auth user metadata.
- Lightweight source-text complexity estimates for cyclomatic complexity, functions, classes, and nonblank lines. These are estimates, not compiler-grade metrics.


## Additional implementation in this version
- Review history can be searched and filtered by programming language and score band.
- Review results include a print-friendly report. Choose **Export report / PDF**, then select **Save as PDF** in your browser's print dialog.
- Static heuristics flag trailing whitespace, long lines, debug output, `eval`, possible hard-coded secrets, possible SQL concatenation, repeated lines, simple unused JS variables, and Python bare `except` clauses. Parser-only checks use Node for JavaScript and Python AST parsing for Python; submitted code is not executed.
- Complexity metrics include cyclomatic, file, and average function-complexity estimates.
- API validation normalizes supported language names and sanitizes submitted file names.
- If saving findings fails after the review row is created, the backend attempts to remove the incomplete review row.

## API request example
`POST /api/reviews` (requires `Authorization: Bearer <supabase-access-token>`)

```json
{
  "code": "function add(a, b) { return a + b; }",
  "language": "javascript",
  "fileName": "example.js"
}
```

The server accepts up to 60,000 characters per review. Static analysis is heuristic and can produce false positives or miss issues. The submitted code is never executed by the static checker.

## Multi-file project review

The editor supports adding 2–20 related source files and reviewing them together. Select **Add project files**, choose source files, then select **Review N files together**. The combined source limit is 60,000 characters. Findings are associated with filenames where possible. The review is a contextual AI/static review, not a full compiler or dependency resolver.

If you already created the database using an older version of `database/schema.sql`, run this migration in the Supabase SQL Editor:

```sql
alter table public.reviews add column if not exists project_files jsonb not null default '[]'::jsonb;
```

For a fresh database, rerun the complete `database/schema.sql` instead.
