-- Optionale Prüfung nach dem Setup: Alle sieben Tabellen müssen RLS=true zeigen.
select c.relname as table_name,c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in
('families','family_members','member_profiles','shopping_items','todos','calendar_events','private_shifts')
order by c.relname;
select tablename, policyname, cmd, roles
from pg_policies where schemaname='public' and tablename in
('families','family_members','member_profiles','shopping_items','todos','calendar_events','private_shifts')
order by tablename, policyname;
