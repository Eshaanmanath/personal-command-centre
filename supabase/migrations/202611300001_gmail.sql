-- Personal Command Centre: Gmail integration
-- Run once in Supabase SQL Editor (or apply via the Supabase CLI).

create table if not exists public.gmail_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  google_email text not null,
  refresh_token_encrypted text not null,
  scopes text[] not null default '{}'::text[],
  history_id text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gmail_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  gmail_message_id text not null,
  thread_id text not null,
  from_name text not null default '',
  from_email text not null default '',
  to_email text not null default '',
  subject text not null default '(No subject)',
  snippet text not null default '',
  received_at timestamptz not null,
  is_unread boolean not null default false,
  is_important boolean not null default false,
  label_ids text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gmail_messages_user_message_unique unique (user_id, gmail_message_id)
);

create index if not exists gmail_messages_user_received_idx
  on public.gmail_messages (user_id, received_at desc);

create index if not exists gmail_messages_user_unread_idx
  on public.gmail_messages (user_id, is_unread)
  where is_unread = true;

-- Refresh tokens and OAuth connection data must only be accessed by server-side
-- code using the Supabase secret/service-role key. No browser role gets access.
alter table public.gmail_connections enable row level security;
revoke all on table public.gmail_connections from anon, authenticated;
grant all on table public.gmail_connections to service_role;

-- The browser can read cached mail only for its own signed-in account. The app's
-- API routes use the server-only admin client for all writes and token handling.
alter table public.gmail_messages enable row level security;
revoke all on table public.gmail_messages from anon, authenticated;
grant select on table public.gmail_messages to authenticated;
grant all on table public.gmail_messages to service_role;

create policy "Users can read their own cached Gmail messages"
  on public.gmail_messages
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
