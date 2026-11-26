-- Match the shared app serving and nutrition calculators. Published panels stay
-- intact; estimates and configured servings are saved as immutable versions.
create function benson_private.menu_nutrition_fields()
returns table(field text,key text,unit text,label text) language sql immutable set search_path='' as $$
  values
    ('calories_kcal','calories','','Calories'),
    ('protein_g','proteinContent','g','Protein'),
    ('carbohydrate_g','carbohydrateContent','g','Total Carbohydrate'),
    ('total_fat_g','fatContent','g','Total Fat'),
    ('fiber_g','fiberContent','g','Dietary Fiber'),
    ('sugar_g','sugarContent','g','Sugars'),
    ('sodium_mg','sodiumContent','mg','Sodium'),
    ('saturated_fat_g','saturatedFatContent','g','Saturated Fat'),
    ('trans_fat_g','transFatContent','g','Trans Fat'),
    ('cholesterol_mg','cholesterolContent','mg','Cholesterol')
$$;

create function benson_private.menu_nutrient_amount(facts jsonb,p_key text,p_unit text)
returns numeric language plpgsql immutable set search_path='' as $$
declare parts text[];
begin
  if facts->p_key->>'unit' is distinct from p_unit then return null; end if;
  parts:=regexp_match(trim(facts->p_key->>'value'),'^(<[[:space:]]*)?([0-9]+(\.[0-9]+)?)[[:space:]]*(kcal|cal|mg|g)?$','i');
  if parts is null then return null; end if;
  return parts[2]::numeric / case when parts[1] is null then 1 else 2 end;
end $$;

create function benson_private.menu_measure(p_text text)
returns jsonb language plpgsql immutable set search_path='' as $$
declare v text:=lower(trim(p_text)); parts text[]; amount numeric; unit text;
begin
  if v in ('single','double','triple') then
    return jsonb_build_object('amount',case v when 'single' then 1 when 'double' then 2 else 3 end,'unit','count');
  end if;
  parts:=regexp_match(v,'^([0-9]+(\.[0-9]+)?)[[:space:]]*(.+)$');
  if parts is null or parts[1]::numeric<=0 then return null; end if;
  amount:=parts[1]::numeric;
  unit:=trim(regexp_replace(replace(parts[3],'.',''),'[[:space:]]+',' ','g'));
  if unit ~ '^(fl oz|fluid ounces?)$' then unit:='fl oz';
  elsif unit ~ '^(ml|milliliters?)$' then amount:=amount/29.5735295625; unit:='fl oz';
  elsif unit ~ '^(l|liters?)$' then amount:=amount*1000/29.5735295625; unit:='fl oz';
  elsif unit ~ '^(oz|ounces?)$' then amount:=amount*28.349523125; unit:='g';
  elsif unit ~ '^(g|grams?)$' then unit:='g';
  elsif unit ~ '^(kg|kilograms?)$' then amount:=amount*1000; unit:='g';
  else unit:=regexp_replace(unit,'s$',''); end if;
  return jsonb_build_object('amount',amount,'unit',unit);
end $$;

create function benson_private.menu_serving_ratio(selected text,reference text)
returns numeric language sql immutable set search_path='' as $$
  select case when a->>'unit'=b->>'unit' then (a->>'amount')::numeric/(b->>'amount')::numeric end
  from (select benson_private.menu_measure(selected) a,benson_private.menu_measure(reference) b) measures
$$;

create function benson_private.menu_size_factor(food jsonb,options jsonb,selected jsonb)
returns numeric language plpgsql immutable set search_path='' as $$
declare reference jsonb; volume jsonb; reference_volume numeric; ratio numeric; serving text;
begin
  if selected is null then return null; end if;
  if coalesce((selected->>'published_serving')::boolean,false) then return 1; end if;
  select v into reference from jsonb_array_elements(options) v where (v->>'published_serving')::boolean limit 1;
  volume:=benson_private.menu_measure(selected->>'label');
  if food#>>'{estimated_nutrition,reference_fl_oz}' ~ '^[0-9]+(\.[0-9]+)?$' then
    reference_volume:=(food#>>'{estimated_nutrition,reference_fl_oz}')::numeric;
  end if;
  if volume->>'unit'='fl oz' and reference_volume>0 then return (volume->>'amount')::numeric/reference_volume; end if;
  ratio:=coalesce(benson_private.menu_serving_ratio(selected->>'label',reference->>'label'),
    benson_private.menu_serving_ratio(selected->>'portion',reference->>'portion'));
  if ratio is not null then return ratio; end if;
  serving:=coalesce(food->>'serving_description',
    (food#>>'{published_nutrition,servingSize,value}')||' '||(food#>>'{published_nutrition,servingSize,unit}'),
    food#>>'{estimated_nutrition,serving}');
  ratio:=benson_private.menu_serving_ratio(selected->>'label',serving);
  if ratio is not null then return ratio; end if;
  if (volume->>'unit'='fl oz' and serving ~* '^[0-9]+(\.[0-9]+)?[[:space:]]*oz$')
    or (lower(food->>'name')='espresso' and volume->>'unit'='count' and serving ~* '^[0-9]+(\.[0-9]+)?[[:space:]]*(fl[[:space:]]*)?oz$') then
    reference_volume:=substring(serving from '^([0-9]+(\.[0-9]+)?)')::numeric;
    if reference_volume>0 then return (volume->>'amount')::numeric/reference_volume; end if;
  end if;
  return benson_private.menu_serving_ratio(selected->>'portion',serving);
end $$;

create function benson_private.menu_component_nutrition(p_id uuid,p_group jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare published jsonb; estimate jsonb; facts jsonb; portion text; factor numeric;
  ratios numeric[]; n integer; f record; amount numeric;
begin
  published:=benson_private.menu_option_serving(p_id);
  select estimated_nutrition into estimate from public.menu_components where id=p_id;
  if estimate is null then return published; end if;
  portion:=(published#>>'{servingSize,value}')||' '||(published#>>'{servingSize,unit}');
  factor:=benson_private.menu_serving_ratio(portion,estimate->>'serving');
  if factor is null and published is null then
    select array_agg(ratio order by ratio) filter(where ratio is not null) into ratios from (
      select benson_private.menu_serving_ratio(
        (peers.facts#>>'{servingSize,value}')||' '||(peers.facts#>>'{servingSize,unit}'),estimate->>'serving') ratio
      from jsonb_array_elements(p_group->'options') opt
      cross join lateral (select benson_private.menu_option_serving((opt->>'component_id')::uuid) facts) peers
    ) amounts;
    n:=coalesce(cardinality(ratios),0);
    factor:=case when n>0 then (ratios[(n+1)/2]+ratios[(n+2)/2])/2 else 1 end;
  end if;
  facts:=coalesce(published,'{}');
  for f in select * from benson_private.menu_nutrition_fields() loop
    if benson_private.menu_nutrient_amount(published,f.key,f.unit) is not null then continue; end if;
    amount:=benson_private.menu_nutrient_amount(estimate->'nutrients',f.key,f.unit)*factor;
    if amount is not null then
      facts:=facts||jsonb_build_object(f.key,jsonb_build_object('value',amount::text,'unit',f.unit,'label',f.label));
    end if;
  end loop;
  return nullif(facts,'{}');
end $$;

-- Restore known facts/bounded values for both ordinary and configured food logs.
create function benson_private.menu_resolved_version(p_id uuid)
returns uuid language plpgsql set search_path='' as $$
declare base public.food_versions%rowtype; enriched public.food_versions%rowtype;
  values jsonb:='{}'; estimates jsonb:='{}'; f record; amount numeric; version uuid;
begin
  version:=benson_private.catalog_version_with_estimate(p_id);
  select * into strict base from public.food_versions where id=version;
  for f in select * from benson_private.menu_nutrition_fields() loop
    if to_jsonb(base)->>f.field is not null then continue; end if;
    amount:=coalesce(benson_private.menu_nutrient_amount(base.published_nutrition,f.key,f.unit),
      benson_private.menu_nutrient_amount(base.estimated_nutrition->'nutrients',f.key,f.unit));
    if amount is null then continue; end if;
    values:=values||jsonb_build_object(f.field,amount);
    if base.published_nutrition->f.key->>'value' ~ '^[[:space:]]*<' then
      estimates:=estimates||jsonb_build_object(f.key,jsonb_build_object('value',amount::text,'unit',f.unit,'label',f.label));
    end if;
  end loop;
  if values='{}' then return base.id; end if;
  enriched:=jsonb_populate_record(base,values);
  enriched.id:=gen_random_uuid();
  enriched.content_hash:='nutrition-values:'||base.id::text||':'||md5(values::text);
  enriched.captured_at:=greatest(clock_timestamp(),base.captured_at+interval '1 microsecond');
  if estimates<>'{}' then
    enriched.nutrition_source:='estimated';
    enriched.estimated_nutrition:=jsonb_build_object(
      'note','Values reported as less than a limit use half that limit for estimated totals.','sources','[]'::jsonb
    )||coalesce(base.estimated_nutrition,'{}')||jsonb_build_object(
      'nutrients',coalesce(base.estimated_nutrition->'nutrients','{}')||estimates);
  end if;
  insert into public.food_versions select enriched.* on conflict(food_item_id,content_hash) do nothing;
  select id into strict version from public.food_versions where food_item_id=base.food_item_id and content_hash=enriched.content_hash;
  return version;
end $$;

alter function public.bites_log_food(uuid,numeric,text,timestamptz) set schema benson_private;
revoke all on function benson_private.bites_log_food(uuid,numeric,text,timestamptz) from public,anon,authenticated;
create function public.bites_log_food(p_food_version_id uuid,p_servings numeric,p_meal text,p_eaten_at timestamptz default now())
returns uuid language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Sign in to save your food.'; end if;
  return benson_private.bites_log_food(benson_private.menu_resolved_version(p_food_version_id),p_servings,p_meal,p_eaten_at);
end $$;
revoke all on function public.bites_log_food(uuid,numeric,text,timestamptz) from public,anon,authenticated;
grant execute on function public.bites_log_food(uuid,numeric,text,timestamptz) to authenticated;

create or replace function public.bites_log_configured_food(
  p_offering_id uuid,p_servings numeric,p_meal text,p_eaten_at timestamptz,p_size text,p_choices text[]
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  base public.food_versions%rowtype; configured public.food_versions%rowtype; offer public.menu_offerings%rowtype;
  serving jsonb; option_group jsonb; option_value jsonb; selected jsonb:='[]'; parts jsonb:='[]';
  ids text[]:=coalesce(p_choices,'{}'); n integer; kept integer:=0; fountain_count integer:=0;
  log_id uuid; version_id uuid; fingerprint text; builder boolean; include_base boolean;
  removed_default boolean:=false; selected_extra boolean:=false; is_default boolean; is_selected boolean;
  unsupported_size boolean; unmodeled_substitution boolean:=false;
  component_facts jsonb; component_estimate jsonb; reference text; factor numeric; size_factor numeric;
  totals jsonb; facts jsonb; incomplete text[]; serving_label text; volume jsonb; estimate jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in to save your food.'; end if;
  select * into strict offer from public.menu_offerings where id=p_offering_id;
  version_id:=benson_private.menu_resolved_version(offer.food_version_id);
  select * into strict base from public.food_versions where id=version_id;
  if p_size is not null then
    select v into strict serving from jsonb_array_elements(offer.serving_options) v where v->>'label'=p_size;
  end if;
  size_factor:=benson_private.menu_size_factor(to_jsonb(base),offer.serving_options,serving);
  unsupported_size:=p_size is not null and size_factor is null;
  builder:=coalesce(regexp_replace(offer.source_occurrence_key,'^.*:','') in (
    'acai-bowl','poke-bowl','deli-sandwich','salad-bar','parrilla-builder','byo-pasta-full'),false);
  select count(*) into fountain_count from jsonb_array_elements(offer.modifier_groups) g,
    jsonb_array_elements(g->'options') opt where g->>'name'='Fountain choices' and opt->>'key'=any(ids)
    and not exists(select from jsonb_array_elements(offer.modifier_groups) other_group
      where other_group->>'name' not in ('Fountain choices','Drink add-ons'));
  include_base:=not builder and fountain_count<>1;
  for option_group in select value from jsonb_array_elements(offer.modifier_groups) loop
    n:=0;
    for option_value in select value from jsonb_array_elements(option_group->'options') loop
      is_default:=coalesce((option_value->>'default')::boolean,false);
      is_selected:=coalesce(option_value->>'key'=any(ids),false);
      if is_selected then
        n:=n+1; kept:=kept+1; selected_extra:=selected_extra or not is_default;
        selected:=selected||jsonb_build_array(jsonb_build_object('group',option_group->>'name','label',option_value->>'label'));
      else removed_default:=removed_default or is_default; end if;
      if option_value->>'key'='component:trattoria:no-sauce' then continue; end if;
      if include_base and is_selected and option_group->>'name'='Milk alternatives' then
        unmodeled_substitution:=unmodeled_substitution or not is_default;
        continue;
      end if;
      if not ((is_selected and (not include_base or not is_default)) or (include_base and is_default and not is_selected)) then continue; end if;
      component_facts:=benson_private.menu_component_nutrition((option_value->>'component_id')::uuid,option_group);
      factor:=1;
      if not is_selected then factor:=-coalesce(size_factor,1);
      elsif option_group->>'name'='Fountain choices' then
        select estimated_nutrition into component_estimate from public.menu_components where id=(option_value->>'component_id')::uuid;
        reference:=coalesce((component_facts#>>'{servingSize,value}')||' '||(component_facts#>>'{servingSize,unit}'),component_estimate->>'serving');
        factor:=coalesce(benson_private.menu_serving_ratio(p_size,reference),size_factor,1);
      end if;
      parts:=parts||jsonb_build_array(jsonb_build_object('facts',component_facts,'factor',factor));
    end loop;
    if (option_group->>'min' is not null and n<(option_group->>'min')::int)
      or (option_group->>'max' is not null and n>(option_group->>'max')::int) then
      raise exception 'Choose a valid number of options for %.',option_group->>'name';
    end if;
  end loop;
  if kept<>cardinality(ids) then raise exception 'Choose options from this dish.'; end if;

  version_id:=base.id;
  if builder or fountain_count=1 or removed_default or unsupported_size or selected_extra or size_factor<>1 then
    serving_label:=coalesce(p_size,base.serving_description);
    with combined as (
      select f.*, amounts.total,unsupported_size or unmodeled_substitution or coalesce(amounts.incomplete,false)
        or (include_base and f.field=any(base.incomplete_nutrients)) as incomplete
      from benson_private.menu_nutrition_fields() f
      cross join lateral (
        select case when count(amount)>0 or (builder and count(*)=0)
          then trim_scale(round(greatest(0,coalesce(sum(amount),0)),4)) end as total,
          bool_or(amount is null) as incomplete
        from (
          select (to_jsonb(base)->>f.field)::numeric*coalesce(size_factor,1) as amount where include_base
          union all
          select benson_private.menu_nutrient_amount(part->'facts',f.key,f.unit)*(part->>'factor')::numeric
            from jsonb_array_elements(parts) part
        ) servings
      ) amounts
    )
    select coalesce(jsonb_object_agg(field,total),'{}'),
      coalesce(jsonb_object_agg(key,jsonb_build_object('value',total::text,'unit',unit,'label',label)) filter(where total is not null),'{}'),
      coalesce(array_agg(field order by field) filter(where combined.incomplete),'{}')
      into totals,facts,incomplete from combined;

    estimate:=jsonb_strip_nulls(jsonb_build_object('nutrients',facts,'serving',serving_label,
      'note','Estimated from the reference serving and selected ingredients.',
      'sources',coalesce(base.estimated_nutrition->'sources','[]')));
    volume:=benson_private.menu_measure(serving_label);
    if volume->>'unit'='fl oz' then estimate:=estimate||jsonb_build_object('reference_fl_oz',(volume->>'amount')::numeric); end if;
    fingerprint:='logged-configuration-v2:'||base.id::text||':'||md5(jsonb_build_array(serving_label,facts,incomplete)::text);
    configured:=jsonb_populate_record(base,totals);
    configured.id:=gen_random_uuid(); configured.content_hash:=fingerprint;
    configured.serving_description:=serving_label;
    configured.serving_weight_g:=null;
    configured.nutrition_source:=case when facts='{}' then 'unavailable' else 'estimated' end;
    configured.published_nutrition:=facts; configured.estimated_nutrition:=estimate;
    configured.incomplete_nutrients:=incomplete;
    insert into public.food_versions select configured.* on conflict(food_item_id,content_hash) do nothing;
    select id into strict version_id from public.food_versions where food_item_id=base.food_item_id and content_hash=fingerprint;
  end if;
  log_id:=public.bites_log_food(version_id,p_servings,p_meal,p_eaten_at);
  update public.food_logs set menu_selection=jsonb_strip_nulls(jsonb_build_object(
    'offering_id',p_offering_id,'size',p_size,'choices',selected)) where id=log_id;
  return log_id;
end $$;

revoke all on function benson_private.menu_nutrition_fields(),
  benson_private.menu_nutrient_amount(jsonb,text,text),benson_private.menu_measure(text),
  benson_private.menu_serving_ratio(text,text),benson_private.menu_size_factor(jsonb,jsonb,jsonb),
  benson_private.menu_component_nutrition(uuid,jsonb),benson_private.menu_resolved_version(uuid)
  from public,anon,authenticated;
