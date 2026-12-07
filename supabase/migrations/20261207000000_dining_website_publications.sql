-- The café information panel has its own operating hours, including on days
-- when the publisher lists no individual dishes.
alter table public.cafes add column website_info jsonb;
alter table public.menu_services add column website_verified boolean not null default false;
alter table public.menu_offerings add column website_options jsonb;
-- Legacy burger logs keep their original recipe choices. New menu publications
-- carry the publisher's own item-level pairings, including an empty object.
drop trigger burger_recipe_defaults on public.menu_offerings;
create trigger burger_recipe_defaults
before insert or update of modifier_groups, food_version_id, source_occurrence_key on public.menu_offerings
for each row when (new.website_options is null and
  new.source_occurrence_key in ('18696:23020878','18696:26412070','18696:26412088'))
execute function benson_private.set_burger_recipe_defaults();
insert into public.cafes(id, source_key, name, source_url)
values (md5('scu:cafe:cellar-market')::uuid, 'cellar-market', 'Cellar Market',
  'https://scudining.cafebonappetit.com/cafe/cellar-market/')
on conflict (source_key) do nothing;

create function benson_private.website_text(markup text)
returns text language sql immutable strict as $$
  select trim(regexp_replace(replace(replace(replace(replace(replace(replace(replace(
    regexp_replace(markup,'<[^>]+>',' ','g'),'&nbsp;',' '),'&#8217;','’'),'&#039;',''''),
    '&eacute;','é'),'&quot;','"'),'&amp;','&'),chr(160),' '),'[[:space:]]+',' ','g'))
$$;

create function benson_private.website_hours(block text)
returns jsonb language sql immutable set search_path=pg_catalog,benson_private as $$
  select coalesce(jsonb_agg(jsonb_build_object('label',website_text(m[1]),'value',website_text(m[2]))
    order by pos),'[]') from regexp_matches(block,
    $re$<span[^>]*class=["']dotted-leader-content pull-left["'][^>]*>([^<]*)</span>\s*<span[^>]*class=["']dotted-leader-content pull-right["'][^>]*>([^<]*)</span>$re$,
    'gs') with ordinality rows(m,pos)
$$;

-- Convert the site's clock strings on the service date in campus time. The
-- original text remains available for display, including unrecognized formats.
create function benson_private.website_day_hours(daily jsonb, weekly jsonb, d date, tz text)
returns jsonb language sql stable set search_path=pg_catalog,benson_private as $$
  with weekdays as (select array['Mon','Tue','Wed','Thu','Fri','Sat','Sun'] names,
    extract(isodow from d)::int weekday), weekly_rows as (
    select h, pos, regexp_match(h->>'value','^([A-Za-z]{3})(?:[-–]([A-Za-z]{3}))?,[[:space:]]*(.+)$') span
    from jsonb_array_elements(weekly) with ordinality t(h,pos)
  ), ranges as (
    select h,pos,span[3] value,weekday,array_position(names,span[1]) first_day,
      array_position(names,coalesce(span[2],span[1])) last_day from weekly_rows cross join weekdays
  ), effective as (
    select h,pos from jsonb_array_elements(daily) with ordinality t(h,pos)
    union all select jsonb_set(h,'{value}',to_jsonb(value)),pos from ranges
      where daily='[]' and mod(weekday-first_day+7,7)<=mod(last_day-first_day+7,7)
  ), parsed as (
    select h,pos,regexp_match(h->>'value',
      '^(?:Served from[[:space:]]+)?([0-9]{1,2}:[0-9]{2}[[:space:]]*[ap]m)[[:space:]]*[-–][[:space:]]*([0-9]{1,2}:[0-9]{2}[[:space:]]*[ap]m)$','i') span
    from effective
  )
  select coalesce(jsonb_agg(h || case when span is null or lower(h->>'label') in ('closed','café closed','cafe closed')
    then '{}'::jsonb else jsonb_build_object('starts_at',(d+span[1]::time) at time zone tz,
      'ends_at',((d+case when span[2]::time<=span[1]::time then 1 else 0 end)+span[2]::time) at time zone tz) end
    order by pos),'[]') from parsed
$$;

create or replace function benson_private.published_cafe_closure(page text, d date)
returns text language plpgsql immutable set search_path=pg_catalog,benson_private as $$
declare block text; row jsonb; span text[]; reason text; yr int; first_day date; last_day date;
begin
  for block in select m[1] from regexp_matches(page,
    $re$<div[^>]*?class=["']cafe-hours-special["'][^>]*?>(.*?)</div>$re$,'gs') m loop
    reason:=website_text(substring(block from $re$<i[^>]*class=["']cafe-hour-message["'][^>]*>([^<]+)</i>$re$));
    for row in select jsonb_array_elements(website_hours(block)) loop
      if lower(row->>'label') not in ('café closed','cafe closed') then continue; end if;
      span:=regexp_match(row->>'value',
        '^([A-Za-z]+) ([0-9]{1,2})(?:,? ([0-9]{4}))?(?:[[:space:]]*[-–][[:space:]]*(?:([A-Za-z]+) )?([0-9]{1,2})(?:,? ([0-9]{4}))?)?$');
      if span is null then continue; end if;
      for yr in extract(year from d)::int-1..extract(year from d)::int loop
        first_day:=to_date(coalesce(span[3],yr::text)||' '||span[1]||' '||span[2],'YYYY Month DD');
        last_day:=to_date(coalesce(span[6],span[3],yr::text)||' '||coalesce(span[4],span[1])||' '||coalesce(span[5],span[2]),'YYYY Month DD');
        if last_day<first_day and span[6] is null then last_day:=(last_day+interval '1 year')::date; end if;
        if d between first_day and last_day then
          return case when nullif(reason,'') is null then 'Closed today' else 'Closed for '||reason end;
        end if;
      end loop;
    end loop;
  end loop;
  return null;
end $$;

-- Earlier catalogs shortened some names (notably "Value Meal- ..."). Keep
-- the food identity for reviews, but give the published label its own version.
create function benson_private.website_food(item jsonb, url text, captured timestamptz)
returns uuid language plpgsql set search_path=pg_catalog,benson_private as $$
declare food public.food_versions%rowtype; version uuid; label text:=trim(item->>'label');
begin
  version:=catalog_food_publication(item,url,captured);
  select * into strict food from public.food_versions where id=version;
  if food.name=label then return version; end if;
  food.id:=gen_random_uuid();
  food.content_hash:='website-label:'||md5(jsonb_build_array(label,food.description,food.ingredients_text,
    food.published_nutrition,food.source_recipe_ids,food.dietary_tags,food.allergen_tags)::text);
  food.name:=label;
  food.source_url:=url;
  food.captured_at:=captured;
  insert into public.food_versions select food.*
    on conflict(food_item_id,content_hash) do nothing returning id into version;
  if version is null then
    select f.id into strict version from public.food_versions f
      where f.food_item_id=food.food_item_id and f.content_hash=food.content_hash;
  end if;
  return version;
end $$;

-- Replace just this verified café/day. Reuse existing food identities and
-- offering keys so logs, reviews, and links survive repeated publications.
create or replace function benson_private.ingest_catalog(cafe text, d date, items jsonb, parts jsonb,
  captured timestamptz default clock_timestamp())
returns integer language plpgsql set search_path=pg_catalog,benson_private as $$
declare
  venue public.cafes%rowtype; kitchen uuid; service uuid; version uuid;
  part jsonb; st jsonb; item jsonb; item_id text; station_key text; station_name text;
  period text; section text; url text; pairings jsonb; position integer := 0;
begin
  select * into strict venue from public.cafes where source_key=cafe;
  url:='https://scudining.cafebonappetit.com/cafe/'||cafe||'/'||d||'/';
  if jsonb_typeof(items) is distinct from 'object' or jsonb_typeof(parts) is distinct from 'array' then
    raise exception 'Invalid menu publication for % on %',cafe,d;
  end if;
  perform pg_advisory_xact_lock(hashtext('benson catalog '||cafe),d-date '2000-01-01');
  update public.menu_offerings o set is_listed=false from public.menu_services s
    where o.menu_service_id=s.id and s.cafe_id=venue.id and s.service_date=d and o.is_listed;
  update public.menu_services set status='unpublished',station_extras='{}',closure_message=null
    where cafe_id=venue.id and service_date=d;
  for part in select jsonb_array_elements(parts) loop
    -- Retain the app's meal keys. The website panel keeps the original labels.
    period:=case when part->>'label'='Open' or cafe='mission-bakery' then 'All Day'
                 when part->>'label'='Lunch Tapas Menu' then 'Lunch' else part->>'label' end;
    if nullif(period,'') is null or nullif(part->>'starttime','') is null or nullif(part->>'endtime','') is null
      or jsonb_typeof(part->'stations') is distinct from 'array' then raise exception 'Incomplete daypart'; end if;
    if lower(period)='closed' then continue; end if;
    service:=catalog_service(venue.id,d,jsonb_build_array(period,part->>'starttime',part->>'endtime'),captured);
    for st in select jsonb_array_elements(part->'stations') loop
      station_key:=case when cafe='marketplace-2' then st->>'id' else cafe end;
      station_name:=case when cafe='marketplace-2' then st->>'label'
                         when cafe='mission-bakery' then 'Mission Bakery' else venue.name end;
      insert into public.stations(cafe_id,source_key,name) values(venue.id,station_key,station_name)
        on conflict(cafe_id,source_key) do update set name=excluded.name returning id into kitchen;
      if nullif(st->>'id','') is null or jsonb_typeof(st->'items') is distinct from 'array' then
        raise exception 'Incomplete station'; end if;
      for item_id in select jsonb_array_elements_text(st->'items') loop
        item:=items->item_id;
        if nullif(item->>'label','') is null or item->>'id' is distinct from item_id then
          raise exception 'Missing published item %',item_id; end if;
        version:=website_food(item,url,captured);
        section:=case when cafe='marketplace-2' then nullif(item->>'sub_station','') else st->>'label' end;
        pairings:=case when jsonb_typeof(item->'options')='object' then (item->'options') ||
          jsonb_strip_nulls(jsonb_build_object('connector',nullif(item->>'connector',''))) else '{}'::jsonb end;
        position:=position+1;
        insert into public.menu_offerings(cafe_id,menu_service_id,station_id,food_version_id,
          source_occurrence_key,menu_section,price,sort_order,last_seen_at,serving_options,modifier_groups,website_options,menu_source_url,is_special)
        values(venue.id,service,kitchen,version,
          (case when cafe='mission-bakery' and not exists(
            select from jsonb_array_elements(part->'stations') other
              where other->>'id'<>st->>'id' and (other->'items') ? item_id
          ) then cafe else st->>'id' end)||':'||item_id,
          section,item_price(item->>'price'),position,captured,sizes(item),'[]',pairings,url,coalesce(item->>'special'='1',false))
        on conflict(menu_service_id,source_occurrence_key) do update set
          station_id=excluded.station_id,food_version_id=excluded.food_version_id,menu_section=excluded.menu_section,
          price=excluded.price,sort_order=excluded.sort_order,last_seen_at=captured,serving_options=excluded.serving_options,
          modifier_groups=excluded.modifier_groups,website_options=excluded.website_options,
          menu_source_url=excluded.menu_source_url,is_special=excluded.is_special,is_listed=true;
      end loop;
    end loop;
  end loop;
  if exists (
    select jsonb_object_keys(items)
    except select jsonb_array_elements_text(station->'items') from jsonb_array_elements(parts) p
      cross join lateral jsonb_array_elements(p->'stations') station
  ) then raise exception 'Menu items without dated placements for % on %',cafe,d; end if;
  return position;
end $$;

create or replace function benson_private.sync_cafe(cafe text, d date)
returns text language plpgsql set search_path=pg_catalog,benson_private as $$
declare
  base text := 'https://scudining.cafebonappetit.com/cafe/'||cafe||'/';
  url text := base||d||'/';
  c uuid; tz text; request_path text; run uuid; response benson_private.http_response; page text; panel text; title text; summary text;
  items jsonb; parts jsonb; daily jsonb; weekly jsonb; special jsonb; next_window jsonb; dates text[]; message text;
  captured timestamptz; seen integer;
begin
  select id,timezone into strict c,tz from public.cafes where source_key=cafe and source_url=base;
  if not pg_try_advisory_xact_lock(hashtext('benson catalog '||cafe),d-date '2000-01-01') then return 'already running'; end if;
  insert into public.sync_runs(cafe_id,service_date,source_url) values(c,d,url) returning id into run;
  begin
    perform set_config('http.curlopt_timeout_ms','25000',true);
    select * into response from benson_private.http_get(url);
    page:=response.content;
    if response.status is distinct from 200 or position('site-panel__cafenav-days-trigger' in page)=0
      or substring(page from $re$<link rel="canonical" href="([^"]+)"$re$) is distinct from base then
      raise exception 'Unverified café response (HTTP %)',response.status; end if;
    panel:=substring(page from $re$<div class="site-panel__cafeinfo-inner">(.*?)</section>$re$);
    title:=website_text(substring(panel from $re$<h2[^>]*site-panel__cafeinfo-title[^>]*>([^<]+)</h2>$re$));
    if nullif(title,'') is null then raise exception 'Missing café information'; end if;
    select array_agg(distinct m[1]) into dates from regexp_matches(page,'data-end-date="([0-9-]+)"','g') m;
    -- Hours-only pages lack daypart dates. The WordPress request path identifies
    -- the selected day; a date elsewhere in the navigation does not.
    request_path:=substring(page from $re$name="_wp_http_referer" value="([^"]+)"$re$);
    if (dates is not null and dates<>array[d::text]) or (dates is null and request_path is null)
      or request_path <> '/cafe/'||cafe||'/'||d||'/' then
      raise exception 'Unverified menu date'; end if;
    daily:=website_hours(substring(panel from $re$<ul class="site-panel__cafeinfo-hours">(.*?)</ul>$re$));
    weekly:=website_hours(substring(panel from $re$>Weekly Schedule</p>\s*?<ul[^>]*?>(.*?)</ul>$re$));
    select coalesce(jsonb_agg(website_text(m[1]) order by pos),'[]') into special from regexp_matches(panel,
      $re$<div[^>]*?class=["']cafe-hours-special["'][^>]*?>(.*?)</div>$re$,'gs') with ordinality rows(m,pos);
    summary:=website_text(substring(panel from $re$<div class="site-panel__cafeinfo-summary"[^>]*?>(.*?)</div>$re$));
    daily:=website_day_hours(daily,weekly,d,tz);
    -- Forecast the next opening from the published weekly schedule only when
    -- there is no special-hours notice that could supersede it.
    if special='[]' then
      select h into next_window from generate_series(1,7) n
        cross join lateral jsonb_array_elements(website_day_hours('[]',weekly,d+n,tz)) h
        where h ? 'starts_at' order by (h->>'starts_at')::timestamptz limit 1;
    end if;
    message:=published_cafe_closure(panel,d);
    if message is null and daily<>'[]' and not exists (
      select from jsonb_array_elements(daily) h where lower(h->>'label') not in ('closed','café closed','cafe closed')
    ) then
      message:='Closed today'; end if;
    captured:=clock_timestamp();
    if message is not null then seen:=close_cafe(cafe,d,message,captured);
    else
      items:=substring(page from $re$Bamco\.menu_items\s*=\s*([^\r\n]+);[ \t]*[\r\n]$re$)::jsonb;
      select jsonb_agg(m[1]::jsonb) into parts from regexp_matches(page,
        $re$Bamco\.dayparts\['[^']+'\]\s*=\s*([^\r\n]+);[ \t]*[\r\n]$re$,'g') m;
      if parts is null and dates is null
        and position('</html>' in page)>0 and page !~ $re$Bamco\.dayparts\[$re$ and
        (items in ('{}'::jsonb,'[]'::jsonb) or items is null and page !~ $re$Bamco\.menu_items\s*=$re$) then
        items:='{}'; parts:='[]';
      elsif parts is null or items is null or dates is null or exists (
        select m[1] from regexp_matches(page,'data-daypart-id="([^"]+)"','g') m
        except select p->>'id' from jsonb_array_elements(parts) p
      ) then raise exception 'Incomplete menu publication'; end if;
      seen:=ingest_catalog(cafe,d,items,parts,captured);
    end if;
    update public.menu_services set website_verified=true
      where cafe_id=c and service_date=d and status in ('published','closed');
    update public.cafes set name=title, website_info=jsonb_build_object(
      'date',d,'source',url,'daily',daily,'weekly',weekly,'special',special,'summary',summary,
      'next_window',next_window,'captured_at',captured)
      where id=c and (website_info is null or website_info->>'date'<=d::text);
    update public.sync_runs set status='succeeded',completed_at=captured,
      raw_payload=jsonb_build_object('items',items,'dayparts',parts,'closed',message is not null,'website',true)
      where id=run;
    return coalesce(message,'published '||seen||' placements');
  exception when others then
    update public.sync_runs set status='failed',completed_at=clock_timestamp(),error_message=sqlerrm where id=run;
    return 'failed: '||sqlerrm;
  end;
end $$;

revoke all on function benson_private.website_text(text), benson_private.website_hours(text),
  benson_private.website_day_hours(jsonb,jsonb,date,text),
  benson_private.website_food(jsonb,text,timestamptz) from public,anon,authenticated;

-- Refresh again during service so revised menus, withdrawals, and changed
-- special hours can reach the app on the same day.
select cron.schedule('benson-daily-menu','0 */4 * * *',$job$
  select benson_private.sync_cafe(c.source_key,(now() at time zone c.timezone)::date)
    from public.cafes c where c.active and c.source_key in ('marketplace-2','mission-bakery')
    order by c.source_key;
$job$);
select cron.schedule('campus-cafe-daily-menu','15 */4 * * *',$job$
  select benson_private.sync_cafe(c.source_key,(now() at time zone c.timezone)::date)
    from public.cafes c where c.active and c.source_key in
      ('fresh-bytes','side-bar-cafe','the-sunstream-cafe','cadence-cyber-cafe','cellar-market')
    order by c.source_key;
$job$);
