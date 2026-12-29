-- Run after defense.sql on LigArena. No API key, session or player data in cron.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create table arena.research_queue (
 th int primary key check(th in(18,19)), ticket uuid unique, issued timestamptz,
 request_id bigint, finished timestamptz, found int
);
create table arena.catalog (
 th int not null check(th in(18,19)), link text primary key, source text not null,
 kind text not null check(kind in('air','ground','mixed')), seen timestamptz not null
);
alter table arena.research_queue enable row level security;
alter table arena.catalog enable row level security;
revoke all on arena.research_queue,arena.catalog from public,anon,authenticated;
create function arena.research_start(town int) returns bigint language plpgsql set search_path='' as $$
declare code uuid:=gen_random_uuid(); rid bigint;
begin
 insert into arena.research_queue(th,ticket,issued) values(town,code,now())
 on conflict(th) do update set ticket=excluded.ticket, issued=now()
 where arena.research_queue.issued < now()-interval '5 minutes';
 if not found then return null; end if;
 select net.http_post(url:='https://vhfwytsguugetlhnveox.supabase.co/functions/v1/defense',
   body:=jsonb_build_object('ticket',code),headers:='{"Content-Type":"application/json","X-Research":"scheduled"}'::jsonb,
   timeout_milliseconds:=25000) into rid;
 update arena.research_queue set request_id=rid where th=town;
 return rid;
end$$;
revoke all on function arena.research_start(int) from public,anon,authenticated;
create function public.la_research(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare town int; n int; res jsonb;
begin
 if p->>'op'='claim' then
  update arena.research_queue set ticket=null where ticket=(p->>'ticket')::uuid
   and issued>now()-interval '90 seconds' returning th into town;
  return jsonb_build_object('th',town);
 end if;
 town:=(p->>'th')::int;
 if town is null or town not in(18,19) then return '{}'::jsonb; end if;
 if p->>'op'='record' then
  insert into arena.catalog(th,link,source,kind,seen)
  select distinct on (a->>'link') town,a->>'link',a->>'source',a->>'type',now()
  from jsonb_array_elements(p->'items') a
  where a->>'type' in ('air','ground','mixed')
    and a->>'source' ~ '^https://clashcodes[.]com/[a-z0-9-]{5,155}$'
    and a->>'link' ~ ('^https://link[.]clashofclans[.]com/([a-zA-Z-]{2,8}/?)?[?]action=OpenLayout&id=TH'||town||'%3A(HV|WB)%3A[A-Za-z0-9_-]{16,100}$')
  limit 20 on conflict(link) do update set seen=now(),source=excluded.source,kind=excluded.kind;
  get diagnostics n=row_count;
  update arena.research_queue set finished=now(),found=n where th=town;
  delete from arena.catalog where seen<now()-interval '7 days';
  return jsonb_build_object('found',n);
 end if;
 if p->>'op'='read' then
  select jsonb_build_object('items',jsonb_agg(jsonb_build_object('link',c.link,'th',c.th,'type',c.kind,'source',c.source)
    order by c.seen desc,c.link),'checked',floor(extract(epoch from max(c.seen))*1000))
   into res from (select * from arena.catalog where th=town and seen>now()-interval '7 days' order by seen desc,link limit 60)c;
  return res;
 end if;
 return '{}'::jsonb;
end$$;
revoke all on function public.la_research(jsonb) from public,anon,authenticated;
grant execute on function public.la_research(jsonb) to service_role;
