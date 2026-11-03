# ONE CONNECT architecture

## Product experience
ONE CONNECT is the integration control plane. Users can use the same authorized connection in two places:
- Unified Inbox: a normalized, cross-provider view of supported messages and notifications.
- Individual app panels: provider-specific views, settings and actions.

## Core services
1. Provider registry: provider metadata, supported capabilities, scope requirements and availability.
2. OAuth broker: authorization-code flow with state and PKCE where supported; callback validation and token exchange happen server-side.
3. Token vault: encrypted access/refresh tokens, never exposed to browser JavaScript or stored in public tables. Rotate encryption keys and redact tokens from logs.
4. Provider adapters: Gmail, Google Photos Picker, WhatsApp Cloud API, Telegram Bot API, X API, Instagram Graph API, Snapchat approved APIs, Microsoft Graph and Slack.
5. Sync workers/webhooks: verify provider webhook signatures, deduplicate by provider message ID, apply rate limits and retry with backoff.
6. Normalizer: map provider events to a common message shape while preserving provider IDs and deep links.
7. Permission and audit layer: record consented scopes, sync history, connection changes, disconnects and sensitive actions.

## Database foundation
- `integration_connections`: user-owned provider connection metadata, scopes and sync status. It intentionally contains no OAuth tokens.
- `integration_messages`: normalized inbox metadata and previews, scoped to the owning user.
- Both tables have RLS. Browser users receive read-only access; only trusted server-side integration workers should write connection and message records.

## Required security rules
- Never ask users for provider passwords.
- Never put provider client secrets, Supabase service keys or OAuth tokens in NEXT_PUBLIC variables or browser storage.
- Use minimum scopes, explicit consent, state/PKCE, verified callbacks, webhook signature checks, encrypted token storage, redacted logs and provider-specific disconnect/revoke flows.
- Separate Personal Space and Work Space authorization. Work integrations must additionally enforce organization membership and role permissions.
- Do not mix personal data into company search or AI context unless the user explicitly shares it and policy permits it.

## Provider reality check
- Gmail: Gmail API supports mailbox access with user consent and Google verification requirements for sensitive/restricted scopes.
- Google Photos: use the current Picker API for user-selected photos; do not promise unrestricted library sync.
- WhatsApp: Cloud API is a business messaging API, not a personal WhatsApp backup API.
- Telegram: Bot API only sees chats the bot participates in; it is not the user's entire personal chat history.
- X: available endpoints, read/search/post scopes and quotas depend on the active API access tier.
- Snapchat: use only approved developer/business APIs; do not promise general private chat access.
- Instagram: Graph API access is centered on eligible professional accounts and approved permissions.
- Messenger: Page-based messaging access, not universal personal inbox access.
- Microsoft/Slack: tenant/workspace consent and granular scopes may be required.

## Delivery phases
A. Foundation (implemented): provider catalogue, connection registry, normalized inbox schema, per-app panels and read-only UI.
B. OAuth and token vault: implement one provider at a time after developer credentials and callback URLs are configured.
C. Webhooks and sync: start with Gmail or Slack, then expand based on provider approvals.
D. Work Space connectors: organization-owned connections, team roles, audit trail and tenant isolation.
E. ONE AI: permission-aware retrieval and approved actions over the normalized connector layer.
