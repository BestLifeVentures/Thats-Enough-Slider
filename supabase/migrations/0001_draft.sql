-- DRAFT ONLY. Not executed. Inspect existing Supabase project before applying.
-- All authoritative mutations via trusted backend transaction/RPC, not browser clients.
create table if not exists public.game_collections (
 id text primary key, name text not null, status text not null default 'draft', config jsonb not null default '{}'::jsonb
);
create table if not exists public.game_templates (
 id uuid primary key default gen_random_uuid(), collection_id text not null references public.game_collections(id),
 name text not null, version integer not null default 1, approved boolean not null default false,
 profile jsonb not null
);
create table if not exists public.game_lives (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 template_id uuid not null references public.game_templates(id),
 slot smallint check(slot in (1,2)), retired_at timestamptz, active_session_id uuid,
 level bigint not null default 1 check(level>=1), xp bigint not null default 0 check(xp>=0),
 wealth bigint not null default 0, private_profile jsonb not null,
 public_reputation jsonb not null default '{"wealth":null,"impact":null,"reliability":null}'::jsonb, history jsonb not null default '[]'::jsonb
);
create unique index if not exists game_lives_owner_slot on public.game_lives(owner_id,template_id,slot) where retired_at is null;
create table if not exists public.game_worlds (
 id text not null, version integer not null, public_definition jsonb not null, private_definition jsonb not null,
 primary key(id,version)
);
create table if not exists public.game_sessions (
 id uuid primary key default gen_random_uuid(), room_code text not null unique,
 host_id uuid not null references auth.users(id),
 world_id text not null, world_version integer not null, state_version bigint not null default 0,
 phase text not null check(phase in('lobby','connect','resolve','finished')),
 round_number int not null default 0, deadline timestamptz, config jsonb not null, public_state jsonb not null,
 foreign key(world_id,world_version) references public.game_worlds(id,version)
);
create table if not exists public.game_participants (
 id uuid primary key default gen_random_uuid(), session_id uuid not null references public.game_sessions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 life_id uuid references public.game_lives(id), public_profile jsonb not null,
 unique(session_id,user_id)
);
create table if not exists public.game_private_states (
 participant_id uuid primary key references public.game_participants(id) on delete cascade,
 coin bigint not null check(coin>=0), ap int not null check(ap>=0), state jsonb not null
);
create table if not exists public.game_agreements (
 id uuid primary key default gen_random_uuid(), session_id uuid not null references public.game_sessions(id) on delete cascade,
 proposer_id uuid not null references public.game_participants(id), recipient_id uuid not null references public.game_participants(id),
 round_number int not null, version int not null default 1, terms jsonb not null,
 status text not null check(status in ('pending','accepted','declined','withdrawn','superseded','conflicted','expired')),
 created_at timestamptz not null default now(), accepted_at timestamptz,
 check(proposer_id<>recipient_id)
);
create table if not exists public.game_ledger (
 id uuid primary key default gen_random_uuid(), session_id uuid not null references public.game_sessions(id) on delete cascade,
 round_number int not null, event_type text not null, source_id uuid, event jsonb not null,
 created_at timestamptz not null default now(), idempotency_key text not null, unique(session_id,idempotency_key)
);
create table if not exists public.game_pair_history (
 life_id uuid not null references public.game_lives(id) on delete cascade,
 other_life_id uuid not null references public.game_lives(id) on delete cascade,
 history jsonb not null default '[]'::jsonb, primary key(life_id,other_life_id), check(life_id<>other_life_id)
);
-- Deny direct anonymous/authenticated mutation and restrict data reads to carefully designed projections via backend.
-- Apply RLS before exposing anything; service-side access must authenticate and validate membership.
alter table public.game_collections enable row level security;
alter table public.game_templates enable row level security;
alter table public.game_lives enable row level security;
alter table public.game_worlds enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_participants enable row level security;
alter table public.game_private_states enable row level security;
alter table public.game_agreements enable row level security;
alter table public.game_ledger enable row level security;
alter table public.game_pair_history enable row level security;
-- No policies: closed to unauthenticated/ordinary client direct table access until reviewed.
insert into public.game_collections(id,name,status) values
 ('000','Core','draft'),('001','Christmas','draft'),('002','Explorers','future'),
 ('003','Entrepreneurs','future'),('004','Athletes','future'),('005','Artists','future'),
 ('006','Inventors','future'),('007','Historical eras','future')
 on conflict(id) do nothing;
