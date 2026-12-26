-- Referencia del esquema de Supabase.
-- Este archivo es solo para documentacion/contexto y no debe ejecutarse.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.users (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT users_pkey PRIMARY KEY (id)
);
CREATE TABLE public.pokemon_cache (
  pokemon_id integer NOT NULL,
  name text NOT NULL,
  sprite_default text,
  sprite_shiny text,
  types jsonb NOT NULL DEFAULT '[]'::jsonb,
  abilities jsonb NOT NULL DEFAULT '[]'::jsonb,
  base_hp integer NOT NULL,
  base_atk integer NOT NULL,
  base_def integer NOT NULL,
  base_spa integer NOT NULL,
  base_spd integer NOT NULL,
  base_spe integer NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  height integer,
  weight integer,
  CONSTRAINT pokemon_cache_pkey PRIMARY KEY (pokemon_id)
);
CREATE TABLE public.natures (
  id integer NOT NULL DEFAULT nextval('natures_id_seq'::regclass),
  name text NOT NULL,
  increased_stat text,
  decreased_stat text,
  CONSTRAINT natures_pkey PRIMARY KEY (id)
);
CREATE TABLE public.items_cache (
  item_id integer NOT NULL,
  name text NOT NULL,
  category text,
  description text,
  image text,
  CONSTRAINT items_cache_pkey PRIMARY KEY (item_id)
);
CREATE TABLE public.favorites (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  pokemon_id integer NOT NULL,
  is_shiny boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT favorites_pkey PRIMARY KEY (id),
  CONSTRAINT favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT favorites_pokemon_id_fkey FOREIGN KEY (pokemon_id) REFERENCES public.pokemon_cache(pokemon_id)
);
CREATE TABLE public.teams (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  max_size integer NOT NULL DEFAULT 6 CHECK (max_size >= 1 AND max_size <= 6),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT teams_pkey PRIMARY KEY (id),
  CONSTRAINT teams_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.team_pokemon (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL,
  pokemon_id integer NOT NULL,
  slot integer NOT NULL CHECK (slot >= 1 AND slot <= 6),
  level integer NOT NULL DEFAULT 50 CHECK (level >= 1 AND level <= 100),
  nature_id integer NOT NULL,
  held_item_id integer,
  is_shiny boolean NOT NULL DEFAULT false,
  iv_hp integer NOT NULL DEFAULT 31 CHECK (iv_hp >= 0 AND iv_hp <= 31),
  iv_atk integer NOT NULL DEFAULT 31 CHECK (iv_atk >= 0 AND iv_atk <= 31),
  iv_def integer NOT NULL DEFAULT 31 CHECK (iv_def >= 0 AND iv_def <= 31),
  iv_spa integer NOT NULL DEFAULT 31 CHECK (iv_spa >= 0 AND iv_spa <= 31),
  iv_spd integer NOT NULL DEFAULT 31 CHECK (iv_spd >= 0 AND iv_spd <= 31),
  iv_spe integer NOT NULL DEFAULT 31 CHECK (iv_spe >= 0 AND iv_spe <= 31),
  ev_hp integer NOT NULL DEFAULT 0 CHECK (ev_hp >= 0 AND ev_hp <= 252),
  ev_atk integer NOT NULL DEFAULT 0 CHECK (ev_atk >= 0 AND ev_atk <= 252),
  ev_def integer NOT NULL DEFAULT 0 CHECK (ev_def >= 0 AND ev_def <= 252),
  ev_spa integer NOT NULL DEFAULT 0 CHECK (ev_spa >= 0 AND ev_spa <= 252),
  ev_spd integer NOT NULL DEFAULT 0 CHECK (ev_spd >= 0 AND ev_spd <= 252),
  ev_spe integer NOT NULL DEFAULT 0 CHECK (ev_spe >= 0 AND ev_spe <= 252),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT team_pokemon_pkey PRIMARY KEY (id),
  CONSTRAINT team_pokemon_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id),
  CONSTRAINT team_pokemon_pokemon_id_fkey FOREIGN KEY (pokemon_id) REFERENCES public.pokemon_cache(pokemon_id),
  CONSTRAINT team_pokemon_nature_id_fkey FOREIGN KEY (nature_id) REFERENCES public.natures(id),
  CONSTRAINT team_pokemon_held_item_id_fkey FOREIGN KEY (held_item_id) REFERENCES public.items_cache(item_id)
);
