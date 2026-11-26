# Add-food illustration

Created November 26, 2026 with the built-in `image_gen` tool and `transparent_background: true`. One original generation; no CLI/API fallback.

| File | Purpose | Dimensions | Format | Bytes |
| --- | --- | --- | --- | --- |
| `assets/ui/add-food.png` | App-ready illustration | 512 × 512 | RGBA PNG | 361,418 |
| `design/originals/app-icons/ui/add-food-original.png` | Unmodified generated original | 1254 × 1254 | RGBA PNG | 1,998,092 |

The larger original is saved locally; the repository’s existing `.gitignore` excludes `/design/originals/`. The production PNG and this document are not ignored.

## Design and preparation

A warm ivory meal plate, golden toasted sandwich, muted olive leaves, and a prominent Santa Clara red plus. Broad hand-drawn contours and light gouache texture follow the requested paper-and-ink direction.

Inspected `assets/icons`, the originals under `design/originals/app-icons`, `src/data/assets.ts`, and `docs/bucky-avatar-prompts.md`. Visual references included `food/bowls.png`, `bucky/meal-logged.png`, and `assets/icons/bucky-classic.webp`. Those existing illustrations are predominantly softly modeled 3D; this new illustration intentionally follows the requested hand-drawn treatment while retaining their warm palette and friendly rounded forms. Existing art was inspected for context, not passed as an edit target.

The original was copied byte-for-byte. Production preparation resampled the complete original to 472 × 472 using Sharp Lanczos3, then added 20 transparent pixels on every side. No recoloring, background removal, or replacement artwork was applied. Generated alpha was retained through resampling. The generator returned 1254 × 1254 despite the 1024 × 1024 prompt request.

## Verification and use

- Decoded and visually inspected both the production image and previews at native 32, 40, and 48 px.
- Checked white (`#FFFFFF`), warm ivory (`#F8F3E5`), and dark paper (`#111113`) backgrounds. The plate, sandwich, and plus remain recognizable; fine grain naturally resolves away at small sizes.
- Production alpha range: 0–255; 119,474 fully transparent pixels; zero nontransparent pixels on the outer border.
- Visible bounds at alpha ≥ 128, inclusive: x 38–468, y 46–473. The visible silhouette occupies approximately 84% of the canvas.
- No text, UI rectangle, baked-in backdrop, or checkerboard. Color is generated rather than an exact flat brand-color swatch.
- Ready to render with `contain` at 32–48 logical pixels, preserving the illustration’s original colors. Application wiring belongs to the integrating chat.

Production SHA-256: `30ea6e5c1ab928eb74c0f334e37e23c13a9adaaf2947b669fd1623049bc86528`

Original SHA-256: `ab98abcc177b628aae20899dad7da117f76c360544604f7ae53f9e94e132a0ae`

Generator source: `~/.codex/generated_images/01a21772-1d8f-7e40-be22-34ef92aa8749/exec-ef0628a6-89b9-4423-b02c-5f3941c77b59.png`

## Generation prompt

```text
Use case: stylized-concept
Asset type: one production add-food / new-item illustration for the Bucky’s Bites mobile app, displayed at 32–48 pixels.
Primary request: create one original compact hand-drawn meal-plate illustration with an unmistakable integrated plus sign. The icon should feel friendly, appetizing and warm, suited to a thoughtful college dining app.
Subject: a warm ivory shallow round ceramic plate seen almost from above, slightly tilted for a natural hand-drawn feeling. On the plate are only two simple broad food motifs: a little golden toasted sandwich triangle and a pair of muted olive-green leaves. A large deep Santa Clara red (#A32035) hand-drawn plus overlaps the upper-right plate rim as part of this single unified icon. The plus has two thick, perpendicular, equal-length strokes with softly rounded ends, absolutely clear at 32px, approximately one third the width of the entire illustration. Give the plus a very narrow warm-ivory separation edge so it reads on dark backgrounds; no badge or disc behind it.
Style/medium: refined hand-drawn ink and softly opaque gouache, rounded charming forms, strong slightly imperfect dark warm-brown contours, minimal flat warm shading, just a hint of dry-brush grain within colored shapes. Broad simple shapes, sparse interior detail. Harmonize with friendly chestnut Bucky mascot art and warm ivory food illustrations, while following the requested hand-drawn paper-and-ink aesthetic. No photographic texture and no glossy 3D render.
Composition/framing: a single compact square composition, naturally centered, entire plate and plus fully visible. The combined silhouette fills approximately 82–86 percent of the square. Transparent margin of roughly 7–9 percent around the outermost silhouette. No detached floating objects. Plate is visually dominant and reads as a real dinner plate, not an app tile.
Color palette: warm ivory #F6F2EC, warm dark ink #382D27, small golden wheat and muted olive accents; the main red accent is the plus. Keep saturated color restrained.
Scene/backdrop: genuinely transparent alpha background. The paper-like feeling belongs inside the illustrated shapes only; there is no paper background.
Text: none.
Constraints: one icon only, no letters, no words, no numbers, no logo, no watermark, no UI rectangle, no button frame, no backdrop, no surrounding circle or decorative badge, no cutlery, no hands, no ground shadow or halo, no tiny garnish, no scattered marks, no checkerboard drawn into the image. Clean antialiased cutout edges. Favor visual clarity at 32–48px over detail. Output a single square 1024x1024 PNG with true transparency.
```
