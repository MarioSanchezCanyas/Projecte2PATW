alter table public.team_pokemon
  add column if not exists moves jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'team_pokemon_moves_valid'
      and conrelid = 'public.team_pokemon'::regclass
  ) then
    alter table public.team_pokemon
      add constraint team_pokemon_moves_valid
      check (
        case
          when jsonb_typeof(moves) = 'array' then jsonb_array_length(moves) <= 4
          else false
        end
      );
  end if;
end $$;
