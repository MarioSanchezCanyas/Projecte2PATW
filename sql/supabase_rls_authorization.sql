-- Defense-in-depth for direct Supabase/PostgREST access.
-- Run this in Supabase Dashboard > SQL Editor.
-- The PHP backend continues to authorize users with its PHP session and
-- should use the server-side key only in server-side code.

alter table public.users enable row level security;
alter table public.favorites enable row level security;
alter table public.teams enable row level security;
alter table public.team_pokemon enable row level security;
alter table public.pokemon_cache enable row level security;
alter table public.natures enable row level security;
alter table public.items_cache enable row level security;

-- Public catalogues are readable; private application data is not exposed
-- directly to anon/authenticated roles.
revoke all on table
  public.users,
  public.favorites,
  public.teams,
  public.team_pokemon
  from anon, authenticated;

grant select on table public.pokemon_cache, public.natures, public.items_cache
  to anon, authenticated;

drop policy if exists "read pokemon_cache" on public.pokemon_cache;
drop policy if exists "read natures" on public.natures;
drop policy if exists "read items_cache" on public.items_cache;

create policy "read pokemon_cache" on public.pokemon_cache
  for select to anon, authenticated using (true);
create policy "read natures" on public.natures
  for select to anon, authenticated using (true);
create policy "read items_cache" on public.items_cache
  for select to anon, authenticated using (true);

-- Keep private tables closed to direct browser/API-key access.
drop policy if exists "own favorites" on public.favorites;
drop policy if exists "own teams" on public.teams;
drop policy if exists "own team_pokemon" on public.team_pokemon;
