-- ═══ Rappel de 21h ═══
-- À coller une fois dans Supabase > SQL Editor, puis « Run ».
-- Peut être relancé sans risque : rien n'est effacé, tes habitudes ne sont pas touchées.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Les clés qui signent les notifications (créées par la fonction au premier appel)
-- et le mot de passe que la tâche planifiée présente à la fonction.
create table if not exists public.rappel_config (
  id          int primary key default 1 check (id = 1),
  jeton       text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  cle_publique text,
  cle_privee   jsonb
);
insert into public.rappel_config (id) values (1) on conflict do nothing;

-- Un appareil abonné par ligne.
create table if not exists public.rappel_abonnes (
  endpoint     text primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  p256dh       text not null,
  auth         text not null,
  dernier_jour date,
  cree_le      timestamptz not null default now()
);

-- Aucune règle d'accès : personne ne lit ces tables depuis l'app, seule la fonction y a droit.
alter table public.rappel_config  enable row level security;
alter table public.rappel_abonnes enable row level security;
revoke all on public.rappel_config, public.rappel_abonnes from anon, authenticated;
grant select, insert, update, delete on public.rappel_config, public.rappel_abonnes to service_role;

-- L'heure est en GMT : 19h = 21h à Paris l'été, 20h = 21h à Paris l'hiver.
-- La fonction n'envoie que s'il est vraiment 21h à Paris.
select cron.schedule('rappel-21h', '0 19,20 * * *', $$
  select net.http_post(
    url := 'https://jeswhkztvduhhqmihlkj.supabase.co/functions/v1/rappel',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-rappel-jeton', (select jeton from public.rappel_config where id = 1)
    ),
    body := '{"action":"envoi"}'::jsonb,
    timeout_milliseconds := 30000
  );
$$);
