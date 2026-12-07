# Bucky’s Bites

An Expo SDK 58 app for SCU dining, built for iPhone with a browser preview. It includes campus menus, dish and ingredient artwork, nutrition tracking, reviews, and Supabase account data. The catalog and app artwork are bundled for offline display.

## Get started

Use Node 24.3 or newer within Node 24 (`.nvmrc` selects 24), and npm. The exact dependency tree is recorded in `package-lock.json`.

```sh
npm ci
npm start
```

Open the app in a compatible Expo Go or development build. For a browser preview, run `npm run web`. A local iOS simulator or standalone iOS build requires the appropriate Xcode installation.

Public Supabase defaults already exist in `src/lib/supabase.ts`. To override them, copy `.env.example` to `.env.local` and uncomment the two configuration values. Never put a service-role key or other private credentials in `EXPO_PUBLIC_*` variables; those values are embedded in the app.

Guests can browse the menu and reviews. Sign in with Apple or an existing username and password to log food and write reviews. Browser development provides a visual preview profile. [Sign-in and App Review setup](docs/apple-sign-in.md)

iPhone home screen widgets show today’s menu, a selected kitchen’s featured dishes or favorites, and recent or top reviews in small, medium, and large sizes. They require a native iOS build. [Widget setup and refresh behavior](docs/home-screen-widgets.md)

## Project layout

| Path | Purpose |
| --- | --- |
| `src/app/` | Expo Router screens and platform-specific layouts |
| `src/components/`, `src/lib/`, `src/state/` | UI, shared logic, and providers |
| `src/data/` | Bundled catalog and asset registry; commit these generated app inputs |
| `assets/` | Bundled images, icons, and fonts; required to run and build |
| `app-icons/navigation/` | Editable SVG navigation icons |
| `composer-icon/` | Layered iOS icon source referenced by `app.json` |
| `data/menu/` | Saved public menu evidence, catalogs, image manifests, and prompts |
| `scripts/` | Asset and catalog maintenance tools, including `scripts/menu/` |
| `supabase/` | Database migrations and SQL checks |
| `tests/` | App logic and isolated database tests |
| `docs/` | Setup notes, design references, workflows, screenshots, and reports |
| `design/originals/` | Local original artwork, preserved but excluded from Git |

The original PNGs under `data/menu/scu-images/` are also local-only. Their manifests remain in Git. Every image required by the app is committed under `assets/` or `composer-icon/`; the originals are only needed for artwork maintenance. See [artwork organization](design/README.md).

## Verify

```sh
npm run typecheck
npm test
python3 scripts/build-benson-catalog-rules.py --check
npm run export
```

The SQL tests run in isolated PGlite databases and do not modify the live Supabase project. Python 3.10+ is needed for menu maintenance and the catalog rules check; normal app development only needs Node/npm. The export command checks the iOS JavaScript/Hermes bundle and the web bundle; it does not create a signed native app.

## Dining publications

The menu reads the dated Bon Appétit page for each of the seven SCU venues through the Supabase catalog sync. The two Benson cafés share a navigation tab. Each café’s hours expand to show its published schedule and source link. A café can publish hours without listing individual items.

Apply the [dining website migration](supabase/migrations/20261207000000_dining_website_publications.sql) to enable the four-hour production refresh. A verified empty publication withdraws that day’s dishes. A failed fetch retains the last verified publication. The app bundles a dated website snapshot for offline browsing and sample mode. Items with a website-only ID can be logged once the server has synced the corresponding catalog record.

## Maintenance

- [Scripts and their inputs/outputs](scripts/README.md)
- [Menu and nutrition data](data/README.md)
- [Documentation index](docs/README.md)
- [Repository audit and file moves](docs/repository-audit.md)

The root Expo, EAS, TypeScript, and npm configuration files retain their existing locations. Commit `package-lock.json` with dependency changes. Caches, generated builds, local environments, signing credentials, Python bytecode, and original raster artwork are ignored. Back up the ignored artwork separately if you need to edit or regenerate it on another computer.
