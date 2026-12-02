-- Permit the app to request signed downloads for dish artwork in the private bucket.
create policy "Read dish image files" on storage.objects for select to anon, authenticated
using (bucket_id = 'scu-menu-photos' and name ~* '^dishes/[^/]+\.(webp|png|jpe?g)$');

-- Keep generator prompts, component assets and other Storage metadata private.
create view public.bites_dish_images with (security_barrier = true) as
select o.name as path, o.updated_at as revision, a.food_item_id
from storage.objects o
left join public.catalog_image_assets a
  on a.storage_bucket = o.bucket_id and a.storage_object_path = o.name
where o.bucket_id = 'scu-menu-photos' and o.name ~* '^dishes/[^/]+\.(webp|png|jpe?g)$';

revoke all on public.bites_dish_images from public, anon, authenticated;
grant select on public.bites_dish_images to anon, authenticated;
