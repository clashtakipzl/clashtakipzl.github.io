-- Apply after activity.sql. Only the authenticated edge function calls this RPC.
create table arena.defense_maps(
 grp text not null, season text not null, player text not null,
 link text, shot bytea, editor uuid references arena.people(id) on delete set null,
 revision uuid not null default gen_random_uuid(), changed timestamptz not null default now(),
 primary key(grp,season,player),check(link is not null or shot is not null));
create index defense_map_expiry on arena.defense_maps(changed);
alter table arena.defense_maps enable row level security;
revoke all on arena.defense_maps from public,anon,authenticated;
create function public.la_defense(req jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 p arena.people; rec arena.defense_maps; op text:=req->>'op'; g text:=req->>'group'; y text:=req->>'season';
 t text:=req->>'tag'; url text:=nullif(req->>'link',''); img bytea; items jsonb;
 bad jsonb:='{"error":"bad_input"}'; denied jsonb:='{"error":"restricted"}';
begin
 select * into p from arena.people where session_hash=encode(extensions.digest(req->>'session','sha256'),'hex')
  and expires>now() and not needs_change and not banned for share;
 if not found then return '{"error":"expired"}';end if;
 if arena.level_of(p)<3 then return denied;end if;
 if not arena.allowed('maps'||p.id,45,'1 minute') then return '{"error":"slow"}';end if;
 if coalesce(g,'')!~'^#[0289PYLQGRJCUV]{3,15}$' or coalesce(y,'')!~'^[0-9-]{1,24}$' then return bad;end if;
 perform arena.hit(p.id,'defense_maps');
 if op='list' then
  select jsonb_agg(jsonb_build_object('tag',player,'photo',shot is not null,'link',link,'revision',revision,'date',changed)) into items
   from arena.defense_maps where grp=g and season=y;
  return jsonb_build_object('items',coalesce(items,'[]'::jsonb));
 end if;
 if coalesce(t,'')!~'^#[0289PYLQGRJCUV]{3,15}$' then return bad;end if;
 if op='get' then
  select * into rec from arena.defense_maps where grp=g and season=y and player=t;
  return jsonb_build_object('photo',replace(encode(rec.shot,'base64'),chr(10),''),'link',rec.link,'revision',rec.revision,'date',rec.changed);
 end if;
 if not(p.owner or (p.helper and not p.blocked)) then return denied;end if;
 if not arena.allowed('mapEdit'||p.id,20,'1 minute') then return '{"error":"slow"}';end if;
 perform pg_advisory_xact_lock(6076423);
 select * into rec from arena.defense_maps where grp=g and season=y and player=t;
 if rec.revision::text is distinct from nullif(req->>'revision','') then return '{"error":"conflict"}';end if;
 if op='remove' then
  delete from arena.defense_maps where grp=g and season=y and player=t;
  return '{"ok":true}';
 elsif op is distinct from 'save' then return bad;
 end if;
 if url is not null and url !~ '^https://link[.]clashofclans[.]com/([a-zA-Z-]{2,8}/?)?[?]action=OpenLayout&id=[A-Za-z0-9%:_=-]{5,200}$' then return bad;end if;
 if req->>'photo'='keep' then img:=rec.shot;
 elsif nullif(req->>'photo','') is not null then
  if length(req->>'photo')>320000 then return bad;end if;
  img:=decode(req->>'photo','base64');
  if substring(img,1,3)<>decode('ffd8ff','hex') or substring(img,length(img)-1,2)<>decode('ffd9','hex') then return bad;end if;
 end if;
 if url is null and img is null then return bad;end if;
 delete from arena.defense_maps where changed<now()-interval '35 days';
 if rec.revision is null and (select count(*) from arena.defense_maps)>=350 then return '{"error":"full"}';end if;
 insert into arena.defense_maps(grp,season,player,link,shot,editor) values(g,y,t,url,img,p.id)
 on conflict(grp,season,player) do update set link=excluded.link,shot=excluded.shot,editor=p.id,changed=now(),revision=gen_random_uuid()
 returning * into rec;
 return jsonb_build_object('revision',rec.revision,'date',rec.changed);
exception when invalid_parameter_value or invalid_text_representation then return bad;
end $$;
revoke all on function public.la_defense(jsonb) from public,anon,authenticated;
grant execute on function public.la_defense(jsonb) to service_role;
