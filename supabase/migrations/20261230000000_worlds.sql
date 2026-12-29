-- Second world: the athletes' village, and the choice between the two adventures.
--
-- Same security model as the city: players read their own rows, only the edge functions write.
-- The city keeps its tables untouched.

create table public.world_selection (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- WorldsState: active world, last switch, pauses (src/game/worlds)
  state jsonb not null,
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);

create table public.athletes_states (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- AthletesState: medals, sites, delegations, days (src/game/athletes)
  state jsonb not null,
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.world_selection enable row level security;
alter table public.athletes_states enable row level security;

revoke all on public.world_selection, public.athletes_states from anon, authenticated;
grant select on public.world_selection, public.athletes_states to authenticated;

create policy "world_selection: read own" on public.world_selection
  for select to authenticated using (user_id = (select auth.uid()));
create policy "athletes_states: read own" on public.athletes_states
  for select to authenticated using (user_id = (select auth.uid()));
