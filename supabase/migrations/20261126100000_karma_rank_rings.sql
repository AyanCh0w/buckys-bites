begin;

-- Visibility is optional and public. Rank itself is derived from vote totals,
-- never supplied by the client. Existing owner-only profile policies still apply.
alter table public.bites_profiles
  add column show_rank_ring boolean not null default false;

-- Append the preference without changing the view's existing columns or grants.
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
  coalesce(k.karma,0) as karma,coalesce(v.upvotes,0) as upvotes,coalesce(v.downvotes,0) as downvotes,coalesce(v.score,0) as score,coalesce(p.avatar_id,'classic') as avatar_id,
  coalesce(p.show_rank_ring,false) as show_rank_ring
from public.bites_reviews r
left join public.bites_profiles p on p.id=r.user_id
left join votes v on v.review_id=r.id
left join karma k on k.user_id=r.user_id
where not r.is_hidden;

commit;
