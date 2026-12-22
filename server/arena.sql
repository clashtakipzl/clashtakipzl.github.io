-- Private data. Only the Edge Function's service role can invoke the dispatcher.
create schema arena;
revoke all on schema arena from public, anon, authenticated;
create table arena.people (
 id uuid primary key default gen_random_uuid(), email text unique not null, nickname text not null,
 prefs jsonb not null default '{}'::jsonb,
 passhash text not null, recovery text, owner boolean not null default false,
 needs_change boolean not null default false, helper boolean not null default false,
 blocked boolean not null default false, created_at timestamptz not null default now(),
 last_login timestamptz, seen timestamptz, active boolean not null default false,
 total_secs bigint not null default 0, run_secs bigint not null default 0,
 session_hash text unique, expires timestamptz, tries int not null default 0, locked timestamptz,
 constraint distinct_roles check(not(owner and helper))
);
create unique index one_owner on arena.people(owner) where owner;
create table arena.gate (singleton boolean primary key default true check(singleton), passhash text not null);
create table arena.quotas (bucket text primary key, hits int not null, until_at timestamptz not null);
create index quota_end on arena.quotas(until_at);
create table arena.wars (tag text not null, wid text not null, ends text not null, data jsonb not null,
 updated timestamptz not null default now(), primary key(tag,wid));
create index wars_recent on arena.wars(tag,ends desc);
create table arena.plans(tag text primary key, data jsonb not null, editor text not null, rev int not null default 1, updated timestamptz not null default now());
alter table arena.people enable row level security;
alter table arena.gate enable row level security;
alter table arena.quotas enable row level security;
alter table arena.wars enable row level security;
alter table arena.plans enable row level security;
revoke all on all tables in schema arena from public,anon,authenticated;
create function arena.allowed(k text, lim int, span interval) returns boolean
language plpgsql set search_path='' as $$
declare n int;
begin
 insert into arena.quotas as q values(k,1,now()+span)
 on conflict (bucket) do update set hits=case when q.until_at<=now() then 1 else q.hits+1 end,
 until_at=case when q.until_at<=now() then now()+span else q.until_at end returning hits into n;
 if random()<0.015 then delete from arena.quotas where until_at<now(); end if;
 return n<=lim;
end $$;
create function public.la_request(req jsonb) returns jsonb language plpgsql security definer
set search_path='' as $$
declare
 a text:=req->>'action'; e text:=lower(btrim(req->>'email')); pw text:=coalesce(req->>'password','');
 nickname text:=btrim(req->>'name'); ip text:=req->>'ip'; t text:=req->>'tag';
 p arena.people%rowtype; secret text; code text; v jsonb; result jsonb; delta int; version int;
 bad jsonb:='{"error":"invalid"}'; waitmsg jsonb:='{"error":"slow"}'; denied jsonb:='{"error":"forbidden"}';
begin
 if ip is null or a is null then return bad; end if;
 if a in ('signup','login','recover') then
  if not arena.allowed('auth'||ip,24,'10 minutes') then return waitmsg; end if;
  if e is null or length(e)>190 or e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or octet_length(pw)>72 then return bad; end if;
  if a='signup' then
   if char_length(pw)<10 or nickname is null or length(nickname) not between 2 and 32 then return bad; end if;
   if not arena.allowed('new'||ip,6,'1 hour') then return waitmsg; end if;
   if exists(select 1 from arena.people where owner and
    replace(split_part(split_part(email,'@',1),'+',1),'.','')=replace(split_part(split_part(e,'@',1),'+',1),'.','')
    and split_part(e,'@',2) in ('gmail.com','googlemail.com')) then return '{"error":"taken"}'; end if;
   insert into arena.people(email,nickname,passhash) values(e,nickname,extensions.crypt(pw,extensions.gen_salt('bf',11)))
    on conflict(email) do nothing returning * into p;
   if not found then return '{"error":"taken"}'; end if;
  else
   select * into p from arena.people where email=e for update;
   if not found then return '{"error":"login"}';end if;
   if p.locked>now() then return waitmsg;end if;
   if (a='login' and extensions.crypt(pw,p.passhash)<>p.passhash)
     or (a='recover' and (p.recovery is null or p.recovery is distinct from encode(extensions.digest(upper(trim(req->>'code')),'sha256'),'hex'))) then
    update arena.people set tries=case when tries>=4 then 0 else tries+1 end,
    locked=case when tries>=4 then now()+interval '15 min' else null end where id=p.id;
    return '{"error":"login"}';
   end if;
   if a='recover' then
    if length(pw)<10 then return bad; end if;
    update arena.people set passhash=extensions.crypt(pw,extensions.gen_salt('bf',11)),needs_change=false where id=p.id;
   end if;
  end if;
  secret:=encode(extensions.gen_random_bytes(32),'hex');
  update arena.people set session_hash=encode(extensions.digest(secret,'sha256'),'hex'),expires=now()+interval '12 hours',
   tries=0,locked=null,helper=false,last_login=now(),seen=now(),active=true,run_secs=0 where id=p.id returning * into p;
 else
  select * into p from arena.people where session_hash=encode(extensions.digest(req->>'session','sha256'),'hex') and expires>now() for update;
  if not found then return '{"error":"expired"}'; end if;
  if a='logout' then
   delta:=greatest(0,extract(epoch from now()-p.seen)::int);
   update arena.people set session_hash=null,expires=null,helper=false,active=false,
   total_secs=total_secs+case when p.active and delta<=100 then delta else 0 end,
   seen=case when p.active then now() else p.seen end where id=p.id;
   return '{"ok":true}';
  end if;
  if a='change' then
   if length(pw)<10 or octet_length(pw)>72 or not arena.allowed('pass'||p.id,6,'15 minutes') then return bad;end if;
   if extensions.crypt(coalesce(req->>'current',''),p.passhash)<>p.passhash then return '{"error":"login"}';end if;
   secret:=encode(extensions.gen_random_bytes(32),'hex');
   update arena.people set passhash=extensions.crypt(pw,extensions.gen_salt('bf',11)),needs_change=false,
   session_hash=encode(extensions.digest(secret,'sha256'),'hex'),helper=false where id=p.id returning * into p;
  elsif p.needs_change then return '{"error":"change"}';
  elsif a='preferences' then
   if jsonb_typeof(req->'prefs') is distinct from 'object' or pg_column_size(req->'prefs')>16000 then return bad;end if;
   update arena.people set prefs=req->'prefs' where id=p.id;
   return '{"ok":true}';
  elsif a='pulse' then
   delta:=greatest(0,extract(epoch from now()-p.seen)::int);
   update arena.people set total_secs=total_secs+case when p.active and delta<=100 then delta else 0 end,
    run_secs=case when p.active and delta<=100 then run_secs+delta else 0 end,
    active=coalesce((req->>'active')::boolean,true),seen=now() where id=p.id returning * into p;
  elsif a='unlock' then
   if p.owner or p.blocked then return denied;end if;
   if not arena.allowed('gate'||ip,10,'15 minutes') or not arena.allowed('gate'||p.id,5,'15 minutes') then return waitmsg; end if;
   if octet_length(pw)>72 or not exists(select 1 from arena.gate g where g.passhash=extensions.crypt(pw,g.passhash)) then return '{"error":"gate"}'; end if;
   update arena.people set helper=true where id=p.id returning * into p;
  elsif a='lock' then
   update arena.people set helper=false where id=p.id returning * into p;
  elsif a in ('members','block','rotate','signout_member') then
   if not p.owner then return denied;end if;
   if a='signout_member' then
    update arena.people set session_hash=null,expires=null,helper=false,active=false,
    total_secs=total_secs+case when active and seen>now()-interval '100 seconds' then greatest(0,extract(epoch from now()-seen)::int) else 0 end
    where id=(req->>'id')::uuid and not owner;
   elsif a='block' then
    update arena.people set blocked=(req->>'blocked')::boolean,helper=false where id=(req->>'id')::uuid and not owner;
   elsif a='rotate' then
    if length(pw)<10 or octet_length(pw)>72 then return bad;end if;
    update arena.gate set passhash=extensions.crypt(pw,extensions.gen_salt('bf',11));
    update arena.people set helper=false where helper;
   end if;
   select jsonb_agg(jsonb_build_object('id',id,'name',people.nickname,'email',email,'owner',owner,'helper',helper and expires>now(),
    'sessionOpen',coalesce(expires>now(),false),'protected',recovery is not null,'player',prefs->>'player','blocked',blocked,'created',created_at,'login',last_login,'seen',seen,'online',coalesce(active and expires>now() and seen>now()-interval '100 seconds',false),
    'total',total_secs,'run',run_secs) order by seen desc nulls last) into v from arena.people;
   return jsonb_build_object('members',v);
  elsif a in ('permit','archive','save','history') then
   if not (p.owner or (p.helper and not p.blocked)) then return denied;end if;
   if t is null or t !~ '^#[0289PYLQGRJCUV]{3,15}$' then return bad;end if;
   if a='permit' then
    if not arena.allowed('wars'||p.id,30,'1 minute') then return waitmsg;end if;
    return '{"ok":true}';
   elsif a='archive' then
    for v in select * from jsonb_array_elements(req->'wars') loop
     insert into arena.wars as w(tag,wid,ends,data) values(t,v->>'id',v->>'end',v)
     on conflict(tag,wid) do update set data=excluded.data,updated=now()
      where w.data->>'state'<>'warEnded' or excluded.data->>'state'='warEnded';
    end loop;
   elsif a='save' then
    version:=(req->>'rev')::int;
    if version=0 then
     insert into arena.plans(tag,data,editor) values(t,req->'plan',p.nickname) on conflict do nothing;
    else
     update arena.plans set data=req->'plan',rev=rev+1,editor=p.nickname,updated=now() where tag=t and rev=version;
    end if;
    if not found then return '{"error":"conflict"}'; end if;
   end if;
   select jsonb_build_object('data',data,'editor',editor,'rev',rev,'updated',updated) into result from arena.plans where tag=t;
   select coalesce(jsonb_agg(z.data order by z.ends desc),'[]'::jsonb) into v from
    (select data,ends from arena.wars where tag=t order by ends desc limit 60) z;
   return jsonb_build_object('wars',v,'plan',result);
  else return bad;
  end if;
 end if;
 if a in ('signup','recover','change') then
  code:=upper(encode(extensions.gen_random_bytes(16),'hex'));
  update arena.people set recovery=encode(extensions.digest(code,'sha256'),'hex') where id=p.id;
 end if;
 return jsonb_strip_nulls(jsonb_build_object('name',p.nickname,'email',p.email,'owner',p.owner,'helper',p.helper,'blocked',p.blocked,
 'prefs',case when a='pulse' then null else p.prefs end,'change',p.needs_change,'session',secret,'code',code));
end $$;
revoke all on function public.la_request(jsonb) from public,anon,authenticated;
grant execute on function public.la_request(jsonb) to service_role;

-- Check each player request before the response cache and upstream traffic.
create function public.la_membership(session_token text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists (
  select 1 from arena.people
  where session_hash=encode(extensions.digest(session_token,'sha256'),'hex')
    and expires>now() and not needs_change
 );
$$;
revoke all on function public.la_membership(text) from public,anon,authenticated;
grant execute on function public.la_membership(text) to service_role;

-- Verify the session and refresh presence before returning this member's preferences.
create function public.la_resume(req jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 session_token text:=req->>'session';
 profile jsonb;
 settings jsonb;
begin
 if session_token is null or session_token !~ '^[a-f0-9]{64}$' then
  return '{"error":"expired"}'::jsonb;
 end if;
 profile := public.la_request(jsonb_build_object('action','pulse','ip',req->>'ip','session',session_token,'active',true));
 if profile ? 'error' then return profile; end if;
 select p.prefs into settings from arena.people p
 where p.session_hash=encode(extensions.digest(session_token,'sha256'),'hex') and p.expires>now() and not p.needs_change;
 if not found then return '{"error":"expired"}'::jsonb; end if;
 return profile || jsonb_build_object('prefs',settings);
end $$;
revoke all on function public.la_resume(jsonb) from public,anon,authenticated;
grant execute on function public.la_resume(jsonb) to service_role;
