-- A menu can remain published during a special-hours closure. Keep the dated
-- notice authoritative, including for old server data and offline app bundles.
insert into benson_private.catalog_rules(name,value) values ('cafe-closures',
'[{"cafe":"fresh-bytes","start":"2026-11-23","end":"2026-11-27","message":"Closed for Thanksgiving break","source":"https://scudining.cafebonappetit.com/cafe/fresh-bytes/2026-11-26/"}]')
on conflict(name) do update set value=excluded.value;

create function benson_private.known_cafe_closure(cafe text, d date)
returns text language sql stable set search_path=pg_catalog,benson_private as $$
  select notice->>'message' from catalog_rules r,
    lateral jsonb_array_elements(r.value) notice
  where r.name='cafe-closures' and notice->>'cafe'=cafe
    and d between (notice->>'start')::date and (notice->>'end')::date limit 1
$$;

create function benson_private.close_cafe(cafe text, d date, message text, captured timestamptz)
returns integer language plpgsql set search_path=pg_catalog,benson_private as $$
declare c uuid;
begin
  select id into strict c from public.cafes where source_key=cafe;
  perform pg_advisory_xact_lock(hashtext('benson catalog '||cafe),d-date '2000-01-01');
  update public.menu_offerings o set is_listed=false from public.menu_services s
    where s.id=o.menu_service_id and s.cafe_id=c and s.service_date=d and o.is_listed;
  update public.menu_services set status='unpublished',closure_message=null
    where cafe_id=c and service_date=d;
  insert into public.menu_services(cafe_id,service_date,source_key,name,status,closure_message,last_successful_sync_at)
    values(c,d,'cafe-closure','Closure','closed',message,captured)
    on conflict(cafe_id,service_date,source_key) do update set status='closed',
      starts_at=null,ends_at=null,closure_message=excluded.closure_message,last_successful_sync_at=captured;
  return 0;
end $$;

-- Match a dated "Café Closed" notice only. "Currently Closed" is a clock
-- status, not evidence of a whole-day closure. Unrecognized notices do not
-- turn missing menu data into a successful publication.
create function benson_private.published_cafe_closure(page text, d date)
returns text language plpgsql immutable set search_path=pg_catalog,benson_private as $$
declare block text; row text; plain text; span text[]; first_day date; last_day date; reason text;
begin
  for block in select m[1] from regexp_matches(page,
    $re$<div[^>]*class=["']cafe-hours-special["'][^>]*>(.*?)</div>$re$,'gs') m loop
    reason:=substring(block from $re$<i[^>]*class=["']cafe-hour-message["'][^>]*>([^<]+)</i>$re$);
    for row in select m[1] from regexp_matches(block,'<li[^>]*>(.*?)</li>','gs') m loop
      plain:=regexp_replace(replace(replace(row,'&nbsp;',' '),'&eacute;','é'),'<[^>]*>',' ','g');
      span:=regexp_match(plain,$re$Caf[eé][[:space:]]+Closed[[:space:]]+([A-Za-z]+)[[:space:]]+([0-9]{1,2})(?:[[:space:]]*[-–][[:space:]]*([0-9]{1,2}))?[[:space:]]*$re$,'i');
      if span is null then continue; end if;
      first_day:=to_date(extract(year from d)::text||' '||span[1]||' '||span[2],'YYYY Month DD');
      last_day:=to_date(extract(year from d)::text||' '||span[1]||' '||coalesce(span[3],span[2]),'YYYY Month DD');
      if d between first_day and last_day then
        return case when nullif(trim(reason),'') is null then 'Closed today' else 'Closed for '||trim(reason) end;
      end if;
    end loop;
  end loop;
  return null;
end $$;

alter function benson_private.ingest_catalog(text,date,jsonb,jsonb,timestamptz) rename to ingest_published_catalog;
create function benson_private.ingest_catalog(cafe text, d date, items jsonb, parts jsonb, captured timestamptz default clock_timestamp())
returns integer language plpgsql set search_path=pg_catalog,benson_private as $$
declare message text;
begin
  message:=known_cafe_closure(cafe,d);
  if message is not null then return close_cafe(cafe,d,message,captured); end if;
  return ingest_published_catalog(cafe,d,items,parts,captured);
end $$;

create or replace function benson_private.sync_cafe(cafe text, d date)
returns text language plpgsql set search_path=pg_catalog,benson_private as $$
declare
  url text := 'https://scudining.cafebonappetit.com/cafe/'||cafe||'/'||d||'/';
  c uuid; run uuid; response benson_private.http_response; items jsonb; parts jsonb;
  seen int; holiday jsonb; message text;
begin
  select id into strict c from public.cafes where source_key=cafe;
  if not pg_try_advisory_xact_lock(hashtext('benson catalog '||cafe),d-date '2000-01-01') then return 'already running'; end if;
  insert into public.sync_runs(cafe_id,service_date,source_url) values(c,d,url) returning id into run;
  begin
    message:=known_cafe_closure(cafe,d);
    select value->cafe->d::text into holiday from catalog_rules where name='holiday';
    if message is null and holiday is distinct from '{}'::jsonb then
      perform set_config('http.curlopt_timeout_ms','25000',true);
      select * into response from benson_private.http_get(url);
      if response.status <> 200 or position('site-panel__cafenav-days-trigger' in response.content)=0 then
        raise exception 'Unverified menu response (HTTP %)',response.status;
      end if;
      message:=published_cafe_closure(response.content,d);
      if message is not null then
        -- Closure pages need not have menu dayparts or data-end-date. Verify
        -- the requested day appears in the café's navigation instead.
        if position(url in response.content)=0 then raise exception 'Unverified closure date'; end if;
      else
        if (select array_agg(distinct m[1]) from regexp_matches(response.content,'data-end-date="([0-9-]+)"','g') m)
           is distinct from array[to_char(d,'YYYY-MM-DD')] then
          raise exception 'Unverified menu date';
        end if;
        items:=substring(response.content from $re$Bamco\.menu_items\s*=\s*([^\r\n]+);[ \t]*[\r\n]$re$)::jsonb;
        select jsonb_agg(m[1]::jsonb) into parts from regexp_matches(response.content,
          $re$Bamco\.dayparts\['[^']+'\]\s*=\s*([^\r\n]+);[ \t]*[\r\n]$re$,'g') m;
      end if;
    end if;
    if message is not null then seen:=close_cafe(cafe,d,message,clock_timestamp());
    else seen:=ingest_catalog(cafe,d,items,parts); end if;
    update public.sync_runs set status='succeeded',completed_at=clock_timestamp(),
      raw_payload=jsonb_build_object('items',items,'dayparts',parts,'closed',message is not null or coalesce(holiday='{}'::jsonb,false),
        'closure_message',message,'catalog_expansion',true) where id=run;
    return case when message is not null then message else 'published '||seen||' placements' end;
  exception when others then
    update public.sync_runs set status='failed',completed_at=clock_timestamp(),error_message=sqlerrm where id=run;
    return 'failed: '||sqlerrm;
  end;
end $$;

revoke all on function benson_private.known_cafe_closure(text,date),
  benson_private.close_cafe(text,date,text,timestamptz),
  benson_private.published_cafe_closure(text,date),
  benson_private.ingest_catalog(text,date,jsonb,jsonb,timestamptz) from public,anon,authenticated;

-- Repair already-published lunch rows without waiting for the next daily job.
select benson_private.close_cafe('fresh-bytes',d::date,'Closed for Thanksgiving break',clock_timestamp())
from generate_series('2026-11-23'::date,'2026-11-27'::date,interval '1 day') d;
