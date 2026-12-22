-- Run after arena.sql and initial owner setup. Sales require separate, explicit configuration.
create table arena.store(
 singleton boolean primary key default true check(singleton), merchant uuid not null unique references arena.people(id),
 enabled boolean not null default false,
 host text check(host ~ '^https://[a-z0-9.-]+$' and host !~ '(^|[./])github[.]io$'),
 check(not enabled or host is not null));
insert into arena.store(merchant) select id from arena.people where owner;
create table arena.orders(
 id uuid primary key default gen_random_uuid(), person uuid not null references arena.people(id),
 tier smallint not null check(tier between 1 and 3),
 amount int generated always as (case tier when 1 then 50 when 2 then 100 else 200 end) stored,
 status text not null default 'asked' check(status in ('asked','sent','reported','approved','rejected','cancelled')),
 bank_message text, payment_message text, iban text, recipient text, created timestamptz not null default now(), replied timestamptz, reported timestamptz,
 resolved timestamptz, reviewer uuid references arena.people(id), starts timestamptz, ends timestamptz,
 check((status='approved')=(starts is not null and ends is not null)),
 check ((status in ('sent','reported'))=(iban is not null and recipient is not null)));
create unique index single_pending on arena.orders(person) where status in ('asked','sent','reported');
create index person_until on arena.orders(person,ends desc);
create index recent_orders on arena.orders(created desc);
create table arena.layouts(
 id uuid primary key default gen_random_uuid(),label text not null,th int not null check(th between 1 and 30),url text not null unique,
 added timestamptz not null default now(),creator uuid references arena.people(id));
create table arena.villages(
 person uuid not null references arena.people(id),tag text not null, stamp date not null default (now() at time zone 'Europe/Istanbul')::date,
 snapshot jsonb not null, primary key(person,tag,stamp));
create table arena.questions(
 id uuid primary key default gen_random_uuid(), person uuid not null references arena.people(id),ticket uuid references arena.orders(id),
 subject text not null,answer text,asked timestamptz not null default now(),answered timestamptz);
create index person_questions on arena.questions(person,asked desc);
alter table arena.store enable row level security;
alter table arena.orders enable row level security;
alter table arena.layouts enable row level security;
alter table arena.villages enable row level security;
alter table arena.questions enable row level security;
revoke all on arena.store,arena.orders,arena.layouts,arena.villages,arena.questions from public,anon,authenticated;

create function arena.level_of(p arena.people) returns int language sql stable set search_path='' as $$
 select case when p.owner or (p.helper and not p.blocked) then 3
  else coalesce((select max(tier) from arena.orders where person=p.id and status='approved' and starts<=now() and ends>now()),0) end
$$;
create function public.la_access(session_token text) returns integer language sql stable security definer set search_path='' as $$
 select arena.level_of(p) from arena.people p where p.session_hash=encode(extensions.digest(session_token,'sha256'),'hex')
  and p.expires>now() and not p.needs_change
$$;
create function public.la_portal(req jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 op text:=req->>'op'; act text:=req->>'action'; tok text:=req->>'session'; who arena.people; cfg arena.store;
 oid uuid; active_order arena.orders; ord arena.orders; manager boolean; boss boolean; selling boolean; lvl int;
 payload jsonb; rows jsonb; total int; num int; acc text; dest text; msg text:=trim(req->>'text'); link text:=req->>'link';
 t text:=req->>'tag'; no jsonb:='{"error":"restricted"}'; bad jsonb:='{"error":"bad_input"}';
begin
 if act in ('login','signup','pulse','unlock','lock','resume','recover','change') then
  payload:=case when act='resume' then public.la_resume(req) else public.la_request(req) end;
  if payload ? 'error' or payload->>'change'='true' then return payload; end if;
  tok:=coalesce(payload->>'session',tok);
 elsif act is distinct from 'plus' then return no;
 end if;
 select * into who from arena.people where session_hash=encode(extensions.digest(tok,'sha256'),'hex')
  and expires>now() and not needs_change for update;
 if not found then return '{"error":"expired"}'; end if;
 select * into cfg from arena.store;
 boss:=coalesce(who.owner and cfg.merchant=who.id,false);
 manager:=who.owner or (who.helper and not who.blocked);
 selling:=coalesce(cfg.enabled and cfg.host=req->>'origin',false);
 lvl:=arena.level_of(who);
 select * into active_order from arena.orders where person=who.id and status='approved' and starts<=now() and ends>now() order by ends desc limit 1;
 if act<>'plus' then
  return payload || jsonb_build_object('level',lvl,'sales',selling,'merchant',boss,'until',active_order.ends,
   'bill',case when selling and boss then (select jsonb_build_object(
      'asked',count(*) filter(where status='asked'),'reported',count(*) filter(where status='reported'),
      'last',max(coalesce(reported,created))) from arena.orders where status in ('asked','reported'))
     when selling and not manager then (select jsonb_build_object('status',status,'last',coalesce(resolved,reported,replied,created))
       from arena.orders where person=who.id order by created desc limit 1) end,
   'pending',case when boss then (select count(*) from arena.orders where status in ('asked','sent','reported')) else 0 end);
 end if;
 if not arena.allowed('plus'||who.id,42,'1 minute') then return '{"error":"slow"}';end if;
 if req->>'id' is not null then
  if req->>'id' !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' then return bad;end if;
  oid:=(req->>'id')::uuid;
 end if;
 if op in ('shop','ask','orders','send','report','approve','reject','cancel') then
  if op in ('orders','send','approve','reject') and not boss then return no;end if;
  if op in ('shop','ask','report','cancel') and manager then return no; end if;
  if not selling and not (boss and op='orders') then return '{"error":"closed"}';end if;
  if op='ask' then
   if coalesce(req->>'tier','') not in ('1','2','3') then return bad;end if;
   num:=(req->>'tier')::int;
   if active_order.id is not null and active_order.tier<>num then return '{"error":"current_plan"}';end if;
   if not arena.allowed('buy'||who.id,6,'1 day') then return '{"error":"slow"}';end if;
   insert into arena.orders(person,tier) values(who.id,num) on conflict do nothing;
   if not found then return '{"error":"pending_order"}'; end if;
  elsif op not in ('orders','shop') then
   select * into ord from arena.orders where id=oid and (boss or person=who.id) for update;
   if not found then return no;end if;
   if op in ('send','report') and length(coalesce(msg,''))>300 then return bad;end if;
   if op='send' and ord.status='asked' then
    acc:=upper(regexp_replace(req->>'iban','[[:space:]]','','g'));dest:=trim(req->>'recipient');
    if coalesce(acc,'') !~ '^TR[0-9]{24}$' or length(coalesce(dest,'')) not between 3 and 100
     then return '{"error":"iban"}';end if;
    if mod((substr(acc,5)||'2927'||substr(acc,3,2))::numeric,97)<>1 then return '{"error":"iban"}';end if;
    update arena.orders set status='sent',bank_message=nullif(msg,''),iban=acc,recipient=dest,replied=now(),reviewer=who.id where id=oid;
   elsif op='report' and ord.status='sent' then
    update arena.orders set status='reported',payment_message=nullif(msg,''),reported=now() where id=oid;
   elsif op='approve' and ord.status in ('sent','reported') and req->>'confirmed'='true' then
    select greatest(now(),max(ends)) into ord.starts from arena.orders where person=ord.person and status='approved';
    update arena.orders set status='approved',iban=null,recipient=null,bank_message=null,payment_message=null,resolved=now(),reviewer=who.id,
     starts=ord.starts,ends=ord.starts+interval '720 hours' where id=oid;
   elsif (op='reject' and ord.status in ('asked','sent','reported')) or (op='cancel' and ord.status in ('asked','sent')) then
    update arena.orders set status=case when boss then 'rejected' else 'cancelled' end,iban=null,recipient=null,bank_message=null,payment_message=null,
      resolved=now(),reviewer=case when boss then who.id else reviewer end where id=oid;
   else return '{"error":"order_state"}';end if;
  end if;
  select jsonb_agg(to_jsonb(v) order by v.priority,v.created desc) into rows from (
   select o.id,o.status,o.amount,o.tier,o.created,o.replied,o.reported,o.resolved,o.starts,o.ends,
     case when selling then o.bank_message end as message,case when selling then o.payment_message end as response,
     case when selling then o.iban end as iban,case when selling then o.recipient end as recipient,
     case when boss then m.nickname end as name, case when boss then m.email end as email,
     case o.status when 'reported' then 0 when 'asked' then 1 when 'sent' then 2 else 3 end as priority
   from arena.orders o join arena.people m on m.id=o.person where boss or o.person=who.id
   order by priority,o.created desc limit (case when boss then 250 else 20 end)
  ) v;
  return jsonb_build_object('orders',coalesce(rows,'[]'::jsonb),'enabled',selling,'level',lvl,'until',active_order.ends);
 elsif op in ('layouts','createLayout','deleteLayout') and lvl>=3 then
  if op<>'layouts' and not manager then return no;end if;
  if op='createLayout' then
   if length(coalesce(msg,'')) not between 2 and 70 or coalesce(req->>'th','') !~ '^([1-9]|[12][0-9]|30)$'
    or coalesce(link,'') !~ '^https://link[.]clashofclans[.]com/([a-zA-Z-]{2,8}/?)?[?]action=OpenLayout&id=[A-Za-z0-9%:_=-]{5,200}$' then return bad;end if;
   insert into arena.layouts(label,th,url,creator) values(msg,(req->>'th')::int,link,who.id) on conflict do nothing;
   if not found then return '{"error":"duplicate"}';end if;
  elsif op='deleteLayout' then delete from arena.layouts where id=oid and (boss or creator=who.id);
   if not found then return no;end if;
  end if;
  select jsonb_agg(jsonb_build_object('id',id,'label',label,'th',th,'url',url,'added',added,'canRemove',boss or (manager and creator=who.id)) order by added desc) into rows from arena.layouts;
  return jsonb_build_object('items',coalesce(rows,'[]'::jsonb));
 elsif op in ('questions','askCoach','answer') and lvl>=3 then
  if op='answer' then
   if not manager then return no;end if;
   if length(coalesce(msg,'')) not between 2 and 800 then return bad;end if;
   update arena.questions set answer=msg,answered=now() where id=oid and answer is null;
   if not found then return '{"error":"order_state"}';end if;
  elsif op='askCoach' then
   if manager or active_order.id is null then return no;end if;
   if length(coalesce(msg,'')) not between 5 and 500 then return bad;end if;
   if (select count(*) from arena.questions where ticket=active_order.id)>=3 then return '{"error":"quota"}';end if;
   insert into arena.questions(person,ticket,subject) values(who.id,active_order.id,msg);
  end if;
  select jsonb_agg(to_jsonb(z) order by z.asked desc) into rows from (
   select q.id,q.subject,q.answer,q.asked,q.answered,m.nickname from arena.questions q join arena.people m on m.id=q.person
   where manager or q.person=who.id order by q.answer is null desc,q.asked desc limit 100) z;
  return jsonb_build_object('items',coalesce(rows,'[]'::jsonb),'left',3-(select count(*) from arena.questions where ticket=active_order.id));
 elsif op='village' and lvl>=2 then
  if coalesce(t,'') !~ '^#[0289PYLQGRJCUV]{3,15}$' then return bad;end if;
  if req ? 'snapshot' then
   if jsonb_typeof(req->'snapshot')<>'object' or pg_column_size(req->'snapshot')>60000 then return bad;end if;
   insert into arena.villages(person,tag,snapshot) values(who.id,t,req->'snapshot')
    on conflict(person,tag,stamp) do update set snapshot=excluded.snapshot;
   delete from arena.villages where person=who.id and tag=t and stamp < (now() at time zone 'Europe/Istanbul')::date - 89;
  end if;
  select jsonb_agg(jsonb_build_object('day',stamp,'data',snapshot) order by stamp desc) into rows from arena.villages where person=who.id and tag=t;
  return jsonb_build_object('items',coalesce(rows,'[]'::jsonb));
 end if;
 return no;
end $$;
revoke all on function arena.level_of(arena.people),public.la_access(text),public.la_portal(jsonb) from public,anon,authenticated;
grant execute on function public.la_access(text),public.la_portal(jsonb) to service_role;
