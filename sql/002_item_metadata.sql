alter table public.items_cache
  add column if not exists image text,
  add column if not exists description text;
