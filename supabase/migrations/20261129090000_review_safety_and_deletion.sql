begin;

create table public.bites_blocked_authors (
  user_id uuid not null references auth.users(id) on delete cascade,
  blocked_user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  primary key (user_id, blocked_user_id),
  check (user_id <> blocked_user_id)
);
create index bites_blocked_author_target on public.bites_blocked_authors(blocked_user_id);
alter table public.bites_blocked_authors enable row level security;
revoke all on public.bites_blocked_authors from public, anon, authenticated;
grant select, insert, delete on public.bites_blocked_authors to authenticated;
grant all on public.bites_blocked_authors to service_role;
create policy own_block_list on public.bites_blocked_authors to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Keep the existing view's public fields, ownership checks, grants and ordering
-- of columns. Apply the viewer's blocks before paginating the public feed.
create or replace view public.bites_public_reviews with (security_barrier = true) as
with votes as (
  select review_id, count(*) filter (where vote=1)::integer as upvotes,
    count(*) filter (where vote=-1)::integer as downvotes, sum(vote)::integer as score
  from public.bites_votes group by review_id
), karma as (
  select r.user_id, coalesce(sum(v.score),0)::integer as karma
  from public.bites_reviews r left join votes v on v.review_id=r.id
  where not r.is_hidden group by r.user_id
)
select r.id,r.user_id,r.food_item_id,
  case when r.user_id=(select auth.uid()) then r.eating_id else null end as eating_id,
  r.stars,r.comment,
  (((r.eaten_at at time zone 'America/Los_Angeles')::date + time '12:00') at time zone 'America/Los_Angeles') as eaten_at,
  r.meal_label,r.created_at,r.updated_at,coalesce(p.display_name,'Bronco') as display_name,
  coalesce(k.karma,0) as karma,coalesce(v.upvotes,0) as upvotes,coalesce(v.downvotes,0) as downvotes,
  coalesce(v.score,0) as score,coalesce(p.avatar_id,'classic') as avatar_id,coalesce(p.show_rank_ring,false) as show_rank_ring
from public.bites_reviews r
left join public.bites_profiles p on p.id=r.user_id
left join votes v on v.review_id=r.id
left join karma k on k.user_id=r.user_id
where not r.is_hidden and not exists (
  select 1 from public.bites_blocked_authors b
  where b.user_id=(select auth.uid()) and b.blocked_user_id=r.user_id
);

-- Moderators can hide a single review with is_hidden, or suspend an author.
create table public.bites_community_suspensions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.bites_community_suspensions enable row level security;
revoke all on public.bites_community_suspensions from public, anon, authenticated;
grant all on public.bites_community_suspensions to service_role;

create function public.bites_hide_suspended_reviews() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.bites_reviews set is_hidden=true where user_id=new.user_id and not is_hidden;
  return new;
end $$;
create trigger hide_suspended_reviews after insert on public.bites_community_suspensions
for each row execute function public.bites_hide_suspended_reviews();

create function public.bites_screen_public_text() returns trigger
language plpgsql security definer set search_path = '' as $$
declare content text; author uuid;
begin
  if tg_table_name='bites_profiles' then
    content := new.display_name; author := new.id;
  else
    content := new.comment; author := new.user_id;
  end if;
  if exists (select 1 from public.bites_community_suspensions where user_id=author) then
    raise exception 'Posting is suspended for this account.';
  end if;
  if content ~* $filter$(https?://|www\.|[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}|\m(kill yourself|go die|fuck(ing)?|motherfucker|asshole|cunt)\M)$filter$ then
    raise exception 'Please remove links, contact details, or abusive language before posting.';
  end if;
  return new;
end $$;
create trigger screen_review_text before insert or update of comment,stars on public.bites_reviews
for each row execute function public.bites_screen_public_text();
create trigger screen_profile_text before insert or update of display_name on public.bites_profiles
for each row execute function public.bites_screen_public_text();
revoke all on function public.bites_screen_public_text(), public.bites_hide_suspended_reviews()
  from public, anon, authenticated;

-- Each account-owned table references auth.users ON DELETE CASCADE. There is
-- deliberately no target parameter. Older clients can still queue a request.
create function public.bites_delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Sign in to delete your account.'; end if;
  delete from auth.users where id=owner_id;
end $$;
revoke all on function public.bites_delete_my_account() from public, anon, authenticated;
grant execute on function public.bites_delete_my_account() to authenticated;
commit;
