# ONE SPACE — Personal Space Beta

A responsive Next.js application built from the ONE SPACE prototype. This first deployable release focuses on real account authentication and private file uploads.

## Included in this release
- Email/password sign-up and sign-in using Supabase Auth
- Email confirmation callback
- Personal dashboard
- Private file uploads (up to 50 MB per file by default)
- Search and filter uploaded files
- Download links that expire after 60 seconds
- Delete files
- Gallery filter for image files
- Per-user database and storage security policies

## Not live yet
Work Space, connected messaging apps, ONE AI, vaults, automated backups, employee management and integrations are retained as roadmap items. The prototype used sample data for many of these screens; this beta does not pretend those integrations are live.

## 1. Create Supabase project
1. Create a project at https://supabase.com.
2. Open **Project Settings → API**.
3. Copy the Project URL and `publishable` key.
4. Open **SQL Editor**, paste `supabase/schema.sql`, and run it.
5. In **Authentication → URL Configuration**, set the Site URL to your deployed URL (for local development use `http://localhost:3000`) and add redirect URL `http://localhost:3000/auth/callback` plus your production `/auth/callback` URL.

## 2. Configure locally
```bash
npm install
cp .env.example .env.local
```
Put your Supabase project URL and publishable key in `.env.local`.

## 3. Run
```bash
npm run dev
```
Open http://localhost:3000.

## 4. Deploy on Vercel
1. Push this project to a GitHub repository.
2. In Vercel choose **Add New → Project** and import the repository.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel Environment Variables.
4. Deploy.
5. Add your Vercel production URL and `${YOUR_DOMAIN}/auth/callback` to Supabase Authentication URL Configuration.

## Security notes
- Never put a Supabase `secret` key in browser code or in `NEXT_PUBLIC_*`.
- The storage bucket is private. Files are stored under a folder named with the authenticated user's UUID.
- Database Row Level Security and Storage policies enforce user ownership.
- Signed download URLs expire after 60 seconds.
- This beta is not a substitute for a security audit before storing highly sensitive documents.

## Roadmap
1. Work Space: organizations, teams, projects, roles and audit events.
2. ONE AI: permission-aware search and approved actions.
3. ONE GUARD: stronger account controls, session management and security event history.
4. Inbox integrations: official provider APIs and OAuth consent.
5. Vaults and backup: encryption/key management and restore workflows.

## Personal Space productivity tools

The dashboard includes real, account-scoped **Tasks**, **Notes**, and **Reminders** in addition to private file uploads and the image gallery. Entries are persisted in `public.personal_entries` with Row Level Security enforcing per-user ownership. Tasks can be marked complete; notes, tasks and reminders can be edited or deleted.

For an existing Supabase project, run the new `personal_entries` SQL section in `supabase/schema.sql` (or apply the matching migration) before deploying this version.

 
## ONE CONNECT foundation

The integration hub is available at `/dashboard/connections`, the Unified Inbox at `/dashboard/inbox`, and provider-specific panels at `/dashboard/apps/<provider>`. The first foundation release includes the provider catalogue, capability notes, account registry, normalized inbox schema and read-only UI. It intentionally does not show fake connected accounts or sample messages.

Run `supabase/one_connect_schema.sql` against the existing Supabase project to create the integration registry and normalized inbox tables. The matching schema is also documented in `supabase/schema.sql`. The browser can only read rows belonging to the signed-in user; trusted server-side workers will own writes.

See [ONE CONNECT architecture](docs/one-connect-architecture.md) for the OAuth broker, token vault, provider adapters, webhook/sync worker, permissions and rollout plan. Provider client secrets and tokens must remain server-side. OAuth connections are not active until each provider's developer app, callback URL, requested scopes and review requirements are configured.
