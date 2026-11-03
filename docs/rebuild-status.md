# ONE SPACE rebuild status

This branch replaces the early test dashboard with a redesigned responsive application shell and updated account flows.

## Authentication diagnosis
Supabase Auth logs showed sign-up and verification requests with http://localhost:3000 as the referer. The old signup flow used the browser origin as its email callback, so local-origin links could be sent when the user tested locally. Registration and password recovery now use NEXT_PUBLIC_SITE_URL, and the callback handles both PKCE code exchange and token_hash verification. A resend flow is included.

## Implemented foundations
- Personal Space files, gallery, tasks, notes and reminders.
- Work Space organisations, memberships, projects, tasks, announcements and attendance.
- ONE CONNECT provider catalogue, connection registry, normalized inbox and app panels.
- ONE AI private search and task creation command.
- ONE GUARD account state, global sign-out and user activity history.
- Profile and password settings.

## Still needs provider configuration and deeper QA
Gmail, Google Photos, WhatsApp Business Cloud API, Telegram Bot API, X, Snapchat, Instagram/Meta, Microsoft Graph and Slack each need provider credentials, scopes, review/approval and server-side token storage. Generative AI and voice require a server-side AI provider key. MFA, device inventory and company-grade DLP/endpoint management require further configuration and testing.

## Required Supabase dashboard setting
Set Site URL to https://one-space-smoky.vercel.app and add https://one-space-smoky.vercel.app/auth/callback under Supabase Auth > URL Configuration > Redirect URLs. Confirm the email template redirects through the Supabase confirmation endpoint and preserves the redirect_to callback.
