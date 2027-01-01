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
    select jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'flag', p.fid, 'relation',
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

-- شكل اللاعب: العلم المرسوم (نقاط JSON) ورسالة الفوز. العلم ينشاف عند الكل (game_flags)، ورسالة الفوز ما ترجع إلا لصاحبها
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
    'switches', app.live(),
    'me', (select jsonb_build_object('id', id, 'name', name, 'color', color, 'since', created_at, 'points', points, 'wins', wins, 'losses', losses) || app.purse(players) || jsonb_build_object('admin', admin, 'look', md5(concat_ws('|', color, flag, win))) from app.players where id = me),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'flag', p.fid, 'points', p.points,
        'status', case when p.last_seen > now() - interval '40 seconds' and p.status <> 'away' then p.status else 'offline' end) order by p.name)
      from app.friends f join app.players p on p.id = case when f.a = me then f.b else f.a end
      where f.accepted and (f.a = me or f.b = me)), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'flag', p.fid) order by f.created_at)
      from app.friends f join app.players p on p.id = f.a where f.b = me and not f.accepted), '[]'::jsonb),
    'sent', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'flag', p.fid) order by f.created_at)
      from app.friends f join app.players p on p.id = f.b where f.a = me and not f.accepted), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'flag', p.fid, 'room', i.room, 'at', i.created_at) order by i.created_at desc)
      from app.invites i join app.players p on p.id = i.from_id where i.to_id = me and not i.declined), '[]'::jsonb),
    'invited', coalesce((select jsonb_agg(jsonb_build_object('id', i.to_id, 'room', i.room, 'declined', i.declined)) from app.invites i where i.from_id = me), '[]'::jsonb));
end $$;

-- العملات وشكل القاعدة والمهام اليومية. الشكل ما يأثر على اللعب. الأسماء والأشكال في js/base.js
alter table app.players add column coins int not null default 0, add column items text[] not null default '{}',
  add column base jsonb not null default '{}', add column daily jsonb not null default '{}', add column daily_on date, add column daily_paid text[] not null default '{}';
create table app.items (id text primary key, kind text not null, price int not null check (price > 0));
alter table app.items enable row level security;
insert into app.items (id, kind, price) values
  ('floor2','floor',6000), ('wall1','wall',2500), ('wall2','wall',6000),
  ('paint1','paint',2000), ('paint2','paint',4000), ('paint3','paint',7000), ('paint4','paint',15000),
  ('mark1','mark',2500), ('mark2','mark',6000), ('mark3','mark',15000);
-- عملات عن الجولات القديمة: كل نقطة بعشر
update app.players set coins = points * 10;

-- اليوم يبدأ من نص الليل بتوقيت السعودية. كل يوم ثلاث مهام، وحدة من كل نوع
create function app.today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Riyadh')::date $$;
create function app.missions(d date) returns table (id text, counts text, goal int, reward int) language sql immutable set search_path = '' as $$
  select m.id, m.counts, m.goal, m.reward from (values
    (0, 0, 'win1', 'win', 1, 2000), (0, 1, 'play3', 'play', 3, 1500), (0, 2, 'win2', 'win', 2, 3000),
    (1, 0, 'plat3', 'plat', 3, 1000), (1, 1, 'tent2', 'tent', 2, 1200), (1, 2, 'plat6', 'plat', 6, 1800),
    (2, 0, 'stop5', 'stop', 5, 500), (2, 1, 'jet1', 'jet', 1, 1000), (2, 2, 'stop12', 'stop', 12, 1200)) as m (grp, turn, id, counts, goal, reward)
  where m.turn = (((d - date '2026-01-01') + m.grp) % 3) order by m.grp
$$;
create function app.purse(p app.players) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('coins', p.coins, 'items', to_jsonb(p.items), 'base', p.base,
    'missions', (select jsonb_agg(jsonb_build_object('id', m.id, 'goal', m.goal, 'reward', m.reward,
      'have', least(m.goal, case when p.daily_on = app.today() then coalesce((p.daily ->> m.counts)::int, 0) else 0 end))) from app.missions(app.today()) m))
$$;

-- نتيجة جولة. لاعب حقيقي أو بوت نخبة: نقاط كاملة. بوت ميداني أو روبوت العشوائي: النص. تدريب: بدون. والعملات عشر أضعاف النقاط
-- p_stats: وش سويت في الجولة، للمهام اليومية. كل رقم له حد أعلى معقول
create function public.game_result(p_key text, p_mode text, p_outcome text, p_seconds int, p_stats jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p app.players%rowtype; gain int; cash int := 0; m record; done jsonb := '[]'; k text; add int; cap int;
begin
  select * into p from app.players where key_hash = app.hash_key(p_key) for update;
  if not found then return jsonb_build_object('error', 'no_account'); end if;
  gain := case p_outcome when 'win' then 100 when 'draw' then 50 when 'loss' then 20 else 0 end;
  gain := case when p_mode in ('human', 'elite') then gain when p_mode in ('field', 'robot') then gain / 2 else 0 end;
  -- الفايز ياخذ نقاطه مهما كانت الجولة قصيرة. وعشر ثواني بين النتيجتين عشان ما تنحسب الجولة مرتين
  if (p_outcome is distinct from 'win' and coalesce(p_seconds, 0) < 30) or p.last_result > now() - (case when p_outcome = 'win' then interval '10 seconds' else interval '30 seconds' end) then gain := 0; end if;
  if gain > 0 then
    cash := gain * 10;
    if p.daily_on is distinct from app.today() then p.daily := '{}'; p.daily_paid := '{}'; p.daily_on := app.today(); end if;
    foreach k in array array['play', 'win', 'plat', 'tent', 'stop', 'jet'] loop
      cap := case k when 'plat' then 20 when 'tent' then 3 when 'stop' then 80 when 'jet' then 12 else 1 end;
      add := case k when 'play' then 1 when 'win' then (p_outcome = 'win')::int
        else case when jsonb_typeof(p_stats -> k) = 'number' then least(cap, greatest(0, floor((p_stats ->> k)::numeric)))::int else 0 end end;
      p.daily := p.daily || jsonb_build_object(k, least(10000, coalesce((p.daily ->> k)::int, 0) + add));
    end loop;
    for m in select * from app.missions(p.daily_on) loop
      if (app.live() ->> 'missions')::boolean and (p.daily ->> m.counts)::int >= m.goal and not (m.id = any (p.daily_paid)) then
        cash := cash + m.reward; p.daily_paid := p.daily_paid || m.id; done := done || jsonb_build_object('id', m.id, 'reward', m.reward);
      end if;
    end loop;
  end if;
  update app.players set points = points + gain, coins = coins + cash, daily = p.daily, daily_on = p.daily_on, daily_paid = p.daily_paid,
    last_result = case when gain > 0 then now() else last_result end,
    wins = wins + (case when gain > 0 and p_outcome = 'win' then 1 else 0 end),
    losses = losses + (case when gain > 0 and p_outcome = 'loss' then 1 else 0 end) where id = p.id;
  return jsonb_build_object('ok', true, 'before', p.points, 'gain', gain, 'coins', gain * 10, 'done', done);
end $$;

-- شراء قطعة: السعر من السيرفر، والقطعة تتركب على طول
create function public.game_buy(p_key text, p_item text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p app.players%rowtype; it app.items%rowtype;
begin
  select * into p from app.players where key_hash = app.hash_key(p_key) for update;
  if not found then return jsonb_build_object('error', 'no_account'); end if;
  select * into it from app.items where id = p_item;
  if not found then return jsonb_build_object('error', 'no_item'); end if;
  if not (app.live() ->> 'store')::boolean or (it.kind = 'tent' and not (app.live() ->> 'tents')::boolean) or (it.kind = 'wall' and not (app.live() ->> 'walls')::boolean) then return jsonb_build_object('error', 'closed'); end if;
  if it.id = any (p.items) then return jsonb_build_object('error', 'have_item'); end if;
  if p.coins < it.price then return jsonb_build_object('error', 'no_coins'); end if;
  update app.players set coins = coins - it.price, items = items || it.id, base = base || jsonb_build_object(it.kind, it.id) where id = p.id returning * into p;
  return app.purse(p);
end $$;
-- تركيب قطعة عندك، أو الرجوع للأساسي (رقم 0)
create function public.game_equip(p_key text, p_item text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p app.players%rowtype; k text := left(pg_catalog.regexp_replace(coalesce(p_item, ''), '[0-9]+$', ''), 10);
begin
  select * into p from app.players where key_hash = app.hash_key(p_key) for update;
  if not found then return jsonb_build_object('error', 'no_account'); end if;
  if k not in ('floor', 'wall', 'paint', 'mark', 'tent', 'ad', 'rd', 'dp', 'ml', 'jet', 'air') or not (p_item = k || '0' or p_item = any (p.items)) then return jsonb_build_object('error', 'no_item'); end if;
  update app.players set base = base || jsonb_build_object(k, p_item) where id = p.id returning * into p;
  return app.purse(p);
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

-- بصمة قصيرة للعلم، ترسلها القوائم بدال الرسمة
alter table app.players add column fid text generated always as (left(md5(flag), 16)) stored;
create index players_fid on app.players (fid);

-- ترتيب كل اللاعبين بالنقاط: أول 100، ومكاني لو كنت بعدهم. الاسم والنقاط والعلم
create function public.game_top(p_key text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select app.me(p_key) as id),
  r as (select p.id, p.name, p.points, p.color, p.fid, row_number() over (order by p.points desc, p.wins desc, p.created_at, p.id) as place from app.players p)
  select jsonb_build_object(
    'total', (select count(*) from r),
    'top', coalesce((select jsonb_agg(jsonb_build_object('place', r.place, 'name', r.name, 'points', r.points, 'color', r.color, 'flag', r.fid, 'me', r.id is not distinct from me.id) order by r.place) from r, me where r.place <= 100), '[]'::jsonb),
    'mine', (select jsonb_build_object('place', r.place, 'name', r.name, 'points', r.points, 'color', r.color, 'flag', r.fid, 'me', true) from r, me where r.id = me.id));
$$;

-- مفاتيح الأدمن، والأسوار والخيام الجديدة. الأدمن يتحدد من هنا بس: update app.players set admin = true where name = '…'
alter table app.players add column admin boolean not null default false;
create table app.switches (name text primary key, live boolean not null default true, changed timestamptz not null default now());
alter table app.switches enable row level security;
insert into app.switches (name) values ('walls'), ('tents'), ('store'), ('missions'), ('stats'), ('board'), ('upgrade');
insert into app.switches (name, live) values ('direct', false), ('direct_all', false); -- الاتصال المباشر بين الجهازين: مقفل لين يشغّله الأدمن. الأول للأصدقاء، ومعه الثاني للكل
insert into app.switches (name, live) values ('duo', false); -- 2 ضد 2: مقفل لين يشغّله الأدمن
insert into app.switches (name, live) values ('heat', false); -- سخونة الدفاع الجوي: مقفلة لين يشغّلها الأدمن
insert into app.switches (name, live) values ('mind', false); -- الروبوت يفكر كإنسان: مقفل لين يشغّله الأدمن
insert into app.items (id, kind, price) values ('ad4','ad',3000), ('ad5','ad',6000), ('ad3','ad',8000), ('ad2','ad',8500), ('ad6','ad',9500), ('rd1','rd',2500), ('rd2','rd',5000), ('rd3','rd',8000), ('dp1','dp',2500), ('dp2','dp',5000), ('dp3','dp',8000), ('ml1','ml',2500), ('ml2','ml',5000), ('ml3','ml',8000), ('rd4','rd',4000), ('rd5','rd',6000), ('rd6','rd',8000), ('rd7','rd',10000), ('ml4','ml',3500), ('ml5','ml',6000), ('ml6','ml',8500), ('ml7','ml',11000), ('jet1','jet',10000), ('jet3','jet',13000), ('jet2','jet',17000), ('jet4','jet',21000), ('jet5','jet',28000), ('air1','air',10000), ('air2','air',25000), ('wall4','wall',3500), ('wall5','wall',4500), ('wall7','wall',10000), ('wall8','wall',18000), ('tent4','tent',2000), ('tent8','tent',5000), ('tent7','tent',6000), ('tent9','tent',10000), ('tent5','tent',12000), ('tent6','tent',25000), ('floor4','floor',1500), ('floor5','floor',4000), ('floor7','floor',14000), ('tent1','tent',3000), ('tent2','tent',8000), ('tent3','tent',15000);
create function app.live() returns jsonb language sql stable set search_path = '' as $$ select jsonb_object_agg(name, live) from app.switches $$;
create function public.game_switches(p_key text default null) returns jsonb
language sql stable security definer set search_path = '' as $$ select app.live() $$;
create function public.game_admin_switch(p_key text, p_name text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from app.players where key_hash = app.hash_key(p_key) and admin) then return jsonb_build_object('error', 'not_admin'); end if;
  update app.switches set live = coalesce(p_on, live), changed = now() where name = p_name;
  return case when found then app.live() else jsonb_build_object('error', 'not_found') end;
end $$;

-- الحساب يلعب من جهاز واحد: الجهاز يحجز المكان ويجدده كل 12 ثانية. وإذا سكت 40 ثانية ينفتح لغيره. force يطلّع الجهاز الثاني
alter table app.players add column seat_dev text, add column seat_at timestamptz;
create function public.game_seat(p_key text, p_dev text, p_how text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p app.players%rowtype;
begin
  select * into p from app.players where key_hash = app.hash_key(p_key) for update;
  if not found then return jsonb_build_object('error', 'no_account'); end if;
  if p_dev is null or char_length(p_dev) not between 8 and 40 then return jsonb_build_object('error', 'not_found'); end if;
  if p_how = 'leave' then
    update app.players set seat_dev = null, seat_at = null where id = p.id and seat_dev = p_dev;
  elsif p_how = 'take' and p.seat_dev <> p_dev and p.seat_at > now() - interval '40 seconds' then
    return jsonb_build_object('busy', true);
  else
    update app.players set seat_dev = p_dev, seat_at = now() where id = p.id;
  end if;
  return '{}'::jsonb;
end $$;

-- عدّاد جولات الأونلاين في اليوم: مباشرة بين الجهازين، أو عن طريق السيرفر، أو بدأت مباشرة وانقطعت. بدون أسماء
create table app.links (day date primary key default (now() at time zone 'Asia/Riyadh')::date, direct int not null default 0, server int not null default 0, fell int not null default 0);
alter table app.links enable row level security;
create function public.game_link(p_key text, p_how text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if app.me(p_key) is null then return jsonb_build_object('error', 'no_account'); end if;
  if p_how is null or p_how not in ('direct', 'server', 'drop') then return jsonb_build_object('error', 'not_found'); end if;
  insert into app.links as l (direct, server, fell) values ((p_how = 'direct')::int, (p_how = 'server')::int, (p_how = 'drop')::int)
    on conflict (day) do update set direct = l.direct + excluded.direct, server = l.server + excluded.server, fell = l.fell + excluded.fell;
  return '{}'::jsonb;
end $$;
create function public.game_admin_links(p_key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from app.players where key_hash = app.hash_key(p_key) and admin) then return jsonb_build_object('error', 'not_admin'); end if;
  return coalesce((select jsonb_build_object('direct', direct, 'server', server, 'fell', fell) from app.links where day = (now() at time zone 'Asia/Riyadh')::date), '{"direct":0,"server":0,"fell":0}');
end $$;

-- الأعلام نفسها: تنجاب مرة وحدة بالبصمة، والمتصفح يحتفظ فيها
create function public.game_flags(p_ids text[], p_key text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(x.fid, x.flag), '{}'::jsonb) from (select distinct on (p.fid) p.fid, p.flag from app.players p where p.fid = any (p_ids[1:12])) x
$$;

-- ---------- الدخول باسم ورقم سري ----------
-- كل جهاز له مفتاحه. أول مفتاح في players، والأجهزة اللي دخلت بالرقم السري مفاتيحها هنا. الرقم ينحفظ مشفّر (bcrypt)
alter table app.players add column pin_hash text;
create table app.keys (key_hash text primary key, player_id uuid not null references app.players(id) on delete cascade, at timestamptz not null default now());
create index keys_player on app.keys (player_id, at);
create table app.tries (name_key text not null, ip_hash text not null, at timestamptz not null default now());
create index tries_name on app.tries (name_key, at);
create index tries_ip on app.tries (ip_hash, at);
alter table app.keys enable row level security;
alter table app.tries enable row level security;

create or replace function app.me(k text) returns uuid language sql stable set search_path = '' as $$
  select coalesce((select id from app.players where key_hash = app.hash_key(k)), (select player_id from app.keys where key_hash = app.hash_key(k)))
$$;
create function app.ip_hash() returns text language sql stable set search_path = '' as $$
  select app.hash_key('ip:' || coalesce(nullif(h ->> 'cf-connecting-ip', ''), split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1)))
  from (select coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb) as h) x
$$;
-- الأرقام اللي أي أحد يجربها أول: كلها نفس الرقم، أو ورا بعض
create function app.pin_error(p text) returns text language sql immutable set search_path = '' as $$
  select case when p is null or lower(p) !~ '^[0-9a-z]{4,8}$' then 'pin_form'
    when lower(p) ~ '^(.)\1+$' or position(p in '01234567890') > 0 or position(p in '09876543210') > 0 or position(lower(p) in 'abcdefghijklmnopqrstuvwxyz') > 0
      or position(lower(p) in 'qwertyuiop') > 0 or lower(p) in ('1122', '1212', '2580', '112233', '123123', '121212', 'password', 'pass', 'pass1234', 'abc123', 'abcd1234', '1234abcd', 'a1234', 'a123456', 'qwer1234') then 'pin_weak' end
$$;

drop function public.game_register(text, text, text);
create function public.game_register(p_key text, p_name text, p_color text, p_pin text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare err text := app.name_error(p_name); ih text := app.ip_hash(); me uuid; gift int := 0;
begin
  if p_key is null or p_key !~ '^[A-Z2-7]{20}$' then return jsonb_build_object('error', 'key_bad'); end if;
  if err is null and p_pin is not null then err := app.pin_error(p_pin); if err is null and lower(p_pin) = lower(app.clean_name(p_name)) then err := 'pin_weak'; end if; end if;
  if err is not null then return jsonb_build_object('error', err); end if;
  delete from app.signups where at < now() - interval '1 day';
  if (select count(*) from app.signups where ip_hash = ih and at > now() - interval '1 hour') >= 10 then return jsonb_build_object('error', 'slow_down'); end if;
  if p_pin is not null then gift := 500; end if; -- هدية الترحيب
  begin
    insert into app.players (name, name_key, key_hash, color, coins, pin_hash)
    values (app.clean_name(p_name), app.name_key(p_name), app.hash_key(p_key), app.color_ok(p_color), gift, case when p_pin is not null then extensions.crypt(lower(p_pin), extensions.gen_salt('bf', 8)) end) returning id into me;
  exception when unique_violation then return jsonb_build_object('error', 'name_taken');
  end;
  insert into app.signups (ip_hash) values (ih);
  return jsonb_build_object('ok', true, 'id', me, 'gift', gift);
end $$;

-- جهاز جديد يدخل بالاسم والرقم. p_key مفتاح ولّده الجهاز، وينربط بالحساب إذا الرقم صح
create function public.game_login(p_key text, p_name text, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare nk text := left(app.name_key(p_name), 64); ih text := app.ip_hash(); p app.players%rowtype;
begin
  if p_key is null or p_key !~ '^[A-Z2-7]{20}$' then return jsonb_build_object('error', 'key_bad'); end if;
  if p_pin is null or lower(p_pin) !~ '^[0-9a-z]{4,8}$' then return jsonb_build_object('error', 'pin_form'); end if;
  perform pg_advisory_xact_lock(hashtextextended('pin:' || nk, 0)); -- المحاولات على نفس الاسم وحدة وحدة
  delete from app.tries where at < now() - interval '1 day';
  if (select count(*) from app.tries where name_key = nk and ip_hash = ih and at > now() - interval '15 minutes') >= 5
    or (select count(*) from app.tries where ip_hash = ih and at > now() - interval '1 hour') >= 20
    or (select count(*) from app.tries where name_key = nk) >= 30 then return jsonb_build_object('error', 'locked'); end if;
  select * into p from app.players where name_key = nk;
  if not found or p.pin_hash is null or extensions.crypt(lower(p_pin), p.pin_hash) <> p.pin_hash then
    insert into app.tries (name_key, ip_hash) values (nk, ih);
    return jsonb_build_object('error', 'pin_bad');
  end if;
  delete from app.tries where name_key = nk and ip_hash = ih;
  insert into app.keys (key_hash, player_id) values (app.hash_key(p_key), p.id) on conflict do nothing;
  delete from app.keys where player_id = p.id and key_hash not in (select key_hash from app.keys where player_id = p.id order by at desc limit 10); -- آخر 10 أجهزة
  return jsonb_build_object('ok', true, 'color', p.color);
end $$;

create function public.game_set_pin(p_key text, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key); err text := app.pin_error(p_pin);
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  if err is null and exists (select 1 from app.players where id = me and lower(name) = lower(p_pin)) then err := 'pin_weak'; end if;
  if err is not null then return jsonb_build_object('error', err); end if;
  update app.players set pin_hash = extensions.crypt(lower(p_pin), extensions.gen_salt('bf', 8)) where id = me;
  return jsonb_build_object('ok', true);
end $$;

-- باقي الدوال كانت تدوّر على المفتاح الأول بس. الحين أي جهاز من أجهزة الحساب ينفع
do $do$
declare f record; d text;
begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%key_hash = app.hash_key(p_key)%' loop
    d := replace(pg_get_functiondef(f.oid), 'key_hash = app.hash_key(p_key)', 'id = app.me(p_key)');
    execute d;
  end loop;
  select pg_get_functiondef('public.game_sync(text,text)'::regprocedure) into d;
  if position('''admin'', admin,' in d) = 0 then raise exception 'sync changed'; end if;
  execute replace(d, '''admin'', admin,', '''admin'', admin, ''pin'', pin_hash is not null,');
end $do$;

revoke all on all functions in schema app from public, anon, authenticated;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'game\_%' loop
    execute format('revoke all on function %s from public, authenticated', f);
    execute format('grant execute on function %s to anon', f);
  end loop;
end $$;

-- سجل المواجهات بين صديقين: كم فاز كل واحد على الثاني. ما له دخل بالنقاط.
-- الجولة توصل نتيجتها من الجهازين، فأول واحد ينحسب، والثاني (نفس مدة الجولة ومن الطرف الثاني) ما ينحسب مرة ثانية
create table app.duels (
  a uuid not null references app.players(id) on delete cascade, b uuid not null references app.players(id) on delete cascade,
  a_wins int not null default 0, b_wins int not null default 0,
  told uuid, secs int, at timestamptz not null default now(), -- مين بلّغ عن آخر جولة، وكم مدتها. فاضي إذا الاثنين بلّغوا
  primary key (a, b), check (a < b)
);
create index duels_b on app.duels (b);
alter table app.duels enable row level security;

create function app.duel(x uuid, y uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce((select case when a = x then jsonb_build_object('won', a_wins, 'lost', b_wins) else jsonb_build_object('won', b_wins, 'lost', a_wins) end
    from app.duels where a = least(x, y) and b = greatest(x, y)), '{"won": 0, "lost": 0}'::jsonb) $$;

create function public.game_duel(p_key text, p_id uuid, p_outcome text, p_seconds int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key); d app.duels%rowtype; first uuid; took int := greatest(0, coalesce(p_seconds, 0));
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  if p_id is null or not app.are_friends(me, p_id) then return jsonb_build_object('error', 'not_friends'); end if;
  if p_outcome is null or p_outcome not in ('win', 'loss') then return app.duel(me, p_id); end if;
  insert into app.duels (a, b, at) values (least(me, p_id), greatest(me, p_id), '-infinity') on conflict do nothing;
  select * into d from app.duels where a = least(me, p_id) and b = greatest(me, p_id) for update;
  if d.told = p_id and abs(d.secs - took) <= 10 and d.at > now() - interval '15 minutes' then
    update app.duels set told = null where a = d.a and b = d.b; -- نفس الجولة من الطرف الثاني
  elsif d.at < now() - make_interval(secs => least(60, greatest(10, took))) then -- جولة جديدة ما تخلص قبل مدتها، فاللي أسرع من كذا بلاغ مكرر
    first := case when p_outcome = 'win' then me else p_id end;
    update app.duels set a_wins = a_wins + (first = d.a)::int, b_wins = b_wins + (first = d.b)::int, told = me, secs = took, at = now() where a = d.a and b = d.b;
  end if;
  return app.duel(me, p_id);
end $$;
revoke all on function app.duel(uuid, uuid) from public, anon, authenticated;
revoke all on function public.game_duel(text, uuid, text, int) from public, authenticated;
grant execute on function public.game_duel(text, uuid, text, int) to anon;

-- المزامنة ترجع السجل مع كل صديق
do $$
declare old text := pg_get_functiondef('public.game_sync(text,text)'::regprocedure); was text := 'then p.status else ''offline'' end) order by p.name)'; begin
  if position(was in old) = 0 then raise exception 'game_sync changed'; end if;
  execute replace(old, was, 'then p.status else ''offline'' end) || app.duel(me, p.id) order by p.name)');
end $$;

-- سلسلة الفوز في العشوائي: 3 ورا بعض 1,000 عملة، و5 ورا بعض 3,000 وشارة نار، وبعد الخمسة تبدأ دورة جديدة. الخسارة ترجعها صفر
alter table app.players add column streak int not null default 0;
-- كم مجموعة كاملة عنده من المتجر. القطع القديمة اللي ما تنباع ما تنحسب
create function app.sets(have text[]) returns int language sql stable set search_path = '' as $$
  select count(*)::int from (select kind from app.items where price > 0 and kind <> 'arms' and not (id = any (array['ad1', 'rd1', 'rd2', 'rd3', 'ml1', 'ml2', 'ml3']))
    group by kind having bool_and(id = any (have))) s $$;
revoke all on function app.sets(text[]) from public, anon, authenticated;
do $$
declare d text; was text; now_ text;
begin
  -- نتيجة الجولة
  d := pg_get_functiondef('public.game_result(text,text,text,int,jsonb)'::regprocedure);
  was := 'k text; add int; cap int;'; if position(was in d) = 0 then raise exception 'result 1'; end if;
  d := replace(d, was, 'k text; add int; cap int; run int; prize int := 0;');
  was := '  update app.players set points = points + gain, coins = coins + cash,'; if position(was in d) = 0 then raise exception 'result 2'; end if;
  d := replace(d, was, '  run := p.streak;
  if p_stats ->> ''random'' = ''1'' and p_mode in (''human'', ''robot'', ''field'', ''elite'') then
    if p_outcome = ''loss'' then run := 0;
    elsif p_outcome = ''win'' and gain > 0 then run := run + 1; prize := case (run - 1) % 5 when 2 then 1000 when 4 then 3000 else 0 end; end if;
  end if;
  cash := cash + prize;
  update app.players set streak = run, points = points + gain, coins = coins + cash,');
  was := '''done'', done);'; if position(was in d) = 0 then raise exception 'result 3'; end if;
  execute replace(d, was, '''done'', done, ''streak'', run, ''was'', p.streak, ''prize'', prize);');
  -- المحفظة: لك أنت
  d := pg_get_functiondef('app.purse(app.players)'::regprocedure); was := '''base'', p.base,'; if position(was in d) = 0 then raise exception 'purse'; end if;
  execute replace(d, was, '''base'', p.base, ''streak'', p.streak, ''sets'', app.sets(p.items),');
  -- الأصدقاء
  d := pg_get_functiondef('public.game_sync(text,text)'::regprocedure); was := '''flag'', p.fid, ''points'', p.points,'; if position(was in d) = 0 then raise exception 'sync'; end if;
  execute replace(d, was, was || ' ''streak'', p.streak, ''sets'', app.sets(p.items),');
end $$;
-- الترتيب: ومعه اللي فوقك مباشرة إذا أنت برا أول 100
create or replace function public.game_top(p_key text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select app.me(p_key) as id),
  r as (select p.id, p.name, p.points, p.color, p.fid, p.streak, p.items, row_number() over (order by p.points desc, p.wins desc, p.created_at, p.id) as place from app.players p),
  j as (select r.place, r.id is not distinct from me.id as mine, r.place = (select m.place - 1 from r m where m.id = me.id) as above,
    jsonb_build_object('place', r.place, 'name', r.name, 'points', r.points, 'color', r.color, 'flag', r.fid, 'streak', r.streak, 'sets', app.sets(r.items), 'me', r.id is not distinct from me.id) as o
    from r, me where r.place <= 100 or r.id = me.id or r.place = (select m.place - 1 from r m where m.id = me.id))
  select jsonb_build_object('total', (select count(*) from r),
    'top', coalesce((select jsonb_agg(o order by place) from j where place <= 100), '[]'::jsonb),
    'mine', (select o from j where mine), 'above', (select o from j where above));
$$;

-- حماية الفوز المزوّر: السيرفر يسجّل بداية كل جولة، والنتيجة ما تنحسب إلا لجولة بدأت فعلاً، ومرة وحدة.
-- ضد لاعب: لازم خصمه بعد يكون بدأ نفس الجولة. واللي يتكرر معه «أنا اللي فزت» ضد كلام خصومه ما ينحسب له فوز إلا إذا خصمه قال إنه خسر.
insert into app.switches (name, live) values ('guard', false); -- مقفلة لين يشغّلها الأدمن
create table app.rounds (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references app.players(id) on delete cascade,
  mode text not null, room text, at timestamptz not null default now(),
  ended timestamptz, outcome text, foe uuid, paid boolean not null default false, clash boolean not null default false
);
alter table app.rounds enable row level security;
revoke all on app.rounds from public, anon, authenticated;
create index rounds_player on app.rounds (player_id, at desc);
create index rounds_room on app.rounds (room, at desc) where room is not null;

create function public.game_round(p_key text, p_mode text, p_room text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key); r uuid;
begin
  if me is null then return jsonb_build_object('error', 'no_account'); end if;
  if p_mode is null or p_mode not in ('human', 'elite', 'field', 'robot') then return jsonb_build_object('error', 'bad_mode'); end if;
  if p_mode = 'human' and coalesce(char_length(p_room), 0) not between 4 and 60 then return jsonb_build_object('error', 'bad_room'); end if;
  perform 1 from app.players where id = me for update;
  delete from app.rounds where player_id = me and at < now() - interval '8 days';
  update app.rounds set ended = now(), outcome = 'left' where player_id = me and ended is null; -- جولة وحدة مفتوحة لكل لاعب
  insert into app.rounds (player_id, mode, room) values (me, p_mode, case when p_mode = 'human' then p_room end) returning id into r;
  return jsonb_build_object('round', r);
end $$;
revoke all on function public.game_round(text, text, text) from public, authenticated;
grant execute on function public.game_round(text, text, text) to anon;

-- ترجع null إذا الجولة سليمة، أو سبب إنها ما تنحسب
create function app.check_round(me uuid, p_mode text, p_outcome text, p_round text) returns text
language plpgsql set search_path = '' as $$
declare r app.rounds%rowtype; f app.rounds%rowtype; bad int; why text;
begin
  if p_round is null or p_round !~ '^[0-9a-f-]{36}$' then return 'no_round'; end if;
  select * into r from app.rounds where id = p_round::uuid and player_id = me;
  if not found or r.ended is not null or r.mode <> p_mode then return 'no_round'; end if;
  if r.room is not null then
    perform pg_advisory_xact_lock(7204, hashtext(r.room));
    select * into f from app.rounds x where x.room = r.room and x.player_id <> me and abs(extract(epoch from x.at - r.at)) <= 90 order by abs(extract(epoch from x.at - r.at)) limit 1;
  end if;
  if r.at > now() - (case when p_outcome <> 'win' then interval '30 seconds' when r.room is null then interval '15 seconds' else interval '5 seconds' end) then why := 'too_fast';
  elsif r.at < now() - interval '40 minutes' then why := 'too_old';
  elsif r.room is not null and f.id is null then why := 'no_foe';
  elsif r.room is null and (select count(*) from app.rounds where player_id = me and paid and room is null and ended > now() - interval '24 hours') >= 60 then why := 'day_limit';
  elsif r.room is not null and (select count(*) from app.rounds where player_id = me and paid and foe = f.player_id and ended > now() - interval '24 hours') >= 60 then why := 'day_limit';
  elsif p_outcome = 'win' and r.room is not null then
    if f.outcome = 'win' then update app.rounds set clash = true where id in (r.id, f.id); end if;
    -- خلاف مع خصمين مختلفين أو أكثر في الأسبوع: نستنى كلام خصمه
    select count(distinct foe) into bad from app.rounds where player_id = me and clash and foe is distinct from f.player_id and ended > now() - interval '7 days';
    if bad >= 2 and f.outcome is distinct from 'loss' and f.outcome is distinct from 'left' then why := 'clash'; end if;
  end if;
  update app.rounds set ended = now(), outcome = p_outcome, foe = f.player_id, paid = why is null where id = r.id;
  return why;
end $$;
revoke all on function app.check_round(uuid, text, text, text) from public, anon, authenticated;

do $$
declare d text := pg_get_functiondef('public.game_result(text,text,text,int,jsonb)'::regprocedure); was text;
begin
  was := 'run int; prize int := 0;'; if position(was in d) = 0 then raise exception 'result 1'; end if;
  d := replace(d, was, was || ' why text;');
  was := '  if gain > 0 then
    cash := gain * 10;'; if position(was in d) = 0 then raise exception 'result 2'; end if;
  d := replace(d, was, '  -- نفحص الجولة دايم، بس ما نمنع النقاط إلا والحماية شغالة
  if p_mode in (''human'', ''elite'', ''field'', ''robot'') then
    why := app.check_round(p.id, p_mode, p_outcome, p_stats ->> ''round'');
    if why is not null and coalesce((app.live() ->> ''guard'')::boolean, false) then gain := 0; else why := null; end if;
  end if;
' || was);
  was := '''prize'', prize);'; if position(was in d) = 0 then raise exception 'result 3'; end if;
  execute replace(d, was, '''prize'', prize, ''why'', why);');
end $$;

-- بطولة الأركان: سبعة قادة روبوت بالترتيب. خسارة وحدة تطلّعك وترجع من البداية بعد 3 أيام (أول قائد: ساعة)، والعملات اللي جمعتها لك.
-- السيرفر هو اللي يعرف مستواك ويعطي الجوائز، ومقفلة لين يشغّلها الأدمن. الأدمن يقدر يجربها وهي مقفلة.
insert into app.switches (name, live) values ('cup', false);
alter table app.players add column rukn int not null default 0; -- كم مرة فاز بالبطولة. واحد أو أكثر: لقب ركن
create table app.cups (
  player_id uuid primary key references app.players(id) on delete cascade,
  level int not null default 0,          -- كم قائد هزم في هالمحاولة
  best int not null default 0,
  run_at timestamptz,                    -- متى بدأت المحاولة
  back_at timestamptz,                   -- متى يقدر يرجع بعد الخسارة أو الفوز باللقب
  round uuid, round_at timestamptz,      -- المواجهة الشغالة
  slipped boolean not null default false -- طلع من نص مواجهة مرة، والثانية خسارة
);
alter table app.cups enable row level security;
revoke all on app.cups from public, anon, authenticated;

create function app.cup_state(me uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('level', coalesce(c.level, 0), 'best', coalesce(c.best, 0), 'rukn', p.rukn, 'slipped', coalesce(c.slipped, false),
    'wait', greatest(0, ceil(extract(epoch from c.back_at - now())))::int)
  from app.players p left join app.cups c on c.player_id = p.id where p.id = me;
$$;
revoke all on function app.cup_state(uuid) from public, anon, authenticated;

create function public.game_cup(p_key text, p_do text default 'state', p_round text default null, p_outcome text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p app.players%rowtype; c app.cups%rowtype; r uuid; prize int; was int;
begin
  select * into p from app.players where id = app.me(p_key) for update;
  if not found then return jsonb_build_object('error', 'no_account'); end if;
  if p_do = 'state' then return app.cup_state(p.id); end if;
  insert into app.cups (player_id) values (p.id) on conflict do nothing;
  select * into c from app.cups where player_id = p.id for update;
  if p_do = 'start' then
    if not coalesce((app.live() ->> 'cup')::boolean, false) and not p.admin then return jsonb_build_object('error', 'closed'); end if;
    if c.back_at > now() then return jsonb_build_object('error', 'cup_wait') || app.cup_state(p.id); end if;
    if c.round is not null then
      if c.slipped then
        update app.cups set level = 0, round = null, round_at = null, slipped = false, run_at = null, back_at = now() + case when c.level = 0 then interval '1 hour' else interval '3 days' end where player_id = p.id;
        return jsonb_build_object('error', 'cup_left') || app.cup_state(p.id);
      end if;
      update app.cups set slipped = true where player_id = p.id;
    end if;
    r := gen_random_uuid();
    update app.cups set round = r, round_at = now(), back_at = null, run_at = case when level = 0 or run_at is null then now() else run_at end where player_id = p.id;
    return app.cup_state(p.id) || jsonb_build_object('round', r);
  end if;
  if p_do is distinct from 'end' or c.round is null or c.round::text is distinct from p_round then return jsonb_build_object('error', 'no_round') || app.cup_state(p.id); end if;
  if p_outcome = 'draw' then
    update app.cups set round = null, round_at = null where player_id = p.id;
    return app.cup_state(p.id) || jsonb_build_object('was', c.level, 'prize', 0);
  elsif p_outcome = 'loss' then
    update app.cups set level = 0, round = null, round_at = null, slipped = false, run_at = null, back_at = now() + case when c.level = 0 then interval '1 hour' else interval '3 days' end where player_id = p.id;
    return app.cup_state(p.id) || jsonb_build_object('was', c.level, 'prize', 0);
  elsif p_outcome is distinct from 'win' then return jsonb_build_object('error', 'no_round'); end if;
  -- فوز أسرع من المعقول ما ينحسب
  if c.round_at > now() - interval '30 seconds' or c.round_at < now() - interval '60 minutes' or (c.level = 6 and c.run_at > now() - interval '5 minutes') then
    return jsonb_build_object('error', 'too_fast') || app.cup_state(p.id);
  end if;
  was := c.level; prize := (array[250, 500, 750, 1000, 1500, 2000, 12000])[was + 1];
  update app.players set coins = coins + prize, points = points + case when was = 6 then 700 else 0 end, rukn = rukn + case when was = 6 then 1 else 0 end where id = p.id;
  update app.cups set level = case when was = 6 then 0 else was + 1 end, best = greatest(best, was + 1), round = null, round_at = null, slipped = false,
    run_at = case when was = 6 then null else run_at end, back_at = case when was = 6 then now() + interval '3 days' end where player_id = p.id;
  return app.cup_state(p.id) || jsonb_build_object('was', was, 'prize', prize, 'champion', was = 6);
end $$;
revoke all on function public.game_cup(text, text, text, text) from public, authenticated;
grant execute on function public.game_cup(text, text, text, text) to anon;

-- لقب ركن يوصل مع حسابي ومع الترتيب
do $$
declare d text; f regprocedure; was text := '''streak'', p.streak,';
begin
  foreach f in array array['app.purse(app.players)', 'public.game_sync(text,text)']::regprocedure[] loop
    d := pg_get_functiondef(f); if position(was in d) = 0 then raise exception 'rukn %', f; end if;
    execute replace(d, was, was || ' ''rukn'', p.rukn,');
  end loop;
  d := pg_get_functiondef('public.game_top(text)'::regprocedure);
  if position('p.streak, p.items,' in d) = 0 or position('''streak'', r.streak,' in d) = 0 then raise exception 'rukn top'; end if;
  execute replace(replace(d, 'p.streak, p.items,', 'p.streak, p.rukn, p.items,'), '''streak'', r.streak,', '''streak'', r.streak, ''rukn'', r.rukn,');
end $$;

-- «شخصيتك»: شكل اللاعب سبع أرقام (بشرة، قبعة، لونها، لحية، لون الشعر، نظارة، زي). شكل بس ومجاني
alter table app.players add column face text;
create function public.game_save_face(p_key text, p_face text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p_face is null or p_face !~ '^[0-4][0-5][0-4][0-4][0-4][0-2][0-5]$' then return jsonb_build_object('error', 'bad_face'); end if;
  update app.players set face = p_face where id = app.me(p_key);
  return case when found then jsonb_build_object('ok', true) else jsonb_build_object('error', 'no_account') end;
end $$;
revoke all on function public.game_save_face(text, text) from public, authenticated;
grant execute on function public.game_save_face(text, text) to anon;
do $$
declare d text; f regprocedure; was text := '''rukn'', p.rukn,';
begin
  foreach f in array array['app.purse(app.players)', 'public.game_sync(text,text)']::regprocedure[] loop
    d := pg_get_functiondef(f); if position(was in d) = 0 then raise exception 'face %', f; end if;
    execute replace(d, was, was || ' ''face'', p.face,');
  end loop;
end $$;
