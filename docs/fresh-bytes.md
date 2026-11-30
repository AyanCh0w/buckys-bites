# Fresh Bytes repair

The [official November 26 notice](https://scudining.cafebonappetit.com/cafe/fresh-bytes/2026-11-26/) closes Fresh Bytes November 23–27, 2026. Its weekly hours remain on the same page, and previously captured lunch placements remained in the catalog. Neither is evidence that the café is open during the dated closure.

`src/data/cafe-closures.json` records the verified notice. `withCampusMenus` applies it to bundled, cached, and refreshed catalogs, withdrawing conflicting availability without changing the input catalog. Status, recommendations, and dish availability also check closures directly. Dates follow America/Los_Angeles, with exact opening and exclusive closing boundaries. The exception expires after November 27 and does not recur in later years. Status refreshes when the app resumes and every 30 seconds.

The saved November 13 menu now shares the café category and image-card presentation: 20 pastries, 8 tapas, 8 milk teas, 4 smoothies, and 2 desserts. Saved items open their own detail pages with prices, descriptions, dietary labels, and the menu date. They have no database food identity, invented nutrition, or logging actions. The toppings charge is a detail on milk teas rather than a separate meal. Dated published foods retain their real identities, prices, and full dish actions; names deduplicate against the unfiltered publication so dietary exclusions cannot be bypassed by a saved copy. Artwork follows matching newly synced food identities too.

Twenty generated illustrations are bundled under `assets/fresh-bytes/`; the remaining cards reuse relevant illustrative catalog art. The exact prompts and final paths are in `data/menu/fresh-bytes-artwork.json`. Artwork is illustrative, not a photograph of the café's current portions. `scripts/prepare-assets.mjs` preserves these assets when rebuilding the registry.

`supabase/migrations/20261126090000_cafe_closures.sql` repairs existing holiday placements and adds parsing of dated special-hours closures before menu ingestion. The snapshot collector recognizes the same notices. A generic “Currently Closed” status is not treated as an all-day closure. Missing, invalid, and failed responses preserve the last successful database publication. This migration was validated in isolated PGlite; it has not been applied to the live Supabase project by this task.

Verification includes holiday dates, campus-midnight boundaries, normal hours, explicit closures, unknown hours, immutable/idempotent cache repair, recommendations, dietary filters, menu counts and prices, asset registration, new live food identities, Python source parsing, SQL backfill, stale re-ingestion, a future maintenance notice, failed HTTP responses, and recovery. Run:

```sh
npm run typecheck
node --import tsx --test tests/fresh-bytes.test.ts tests/campus-menus.test.ts tests/benson-catalog.test.ts
npm test
python3 scripts/build-benson-catalog-rules.py --check
```

iOS Expo Go smoke checks passed with no runtime errors; the smoothie category and Apple Fritter detail were also visually verified on the simulator. iOS Hermes and web production exports passed. Category links preserve Expo Router’s navigation handler so web taps stay inside the app. Browser checks completed category → item → back flows for all five categories, including long names at 320px, the 375px grid, prices, toppings, the closure label, and saved-menu dates. The final production session had no console errors or warnings. Production output is generated under `outputs/fresh-bytes-export/` (ignored).

The full suite passed 131/131 tests. After adding the final artwork, type checking and the 15 focused Fresh Bytes, campus-menu, and ingestion tests passed again. All 20 new assets have transparency, are 720px square, and total approximately 2 MiB. Screenshots are saved in `docs/screenshots/fresh-bytes/`.
