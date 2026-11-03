-- ONE CONNECT foundation. Provider credentials/tokens are deliberately not stored in these public tables.
create table if not exists public.integration_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('gmail','google_photos','whatsapp','telegram','x','snapchat','instagram','facebook_messenger','outlook','onedrive','teams','slack','google_calendar','microsoft_calendar')),
  provider_account_id text,
  account_label text,
  account_email text,
  connection_status text not null default 'pending' check (connection_status in ('pending','connected','expired','revoked','error')),
  granted_scopes text[] not null default '{}',
  capabilities jsonb not null default '{}'::jsonb,
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider, provider_account_id)
);
create index if not exists integration_connections_user_provider_idx on public.integration_connections (user_id, provider);
alter table public.integration_connections enable row level security;
revoke all on table public.integration_connections from anon, authenticated;
grant select on table public.integration_connections to authenticated;
drop policy if exists "Users can view their own integration connections" on public.integration_connections;
create policy "Users can view their own integration connections" on public.integration_connections for select to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.integration_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null references public.integration_connections(id) on delete cascade,
  provider text not null check (provider in ('gmail','whatsapp','telegram','x','snapchat','instagram','facebook_messenger','outlook','teams','slack')),
  provider_message_id text not null,
  thread_id text,
  sender_name text,
  sender_address text,
  subject text,
  preview text,
  received_at timestamptz,
  direction text not null default 'inbound' check (direction in ('inbound','outbound')),
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  unique (connection_id, provider_message_id)
);
create index if not exists integration_messages_user_received_idx on public.integration_messages (user_id, received_at desc);
create index if not exists integration_messages_user_provider_idx on public.integration_messages (user_id, provider);
alter table public.integration_messages enable row level security;
revoke all on table public.integration_messages from anon, authenticated;
grant select on table public.integration_messages to authenticated;
drop policy if exists "Users can view their own integration messages" on public.integration_messages;
create policy "Users can view their own integration messages" on public.integration_messages for select to authenticated using ((select auth.uid()) = user_id);
