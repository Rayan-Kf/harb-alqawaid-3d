-- «رجّع حساب لاعب»: الأدمن يعطي لاعب ضاع رمزه رمز مؤقت. يشغّل بعد accounts.sql
-- الرمز المؤقت ينحفظ مشفّر، يشتغل مرة وحدة ولمدة يوم، ويطلع للأدمن مرة وحدة بس. ما يلمس نقاط ولا عملات
create table app.rescues (player_id uuid primary key references app.players(id) on delete cascade, code_hash text not null, until timestamptz not null, by_id uuid references app.players(id) on delete set null);
alter table app.rescues enable row level security;

-- بدون p_id: يدوّر على الاسم. ومع p_id: يسوي رمز جديد ويلغي المؤقت اللي قبله
create function public.game_admin_rescue(p_key text, p_query text default null, p_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.me(p_key); p app.players%rowtype; q text := app.name_key(coalesce(p_query, '')); code text := ''; raw bytea;
begin
  if not exists (select 1 from app.players where id = me and admin) then return jsonb_build_object('error', 'not_admin'); end if;
  if p_id is null then
    return jsonb_build_object('players', coalesce((select jsonb_agg(x.j) from (
      select jsonb_build_object('id', a.id, 'name', a.name, 'pin', a.pin_hash is not null, 'seen', extract(epoch from now() - a.last_seen)::int) j
      from app.players a where not a.admin and (q = '' or strpos(a.name_key, q) > 0) order by a.last_seen desc nulls last limit 8) x), '[]'::jsonb));
  end if;
  select * into p from app.players where id = p_id and not admin;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  raw := extensions.gen_random_bytes(8);
  for i in 0..7 loop code := code || substr('abcdefghjkmnpqrstuvwxyz234567892', (get_byte(raw, i) & 31) + 1, 1); end loop; -- بدون الحروف اللي تتشابه
  insert into app.rescues (player_id, code_hash, until, by_id) values (p.id, extensions.crypt(code, extensions.gen_salt('bf', 8)), now() + interval '1 day', me)
    on conflict (player_id) do update set code_hash = excluded.code_hash, until = excluded.until, by_id = excluded.by_id;
  delete from app.tries where name_key = p.name_key; -- لو انقفل عليه من كثر المحاولات
  return jsonb_build_object('ok', true, 'name', p.name, 'code', code);
end $$;
revoke all on function public.game_admin_rescue(text, text, uuid) from public, authenticated;
grant execute on function public.game_admin_rescue(text, text, uuid) to anon;

-- الدخول يقبل الرمز المؤقت بعد. وإذا دخل فيه ينمسح، ورمزه القديم ينلغي، واللعبة تطلب منه رمز جديد
do $do$
declare d text := pg_get_functiondef('public.game_login(text,text,text)'::regprocedure);
  a text := 'if not found or p.pin_hash is null or extensions.crypt(lower(p_pin), p.pin_hash) <> p.pin_hash then';
  b text := 'if exists (select 1 from app.rescues r where r.player_id = p.id and r.until > now() and extensions.crypt(lower(p_pin), r.code_hash) = r.code_hash) then
    update app.players set pin_hash = null where id = p.id;
  elsif p.id is null or p.pin_hash is null or extensions.crypt(lower(p_pin), p.pin_hash) <> p.pin_hash then';
  c text := 'delete from app.tries where name_key = nk and ip_hash = ih;';
begin
  if position(a in d) = 0 or position(c in d) = 0 then raise exception 'login'; end if;
  execute replace(replace(d, a, b), c, c || '
  delete from app.rescues where player_id = p.id;');
end $do$;
