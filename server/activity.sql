-- Apply after plus.sql. Keep one counter per member and operation. No request bodies or search targets.
alter table arena.people add column banned boolean not null default false,
 add constraint banned_has_no_login check (not banned or (not owner and session_hash is null and not helper and not active));
create table arena.activity(
 person uuid not null references arena.people(id) on delete cascade,
 op text not null, hits bigint not null default 1, today bigint not null default 1,
 day_key date not null, last_at timestamptz not null default now(),primary key(person,op));
alter table arena.activity enable row level security;
revoke all on arena.activity from public,anon,authenticated;
create function arena.hit(uid uuid,kind text) returns void language sql set search_path='' as $$
 insert into arena.activity as a(person,op,day_key) values(uid,kind,(now() at time zone 'Europe/Istanbul')::date)
 on conflict(person,op) do update set hits=a.hits+1,today=case when a.day_key=excluded.day_key then a.today+1 else 1 end,
 day_key=excluded.day_key,last_at=now()
$$;
create function public.la_read_level(session_token text,kind text) returns integer
 language plpgsql security definer set search_path='' as $$
declare p arena.people; lvl int;
begin
 select * into p from arena.people where session_hash=encode(extensions.digest(session_token,'sha256'),'hex')
 and expires>now() and not needs_change and not banned for key share;
 if not found then return null;end if;
 lvl:=arena.level_of(p);
 if kind in ('league','group_logs','player_log','leaders','battles') then perform arena.hit(p.id,kind);end if;
 return lvl;
end $$;
create function public.la_console(req jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare act text:=req->>'action';op text:=req->>'op'; me arena.people; target arena.people; result jsonb;
 list jsonb; denied jsonb:='{"error":"restricted"}'; uid uuid; kind text;
begin
 if act in ('login','recover') then
  if exists(select 1 from arena.people where email=lower(btrim(req->>'email')) and banned) then return '{"error":"login"}';end if;
 end if;
 if act in ('ban','unban','delete_member') then
  select * into me from arena.people where session_hash=encode(extensions.digest(req->>'session','sha256'),'hex')
    and expires>now() and owner and not banned and not needs_change for update;
  if not found then return denied;end if;
  if not arena.allowed('manage'||me.id,24,'1 minute') then return '{"error":"slow"}';end if;
  select * into target from arena.people where id=(req->>'id')::uuid and not owner and id<>me.id for update;
  if not found then return denied;end if;
  if act='ban' then
    update arena.people set banned=true,active=false,helper=false,expires=null,session_hash=null,
     total_secs=total_secs+case when active and seen>now()-interval '100 seconds' then greatest(0,extract(epoch from now()-seen)::int) else 0 end
     where id=target.id;
  elsif act='unban' then update arena.people set banned=false where id=target.id;
  else
   if not arena.allowed('remove'||me.id,6,'15 minutes') then return '{"error":"slow"}';end if;
   if lower(trim(req->>'email')) is distinct from target.email or coalesce(req->>'current','')='' or octet_length(req->>'current')>72
     or extensions.crypt(req->>'current',me.passhash) is distinct from me.passhash then return '{"error":"delete_check"}';end if;
   if exists(select 1 from arena.orders where person=target.id and status in ('asked','sent','reported','approved')) then return '{"error":"order_protected"}';end if;
   delete from arena.questions where person=target.id;
   delete from arena.villages where person=target.id;
   delete from arena.orders where person=target.id;
   update arena.layouts set creator=null where creator=target.id;
   delete from arena.people where id=target.id and not owner;
  end if;
  result:=public.la_request(req||'{"action":"members"}'::jsonb);
 elsif act in ('login','signup','resume','recover','change','pulse','unlock','lock','plus') then
  result:=public.la_portal(req);
 elsif act in ('logout','preferences','members','block','rotate','signout_member','permit','archive','save','history') then
  result:=public.la_request(req);
 else return denied;
 end if;
 if result ? 'error' then return result;end if;
 if act='permit' and req->>'source' in ('clan','past','round','season') then kind:=req->>'source';
 elsif act='plus' and not (req ? 'snapshot') and op in ('layouts','village','questions','shop','orders') then kind:=op;
 elsif act='history' then kind:='history';
 elsif act in ('members','block','rotate','signout_member','ban','unban','delete_member') then kind:='members';
 end if;
 if kind is not null then
  select id into uid from arena.people where session_hash=encode(extensions.digest(req->>'session','sha256'),'hex') and not banned and expires>now();
  if uid is not null then perform arena.hit(uid,kind);end if;
 end if;
 if result ? 'members' then
  select coalesce(jsonb_agg(m.item||jsonb_build_object('banned',p.banned,'usage',coalesce(a.data,'[]'::jsonb)) order by m.num),'[]'::jsonb) into list
  from jsonb_array_elements(result->'members') with ordinality as m(item,num)
  join arena.people p on p.id=(m.item->>'id')::uuid
  left join lateral (
   select jsonb_agg(jsonb_build_object('op',oprow.op,'hits',hits,'today',case when day_key=(now() at time zone 'Europe/Istanbul')::date then today else 0 end,'at',last_at) order by last_at desc) data
      from arena.activity oprow where person=p.id
  ) a on true;
  return jsonb_build_object('members',list);
 end if;
 return result;
end $$;
revoke all on function arena.hit(uuid,text),public.la_read_level(text,text),public.la_console(jsonb) from public,anon,authenticated;
grant execute on function public.la_read_level(text,text),public.la_console(jsonb) to service_role;
