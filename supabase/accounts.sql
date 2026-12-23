-- الحسابات والأصدقاء والدعوات.
-- الجداول في مخطط خاص (app) ما يوصل له أحد من المتصفح. كل شيء يمر من الدوال تحت،
-- وكل دالة تتأكد من مفتاح الجهاز. المفتاح نفسه ما ينحفظ، تنحفظ بصمته بس.
create schema if not exists app;
revoke all on schema app from public, anon, authenticated;

create table app.players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_key text not null unique,
  key_hash text not null unique,
  color text not null default 'blue',
  status text not null default 'home',
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create table app.friends (
  a uuid not null references app.players(id) on delete cascade, -- اللي أرسل الطلب
  b uuid not null references app.players(id) on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (a, b), check (a <> b)
);
create unique index friends_pair on app.friends (least(a, b), greatest(a, b));
create index friends_b on app.friends (b);
create table app.invites (
  from_id uuid not null references app.players(id) on delete cascade,
  to_id uuid not null references app.players(id) on delete cascade,
  room text not null,
  declined boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id)
);
create index invites_to on app.invites (to_id);
create table app.signups (ip_hash text not null, at timestamptz not null default now());
create index signups_ip on app.signups (ip_hash, at);
alter table app.players enable row level security;
alter table app.friends enable row level security;
alter table app.invites enable row level security;
alter table app.signups enable row level security;

-- الاسم المعروض: مسافات مرتبة. ومفتاح المقارنة: بدون تشكيل ولا فرق بين أ إ آ ا، وة ه، وى ي، ولا كبير وصغير
create function app.clean_name(t text) returns text language sql immutable set search_path = '' as $$
  select pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.normalize(coalesce(t, ''), 'NFKC'), '\s+', ' ', 'g'))
$$;
create function app.name_key(t text) returns text language sql immutable set search_path = '' as $$
  select pg_catalog.translate(pg_catalog.lower(pg_catalog.regexp_replace(app.clean_name(t), '[\u064B-\u065F\u0670\u0640 _.-]', '', 'g')),
    'أإآٱىةؤئ', 'اااايهوي')
$$;
create function app.name_error(t text) returns text language sql immutable set search_path = '' as $$
  select case
    when pg_catalog.char_length(app.name_key(t)) < 2 then 'name_short'
    when pg_catalog.char_length(app.clean_name(t)) > 16 then 'name_long'
    when app.clean_name(t) ~ '[\u0001-\u001F\u007F-\u009F\u061C\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF<>&"]' then 'name_bad'
  end
$$;
create function app.hash_key(k text) returns text language sql immutable set search_path = '' as $$
  select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(k, 'UTF8')), 'hex')
$$;
create function app.me(k text) returns uuid language sql stable set search_path = '' as $$
  select id from app.players where key_hash = app.hash_key(k)
$$;
create function app.color_ok(c text) returns text language sql immutable set search_path = '' as $$
  select case when c in ('blue','red','green','yellow','orange','purple','white','black') then c else 'blue' end
$$;
create function app.are_friends(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.friends where accepted and ((a = x and b = y) or (a = y and b = x)))
$$;

-- حساب جديد. المفتاح يولّده الجهاز
create function public.game_register(p_key text, p_name text, p_color text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare err text := app.name_error(p_name); ip text; ih text; me uuid;
begin
  if p_key is null or p_key !~ '^[A-Z2-7]{20}$' then return jsonb_build_object('error', 'key_bad'); end if;
  if err is not null then return jsonb_build_object('error', err); end if;
  ip := split_part(coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-forwarded-for', ''), ',', 1);
  ih := app.hash_key('ip:' || ip);
  delete from app.signups where at < now() - interval '1 day';
  if (select count(*) from app.signups where ip_hash = ih and at > now() - interval '1 hour') >= 10 then return jsonb_build_object('error', 'slow_down'); end if;
  begin
    insert into app.players (name, name_key, key_hash, color)
    values (app.clean_name(p_name), app.name_key(p_name), app.hash_key(p_key), app.color_ok(p_color)) returning id into me;
  exception when unique_violation then return jsonb_build_object('error', 'name_taken');
  end;
  insert into app.signups (ip_hash) values (ih);
  return jsonb_build_object('ok', true, 'id', me);
end $$;

-- النبضة: حالتي وأصدقائي وطلباتي ودعواتي
create function public.game_sync(p_key text, p_status text default 'home') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key);
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  update app.players set last_seen = now(), status = case when p_status in ('home','room','battle','away') then p_status else 'home' end where id = me;
  delete from app.invites where created_at < now() - interval '2 minutes' and (from_id = me or to_id = me);
  return jsonb_build_object(
    'me', (select jsonb_build_object('id', id, 'name', name, 'color', color, 'since', created_at) from app.players where id = me),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color,
        'status', case when p.last_seen > now() - interval '40 seconds' and p.status <> 'away' then p.status else 'offline' end) order by p.name)
      from app.friends f join app.players p on p.id = case when f.a = me then f.b else f.a end
      where f.accepted and (f.a = me or f.b = me)), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color) order by f.created_at)
      from app.friends f join app.players p on p.id = f.a where f.b = me and not f.accepted), '[]'::jsonb),
    'sent', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color) order by f.created_at)
      from app.friends f join app.players p on p.id = f.b where f.a = me and not f.accepted), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'room', i.room, 'at', i.created_at) order by i.created_at desc)
      from app.invites i join app.players p on p.id = i.from_id where i.to_id = me and not i.declined), '[]'::jsonb),
    'invited', coalesce((select jsonb_agg(jsonb_build_object('id', i.to_id, 'room', i.room, 'declined', i.declined)) from app.invites i where i.from_id = me), '[]'::jsonb));
end $$;

create function public.game_update_me(p_key text, p_name text default null, p_color text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key); err text;
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  if p_color is not null then update app.players set color = app.color_ok(p_color) where id = me; end if;
  if p_name is not null then
    err := app.name_error(p_name);
    if err is not null then return jsonb_build_object('error', err); end if;
    begin
      update app.players set name = app.clean_name(p_name), name_key = app.name_key(p_name) where id = me;
    exception when unique_violation then return jsonb_build_object('error', 'name_taken');
    end;
  end if;
  return jsonb_build_object('ok', true);
end $$;

create function public.game_search(p_key text, p_query text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.me(p_key); q text := app.name_key(p_query);
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  if char_length(q) < 2 then return jsonb_build_object('players', '[]'::jsonb); end if;
  return jsonb_build_object('players', coalesce((select jsonb_agg(x.j) from (
    select jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'relation',
      (select case when f.accepted then 'friend' when f.a = me then 'sent' else 'incoming' end from app.friends f
        where (f.a = me and f.b = p.id) or (f.a = p.id and f.b = me))) j
    from app.players p where p.id <> me and strpos(p.name_key, q) > 0
    order by (p.name_key = q) desc, (strpos(p.name_key, q) = 1) desc, p.name limit 8) x), '[]'::jsonb));
end $$;

-- طلب صداقة. ولو هو مرسل لك من قبل، ينقبل على طول
create function public.game_friend_add(p_key text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key);
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  if p_id = me or not exists (select 1 from app.players where id = p_id) then return jsonb_build_object('error', 'not_found'); end if;
  update app.friends set accepted = true where a = p_id and b = me;
  if found then return jsonb_build_object('ok', true, 'relation', 'friend'); end if;
  if (select count(*) from app.friends where a = me and not accepted) >= 30
    or (select count(*) from app.friends where a = me or b = me) >= 200 then return jsonb_build_object('error', 'too_many'); end if;
  insert into app.friends (a, b) values (me, p_id) on conflict do nothing;
  return jsonb_build_object('ok', true, 'relation', case when app.are_friends(me, p_id) then 'friend' else 'sent' end);
end $$;

-- رفض طلب، أو إلغاؤه، أو حذف صديق
create function public.game_friend_remove(p_key text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key);
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  delete from app.friends where (a = me and b = p_id) or (a = p_id and b = me);
  delete from app.invites where (from_id = me and to_id = p_id) or (from_id = p_id and to_id = me);
  return jsonb_build_object('ok', true);
end $$;

create function public.game_invite(p_key text, p_id uuid, p_room text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key);
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  if p_room is null or p_room !~ '^[0-9]{5}$' then return jsonb_build_object('error', 'room_bad'); end if;
  if not app.are_friends(me, p_id) then return jsonb_build_object('error', 'not_friends'); end if;
  insert into app.invites (from_id, to_id, room) values (me, p_id, p_room)
    on conflict (from_id, to_id) do update set room = excluded.room, declined = false, created_at = now();
  return jsonb_build_object('ok', true);
end $$;

-- p_accept صح: قبلها فتنحذف. غلط: رفضها، ويعرف صاحبها
create function public.game_invite_answer(p_key text, p_id uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key);
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  if p_accept then delete from app.invites where from_id = p_id and to_id = me;
  else update app.invites set declined = true where from_id = p_id and to_id = me; end if;
  return jsonb_build_object('ok', true);
end $$;

-- سحب كل دعواتي إذا تقفلت الغرفة أو بدأت الجولة
create function public.game_invite_clear(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from app.invites where from_id = app.me(p_key);
  return jsonb_build_object('ok', true);
end $$;

create function public.game_delete_me(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from app.players where key_hash = app.hash_key(p_key);
  return jsonb_build_object('ok', found);
end $$;

-- شكل اللاعب: العلم المرسوم (نقاط JSON) ورسالة الفوز. ما يرجع إلا لصاحبه
alter table app.players add column flag text, add column win text;
create function public.game_save_look(p_key text, p_flag text, p_win text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(char_length(p_flag), 0) > 24000 or coalesce(char_length(p_win), 0) > 80 then return jsonb_build_object('error', 'too_big'); end if;
  update app.players set flag = p_flag, win = p_win where key_hash = app.hash_key(p_key);
  return case when found then jsonb_build_object('ok', true) else jsonb_build_object('error', 'no_account') end;
end $$;
create function public.game_look(p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('flag', flag, 'win', win) from app.players where key_hash = app.hash_key(p_key)), jsonb_build_object('error', 'no_account'))
$$;

-- النقاط والرتب، وطابور اللعب العشوائي
alter table app.players add column points int not null default 0, add column wins int not null default 0,
  add column losses int not null default 0, add column last_result timestamptz;
create table app.queue (
  player_id uuid primary key references app.players(id) on delete cascade,
  auto boolean not null default true, -- يبي الجولة بدفاع آلي أو بدون. ما ينجمع إلا اللي اختاروا نفس الشي
  room text, host boolean, since timestamptz not null default now(), seen timestamptz not null default now()
);
alter table app.queue enable row level security;

create or replace function public.game_sync(p_key text, p_status text default 'home') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key);
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  update app.players set last_seen = now(), status = case when p_status in ('home','room','battle','away') then p_status else 'home' end where id = me;
  delete from app.invites where created_at < now() - interval '2 minutes' and (from_id = me or to_id = me);
  return jsonb_build_object(
    'me', (select jsonb_build_object('id', id, 'name', name, 'color', color, 'since', created_at, 'points', points, 'wins', wins, 'losses', losses) from app.players where id = me),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'points', p.points,
        'status', case when p.last_seen > now() - interval '40 seconds' and p.status <> 'away' then p.status else 'offline' end) order by p.name)
      from app.friends f join app.players p on p.id = case when f.a = me then f.b else f.a end
      where f.accepted and (f.a = me or f.b = me)), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color) order by f.created_at)
      from app.friends f join app.players p on p.id = f.a where f.b = me and not f.accepted), '[]'::jsonb),
    'sent', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color) order by f.created_at)
      from app.friends f join app.players p on p.id = f.b where f.a = me and not f.accepted), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'room', i.room, 'at', i.created_at) order by i.created_at desc)
      from app.invites i join app.players p on p.id = i.from_id where i.to_id = me and not i.declined), '[]'::jsonb),
    'invited', coalesce((select jsonb_agg(jsonb_build_object('id', i.to_id, 'room', i.room, 'declined', i.declined)) from app.invites i where i.from_id = me), '[]'::jsonb));
end $$;

-- نتيجة جولة. لاعب حقيقي أو بوت نخبة: نقاط كاملة. بوت ميداني أو روبوت العشوائي: النص. تدريب: بدون
create function public.game_result(p_key text, p_mode text, p_outcome text, p_seconds int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p app.players%rowtype; gain int;
begin
  select * into p from app.players where key_hash = app.hash_key(p_key) for update;
  if not found then return jsonb_build_object('error', 'no_account'); end if;
  gain := case p_outcome when 'win' then 100 when 'draw' then 50 when 'loss' then 20 else 0 end;
  gain := case when p_mode in ('human', 'elite') then gain when p_mode in ('field', 'robot') then gain / 2 else 0 end;
  if coalesce(p_seconds, 0) < 30 or p.last_result > now() - interval '30 seconds' then gain := 0; end if;
  update app.players set points = points + gain, last_result = case when gain > 0 then now() else last_result end,
    wins = wins + (case when gain > 0 and p_outcome = 'win' then 1 else 0 end),
    losses = losses + (case when gain > 0 and p_outcome = 'loss' then 1 else 0 end) where id = p.id;
  return jsonb_build_object('ok', true, 'before', p.points, 'gain', gain);
end $$;

-- يناديها اللي يبحث كل ثانية ونص: يا يدخل الطابور، يا ينربط بلاعب ينتظر
create function public.game_match(p_key text, p_auto boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key); q app.queue%rowtype; foe uuid; r text;
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  perform pg_advisory_xact_lock(7202);
  delete from app.queue where seen < now() - interval '8 seconds';
  select * into q from app.queue where player_id = me;
  if q.room is not null then
    delete from app.queue where player_id = me;
    return jsonb_build_object('room', q.room, 'host', q.host);
  end if;
  select player_id into foe from app.queue where player_id <> me and room is null and auto = coalesce(p_auto, true) order by since limit 1;
  if foe is not null then
    r := 'm' || replace(gen_random_uuid()::text, '-', '');
    update app.queue set room = r, host = true, seen = now() where player_id = foe;
    delete from app.queue where player_id = me;
    return jsonb_build_object('room', r, 'host', false);
  end if;
  insert into app.queue (player_id, auto) values (me, coalesce(p_auto, true)) on conflict (player_id) do update set seen = now(), auto = excluded.auto;
  return jsonb_build_object('waiting', true);
end $$;

-- طلع من البحث. ولو انربط بلاعب في نفس اللحظة يرجع له رقم الغرفة
create function public.game_match_leave(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q app.queue%rowtype;
begin
  perform pg_advisory_xact_lock(7202);
  delete from app.queue where player_id = app.me(p_key) returning * into q;
  return case when q.room is not null then jsonb_build_object('room', q.room, 'host', q.host) else jsonb_build_object('ok', true) end;
end $$;

-- ترتيب كل اللاعبين بالنقاط: أول 100، ومكاني لو كنت بعدهم. ما فيه إلا الاسم والنقاط
create function public.game_top(p_key text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select app.me(p_key) as id),
  r as (select p.id, p.name, p.points, row_number() over (order by p.points desc, p.wins desc, p.created_at, p.id) as place from app.players p)
  select jsonb_build_object(
    'total', (select count(*) from r),
    'top', coalesce((select jsonb_agg(jsonb_build_object('place', r.place, 'name', r.name, 'points', r.points, 'me', r.id is not distinct from me.id) order by r.place) from r, me where r.place <= 100), '[]'::jsonb),
    'mine', (select jsonb_build_object('place', r.place, 'name', r.name, 'points', r.points, 'me', true) from r, me where r.id = me.id));
$$;

revoke all on all functions in schema app from public, anon, authenticated;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'game\_%' loop
    execute format('revoke all on function %s from public, authenticated', f);
    execute format('grant execute on function %s to anon', f);
  end loop;
end $$;
