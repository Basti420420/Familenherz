-- FAMILIENHERZ 1.0 / SUPABASE
-- Einmalig im SQL-Editor des richtigen Supabase-Projekts ausführen.
-- Vorher Backup erstellen, besonders wenn eine andere App dieses Projekt verwendet.
-- Erweitert bestehende Tabellen, löscht keine Daten.
create extension if not exists pgcrypto;
create table if not exists public.families (
 id uuid primary key default gen_random_uuid(),
 name text not null default 'Unsere Familie',
 join_code text not null unique default upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 8)),
 created_at timestamptz not null default now()
);
create table if not exists public.family_members (
 family_id uuid not null references public.families(id) on delete cascade,
 user_id uuid not null unique,
 created_at timestamptz not null default now(),
 primary key(family_id,user_id)
);
create table if not exists public.shopping_items (
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null references public.families(id) on delete cascade,
 title text not null,
 done boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.todos (
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null references public.families(id) on delete cascade,
 title text not null,
 done boolean not null default false,
 due_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.calendar_events (
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null references public.families(id) on delete cascade,
 title text not null,
 start_at timestamptz not null,
 created_at timestamptz not null default now()
);

-- Additive Anpassungen für eventuell bereits bestehende Lovable-Tabellen.
alter table public.shopping_items add column if not exists quantity text not null default '1';
alter table public.shopping_items add column if not exists category text not null default 'Sonstiges';
alter table public.shopping_items add column if not exists created_by uuid;
alter table public.calendar_events add column if not exists end_at timestamptz;
alter table public.calendar_events add column if not exists all_day boolean not null default false;
alter table public.calendar_events add column if not exists created_by uuid;
alter table public.calendar_events add column if not exists import_uid text;
alter table public.todos add column if not exists assigned_to uuid;
alter table public.todos add column if not exists created_by uuid;
alter table public.todos add column if not exists remind_at timestamptz;
alter table public.todos add column if not exists reminder_enabled boolean not null default false;

create table if not exists public.private_shifts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 uid text not null,
 title text not null,
 start_at timestamptz not null,
 end_at timestamptz not null,
 all_day boolean not null default false,
 source text not null default 'Mein Dienstplan',
 created_at timestamptz not null default now(),
 unique(user_id,uid)
);
create table if not exists public.member_profiles (
 user_id uuid primary key,
 display_name text not null check (char_length(trim(display_name)) between 1 and 40),
 updated_at timestamptz not null default now()
);
create index if not exists shopping_items_family_idx on public.shopping_items(family_id);
create index if not exists todos_family_idx on public.todos(family_id);
create index if not exists calendar_events_family_start_idx on public.calendar_events(family_id,start_at);
create index if not exists private_shifts_user_start_idx on public.private_shifts(user_id,start_at);

-- Lesbarkeit der API setzt Daten-API / public-Schema in Supabase voraus.
grant select on public.families,public.family_members,public.member_profiles to authenticated;
grant select,insert,update,delete on public.member_profiles,public.shopping_items,public.todos,public.calendar_events,public.private_shifts to authenticated;
-- Eine Service-Role darf nur auf einem vertraulichen Server liegen, niemals in config.js.

alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.shopping_items enable row level security;
alter table public.todos enable row level security;
alter table public.calendar_events enable row level security;
alter table public.private_shifts enable row level security;
alter table public.member_profiles enable row level security;

-- Sicherer Member-Check ohne rekursive RLS-Abfragen. Nur authentifizierte Benutzer.
create or replace function public.is_family_member(p_family uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists (select 1 from public.family_members m where m.family_id = p_family and m.user_id = (select auth.uid()))
$$;
revoke all on function public.is_family_member(uuid) from public,anon;
grant execute on function public.is_family_member(uuid) to authenticated;

-- Idempotente Policies, vorhandene Policies dürfen weiterhin existieren.
do $$begin
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='families' and policyname='fh_family_read') then
  create policy fh_family_read on public.families for select to authenticated using (public.is_family_member(id));end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='family_members' and policyname='fh_members_read') then
  create policy fh_members_read on public.family_members for select to authenticated using (public.is_family_member(family_id));end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='member_profiles' and policyname='fh_profiles_read') then
  create policy fh_profiles_read on public.member_profiles for select to authenticated using (
   user_id = (select auth.uid()) or exists (select 1 from public.family_members m where m.user_id = member_profiles.user_id and public.is_family_member(m.family_id))
  );end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='member_profiles' and policyname='fh_profiles_write') then
  create policy fh_profiles_write on public.member_profiles for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='shopping_items' and policyname='fh_shopping_rw') then
  create policy fh_shopping_rw on public.shopping_items for all to authenticated using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='todos' and policyname='fh_todos_rw') then
  create policy fh_todos_rw on public.todos for all to authenticated using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='calendar_events' and policyname='fh_events_rw') then
  create policy fh_events_rw on public.calendar_events for all to authenticated using (public.is_family_member(family_id)) with check (public.is_family_member(family_id));end if;
 if not exists(select 1 from pg_policies where schemaname='public' and tablename='private_shifts' and policyname='fh_private_shifts_rw') then
  create policy fh_private_shifts_rw on public.private_shifts for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));end if;
end$$;

-- Familiencode nicht öffentlich lesbar. RPC prüft die Authentifizierung intern.
create or replace function public.create_family(p_name text)
returns public.families language plpgsql security definer set search_path = '' as $$
declare f public.families;
begin
 if auth.uid() is null then raise exception 'Bitte anmelden';end if;
 if exists(select 1 from public.family_members where user_id=auth.uid()) then raise exception 'Bereits einer Familie zugeordnet';end if;
 insert into public.families(name) values (left(coalesce(nullif(trim(p_name),''),'Unsere Familie'),80)) returning * into f;
 insert into public.family_members(family_id,user_id) values(f.id,auth.uid());
 return f;
end$$;
create or replace function public.join_family(p_join_code text)
returns public.families language plpgsql security definer set search_path = '' as $$
declare f public.families;
begin
 if auth.uid() is null then raise exception 'Bitte anmelden';end if;
 if exists(select 1 from public.family_members where user_id=auth.uid()) then raise exception 'Bereits einer Familie zugeordnet';end if;
 select * into f from public.families where join_code=upper(trim(p_join_code));
 if f.id is null then raise exception 'Familiencode nicht gefunden';end if;
 insert into public.family_members(family_id,user_id) values(f.id,auth.uid());
 return f;
end$$;
revoke all on function public.create_family(text), public.join_family(text) from public,anon;
grant execute on function public.create_family(text),public.join_family(text) to authenticated;

-- Supabase Realtime einschalten, soweit die Veröffentlichung vorhanden ist.
do $$declare t text;begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  foreach t in array array['shopping_items','todos','calendar_events','private_shifts'] loop
   if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
    execute format('alter publication supabase_realtime add table public.%I', t);
   end if;
  end loop;
 end if;
end$$;
-- NICHT implementiert: Web-Push-Cron/Versand. App zeigt korrekt den Einrichtungsstatus an.
