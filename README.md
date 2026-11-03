# ONE SPACE

ONE SPACE is a multi-space productivity platform built with Next.js, Supabase and Vercel.

## Rebuilt foundations
- Refreshed responsive product shell and redesigned registration/sign-in screens.
- Supabase email confirmation callback supports PKCE codes and token-hash links.
- Resend confirmation, password recovery and password update flows.
- Personal Space: private file upload/download, gallery, tasks, notes and reminders.
- Work Space: organisation workspace, projects, tasks, announcements and attendance.
- ONE CONNECT: provider catalogue, account registry, Unified Inbox and app panels.
- ONE AI: permission-scoped personal search and task quick-command foundation.
- ONE GUARD: account verification status, global sign-out and activity history.

## Environment variables
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and NEXT_PUBLIC_SITE_URL. Keep service-role keys, OAuth secrets and provider tokens server-side only.

## Supabase email setup
Set the Supabase Auth Site URL to https://one-space-smoky.vercel.app and add https://one-space-smoky.vercel.app/auth/callback to Auth > URL Configuration > Redirect URLs. Update both if a custom domain is selected.

## Integrations and AI
Provider panels do not mean an account is connected. Each real connection needs provider credentials, review/approval where required, server-side encrypted token storage and verified webhook/sync workers. Generative AI and voice need a configured AI provider key. Never collect provider passwords or expose secrets in browser code.
