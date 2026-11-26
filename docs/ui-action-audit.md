# App UI and interaction audit

November 26, 2026. This pass covers the app's action components and routes, custom action artwork, interaction boundaries, and the in-app homepage editor.

## Custom artwork candidates and implementation

| Actions / surfaces | Treatment |
| --- | --- |
| New item / add food: Nutrition, dish detail, logging form, homepage Quick Add | New transparent plate-and-plus illustration; shared `AddFoodButton` with compact/full variants, disabled and busy states. Artwork was requested in a separate chat as instructed. |
| New review: Ratings, eligible dish detail, Me's empty review feed | New transparent speech-bubble/star/pencil illustration through `ReviewButton`. Existing Bucky expressions remain the rating selector. |
| Homepage customization: Settings | Original four-tile `HomeLayoutArt`, matching the navigation linework. |
| Back/forward, disclosure, expand/collapse, add/remove/close, reorder | Original rounded vector glyphs through the shared `Icon` component. |
| Date/time, settings, filters, edit, overflow, bookmarks, stars, heart, trash, flags | Same custom vector family; theme color is inherited and selected variants remain distinct. |
| Status, errors, confirmation, keyboard dismissal, external links, profile, lock, food and review utilities | Same vector family. Error notifications no longer use a success checkmark. |
| Helpful / not helpful voting | Retain the existing custom chef-glove artwork, selected states and 44 px targets. |
| Bottom navigation, avatars, nutrients, food choices, dietary filters, empty states | Retain the existing custom illustrations and navigation artwork. |
| Closed kitchens without a featured dish | Use the existing kitchen/category illustrations instead of an "Image not found" placeholder. Narrow screens use smaller artwork to leave room for labels. |
| Review whose dish is absent from the current catalog | Custom unavailable illustration and "Dish details unavailable" text. |
| Apple sign-in, native iOS menus and system navigation conventions | Preserve platform controls and branding. Text-only actions remain text where an illustration would add no meaning. |

`src/components/action-glyph.tsx` contains 36 original vector glyphs. `Icon` retains a platform fallback for future names outside that set. Artwork provenance: [add food](add-food-icon.md), [new review](new-review-icon.md).

## Homepage customization

Open **Your homepage** in General settings. Home’s empty state points users to Settings to choose widgets. Users can add/hide seven widgets, move visible widgets up/down, restore defaults, cancel changes, and save. The five original widgets remain enabled by default; Today's Nutrition and Quick Add are optional. Ordering uses accessible buttons, including disabled first/last boundaries.

Signed-in layouts use the existing account preferences store; guest layouts persist on the device. No new database migration is needed. Stable widget IDs preserve order independently of display names. Normalization removes duplicate/unknown entries, repairs malformed data, adds missing registry entries, and preserves an intentionally empty homepage. Save waits for persistence; failures keep the editor open, retain the draft, and roll back the optimistic update without overwriting newer preferences. Switching accounts cancels pending editors and discards stale results.

## Interaction fixes

- Custom portion entry with common portion shortcuts, decimal-comma support, finite positive values through 100 servings, and scaled nutrient previews. Invalid or stale menu options disable submission; the mutation boundary independently validates portions, meals, eating times, sizes, group limits, and duplicate/unknown option keys.
- Strict date-route validation prevents malformed dates from reaching nutrition/history calculations. The homepage nutrition widget opens today's Day view even after browsing another period/date.
- Profile hydration repairs malformed preference types; incomplete cached catalog shapes fall back to the bundled menu.
- Network requests have a 15-second cancellation bound without automatic write retries. Caller cancellation is preserved.
- Ratings now distinguishes loading, connection errors and empty results, with retry and pull-to-refresh.
- Choice menus stay inside short/narrow viewports, scroll when necessary, close on viewport changes, and expose selected options as radio menu items.
- Shared controls expose disabled, busy, checked, selected and expanded state on web as well as native. Noninteractive wrappers are no longer announced as buttons.
- The web navigation card is constrained to its viewport. This fixes fixed footers being clipped off screen when the app fills a narrow browser.

## Validation

- `npm run typecheck`: passed.
- `npm test` on the full working tree: 131 passed, 0 failed. Eleven tests were added for homepage migration/order/persistence, account changes, rejected saves, malformed preferences, serving/date/selection boundaries, and request cancellation. Database assertions also verify layout JSON persistence, all-hidden layouts, preservation of other preferences, and isolation between accounts. Existing tests cover add/undo while saving, rapid votes, review eligibility/cooldowns, deletion/history, and isolated database authorization/atomic mutations.
- Commit isolation check: the UI update applied to its base commit passes typecheck and all 94 tests, independently of concurrent feature work.
- `python3 scripts/build-benson-catalog-rules.py --check`: passed.
- Expo agent CLI export for iOS and web: passed; iOS Hermes and web bundles generated.
- Browser checks use a fixed local export to avoid interruptions from concurrent edits in the shared development workspace. Verified onboarding, homepage add/hide/reorder/save/reload, all-hidden recovery, cancel and default reset, new-review navigation, filter selection, closed kitchens, dish review/nutrition tabs, guest add-food sign-in gating, nutrition day/week/month navigation, dietary saving/reload and responsive layouts at 320 and 390 px widths.
- Confirmed radio/tab selection and expanded menu state in the accessibility tree, menu dismissal after resizing to a 320 × 400 viewport, malformed history-date recovery, all five campus location tabs, Fresh Bytes category/detail/back navigation, and the homepage nutrition link resetting a previously selected Month/date to today's Day view.
- No browser console errors or warnings were recorded for the fixed local export. Earlier development-tab warnings came from hot reload and an SVG accessibility attribute; the attribute was corrected and verified in the export.

Screenshots: [saved homepage](screenshots/ui-audit/home-390.jpg), [homepage editor](screenshots/ui-audit/home-editor-390.jpg), [320 px homepage](screenshots/ui-audit/home-320.jpg), [custom review action](screenshots/ui-audit/reviews-320.jpg). Browser state uses a separate localhost origin; no real food logs or public reviews were published as test data.

### Limits

An iOS simulator is unavailable on this machine, so native touch, keyboard, VoiceOver and Apple sign-in flows were not exercised on a device. Authenticated writes were verified by isolated database and mutation-queue tests; live authenticated UI submission was not exercised. A passing test suite does not establish that every possible edge case is covered.
