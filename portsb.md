# portsb.md - migrating fontasy to supabase

fontasy currently keeps font projects in an in-memory zustand store. this guide makes them persistent and per-user via supabase (lovable cloud).

## backend dependencies today

| what                | where                | replacement                         |
| ------------------- | -------------------- | ----------------------------------- |
| font projects       | zustand in browser   | supabase `fonts` table              |
| glyph paths         | zustand              | supabase `glyphs` table             |
| user identity       | none                 | supabase auth                       |
| exported font files | browser blob         | supabase storage bucket `exports`   |
| sheet uploads       | not yet wired        | supabase storage bucket `templates` |

## auth
use supabase email + password and managed sign-in-with-google. on the client use the browser supabase client (`@/integrations/supabase/client`) for session listening. for server functions use `requireSupabaseAuth` middleware so rls is enforced as the user.

## database schema

```sql
create table public.fonts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text default '',
  category text not null,
  subcategory text,
  tags text[] default '{}',
  designer text default '',
  version text default '0.1',
  preview_sentence text default '',
  multilingual boolean default false,
  styles text[] default '{regular}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

grant select, insert, update, delete on public.fonts to authenticated;
grant all on public.fonts to service_role;
alter table public.fonts enable row level security;

create policy "owners read their fonts" on public.fonts
  for select to authenticated using (owner_id = auth.uid());
create policy "owners write their fonts" on public.fonts
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create table public.glyphs (
  id uuid primary key default gen_random_uuid(),
  font_id uuid not null references public.fonts(id) on delete cascade,
  unicode int not null,
  path text,
  width int default 600,
  notes text,
  is_alternate boolean default false,
  parent_glyph_id uuid references public.glyphs(id) on delete set null,
  updated_at timestamptz default now(),
  unique (font_id, unicode, is_alternate, id)
);

grant select, insert, update, delete on public.glyphs to authenticated;
grant all on public.glyphs to service_role;
alter table public.glyphs enable row level security;

create policy "owners read their glyphs" on public.glyphs
  for select to authenticated using (
    exists (select 1 from public.fonts f where f.id = glyphs.font_id and f.owner_id = auth.uid())
  );
create policy "owners write their glyphs" on public.glyphs
  for all to authenticated using (
    exists (select 1 from public.fonts f where f.id = glyphs.font_id and f.owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.fonts f where f.id = glyphs.font_id and f.owner_id = auth.uid())
  );
```

## storage
- bucket `exports` (private). server function generates the ttf with opentype.js, uploads it, returns a signed url.
- bucket `templates` (private). raw uploaded handwriting sheets and individual glyph photos.

## server logic to migrate
1. `createFont` -> server function that inserts a row in `fonts` and seeds an empty glyph set in `glyphs`.
2. `updateGlyphPath` -> server function that upserts a row in `glyphs`.
3. font compilation can stay client-side. add an optional "save to cloud" action that uploads the generated arraybuffer to the `exports` bucket.

## limitations / differences
- ordering of fonts: do it in sql with `order by updated_at desc`, drop the local sort.
- alternates: store as additional rows in `glyphs` with `is_alternate = true` and `parent_glyph_id` pointing at the canonical glyph.
- export history: add an `exports` table if you want to keep download receipts.
- realtime: subscribe to `glyphs` updates for collaborative editing later.
