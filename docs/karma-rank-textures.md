# Karma rank textures

Generated with the built-in imagegen tool. Each texture was generated independently, then resized to a 512 × 512 WebP for the app. Full-resolution PNGs are preserved locally in `design/originals/ranks/`; runtime assets live in `assets/ranks/`. These images fill the circular avatar borders and the angular rank emblems in Customize.

The reference supplied in the task defines the order, material colors, and angular insignia style: Bronze (5), Silver (15), Gold (50), Platinum (100), Diamond (500). The ring is opt-in and automatically follows current karma. Below 5 karma there is no ring. Rank names and progress are rendered as accessible UI text.

Apply `supabase/migrations/20261126100000_karma_rank_rings.sql` before releasing this feature to connected accounts. It adds only the public ring-visibility preference, leaving rank earned from server-calculated karma. Existing profiles default to a hidden ring.

## Validation

- Rank tests cover every threshold, negative karma, promotion/demotion after votes and deletion, maximum rank, and explicit opt-in.
- Persistence tests cover rejected saves and rollback. The isolated database test applies the migration to existing profiles, checks public visibility, and verifies another account cannot change the preference.
- Browser checks use isolated review fixtures: five previews, locked previews leaving the earned ring unchanged, show/hide, save/reload, failed save and retry, profile/review rendering, and a 320px dark layout with reduced motion.
- TypeScript and iOS/web bundle exports pass. Native device interaction was not exercised.

## Generation prompts

### bronze

Use case: stylized-concept. Asset type: a square material texture for a small mobile-game bronze ranked profile border. Create one full-bleed 1024x1024 macro material texture of burnished copper and bronze, deep reddish copper shadows, amber edge highlights, hammered fine grain and angular bevels. Inspired by beveled competitive-game rank insignia. The entire square must be filled with this single material, with an evenly centered radial arrangement of broad angular reflective facets, a bright upper-left highlight and a darker lower-right area. Polished premium 3D game rendering. Readable when clipped to a thin circular avatar rim at 40 pixels. The image is a MATERIAL TEXTURE ONLY, not an icon or badge: no ring outline, no central hole, no emblem, no objects, no background margins, no letters, no symbols, no text, no logo, no watermark. Keep the material consistent across the canvas; avoid a dark central void.

### silver

Use case: stylized-concept. Asset type: a square material texture for a small mobile-game silver ranked profile border. Create one full-bleed 1024x1024 macro material texture of polished silver and gunmetal, neutral cool-white highlights, charcoal-steel shadows, fine brushed grain and angular bevels. Inspired by beveled competitive-game rank insignia. The entire square must be filled with this single material, with an evenly centered radial arrangement of broad angular reflective facets, a bright upper-left highlight and a darker lower-right area. Polished premium 3D game rendering. Readable when clipped to a thin circular avatar rim at 40 pixels. The image is a MATERIAL TEXTURE ONLY, not an icon or badge: no ring outline, no central hole, no emblem, no objects, no background margins, no letters, no symbols, no text, no logo, no watermark. Keep the material consistent across the canvas; avoid a dark central void.

### gold

Use case: stylized-concept. Asset type: a square material texture for a small mobile-game gold ranked profile border. Create one full-bleed 1024x1024 macro material texture of rich metallic gold, warm luminous yellow highlights, dark ochre shadows, fine gold brushed grain and angular bevels. Inspired by beveled competitive-game rank insignia. The entire square must be filled with this single material, with an evenly centered radial arrangement of broad angular reflective facets, a bright upper-left highlight and a darker lower-right area. Polished premium 3D game rendering. Readable when clipped to a thin circular avatar rim at 40 pixels. The image is a MATERIAL TEXTURE ONLY, not an icon or badge: no ring outline, no central hole, no emblem, no objects, no background margins, no letters, no symbols, no text, no logo, no watermark. Keep the material consistent across the canvas; avoid a dark central void.

### platinum

Use case: stylized-concept. Asset type: a square material texture for a small mobile-game platinum ranked profile border. Create one full-bleed 1024x1024 macro material texture of platinum with ice-cyan highlights, pale mint-silver reflective faces, deep teal metallic shadows, fine polished grain and angular bevels. Inspired by beveled competitive-game rank insignia. The entire square must be filled with this single material, with an evenly centered radial arrangement of broad angular reflective facets, a bright upper-left highlight and a darker lower-right area. Polished premium 3D game rendering. Readable when clipped to a thin circular avatar rim at 40 pixels. The image is a MATERIAL TEXTURE ONLY, not an icon or badge: no ring outline, no central hole, no emblem, no objects, no background margins, no letters, no symbols, no text, no logo, no watermark. Keep the material consistent across the canvas; avoid a dark central void.

### diamond

Use case: stylized-concept. Asset type: a square material texture for a small mobile-game diamond ranked profile border. Create one full-bleed 1024x1024 macro material texture of faceted diamond crystal over blue titanium, icy blue and white highlights, indigo-blue shadows, crystalline facets and a few restrained blue-violet iridescent reflections. Inspired by beveled competitive-game rank insignia. The entire square must be filled with this single material, with an evenly centered radial arrangement of broad angular reflective facets, a bright upper-left highlight and a darker lower-right area. Polished premium 3D game rendering. Readable when clipped to a thin circular avatar rim at 40 pixels. The image is a MATERIAL TEXTURE ONLY, not an icon or badge: no ring outline, no central hole, no emblem, no objects, no background margins, no letters, no symbols, no text, no logo, no watermark. Keep the material consistent across the canvas; avoid a dark central void.
