# iPhone home screen widgets

Bucky’s Bites includes three WidgetKit widgets. Each supports the small, medium,
and large iPhone home screen sizes.

| Widget | Small | Medium | Large |
| --- | --- | --- | --- |
| Today’s Menu | A rotating kitchen and dish for the current meal | Two rotating kitchens for the current meal | Lunch and dinner, with two kitchens each |
| Kitchen Picks | One featured dish | Two featured dishes | Three dishes with nutrition or your rating |
| Campus Reviews | One compact review | One review with author | Two reviews with authors |

Menu dates and meal changes follow Santa Clara’s `America/Los_Angeles` timezone,
including daylight saving changes. Lunch switches to dinner after the published
lunch service ends, or at 5 PM when a lunch end time is unavailable. The selection
rotates every half hour, subject to iOS scheduling. Large menu widgets retain both
meal sections throughout the day.

## Add and configure

Install a new native iOS build, then open Bucky’s Bites once to sync the menus and
reviews. Long-press the iPhone home screen, choose **Edit → Add Widget**, search
for **Bucky’s Bites**, choose a widget and size, and tap **Add Widget**.

Long-press a Kitchen Picks widget and choose **Edit Widget** to pick any kitchen,
including Fresh Bytes. Choose **Rotating featured dishes** or **My favorites**.
Favorites are dishes on that meal’s published menu that your latest review rates
four or five stars. Each widget can have a different kitchen and mode.

Edit Campus Reviews to choose **Recent reviews** or **Top this week**. Recent
sorts by publication time; top uses helpful votes over the past seven days. Only
real written reviews appear. Dietary preferences apply to menu items and reviews.
Tap a widget or a row to open the corresponding kitchen, dish, or review.

## Refresh behavior

The app publishes 24 hours of scheduled entries when it opens, returns to the
foreground, or receives changed menus, reviews, preferences, or account identity.
While the app remains open, it renews that schedule every half hour. Same-day
foreground returns also fetch fresh menus and reviews. These scheduled entries
work while the app is closed; they do not perform network fetches in the widget.
Reviews show the date their snapshot was saved.

An explicit final timeline entry clears menus, favorites, and reviews and asks
the user to open the app to refresh. This prevents an old meal being shown as
today’s menu indefinitely. Published closures override menu listings, and missing
dates never reuse an earlier day’s dishes. Signing out replaces personal picks
without waiting for a network request. iOS controls when timeline reloads appear.

## Build and verify

The `expo-widgets` config plugin creates the widget extension and the shared
`group.com.buckysbites.app` App Group from `app.json`. There is no hand-maintained
native project. Initial layouts let all three widgets appear in the gallery
before the first app launch, with an honest prompt to load data.

Widget extensions require a native build; Expo Go and a JavaScript-only OTA update
cannot install them. The app safely skips widget synchronization when running in
Expo Go or a native build without the module. Web and Android use a no-op component.

```sh
npm run typecheck
node --import tsx --test tests/widget-data.test.ts tests/widget-timeline.test.ts
npm run check:widgets
npx --yes @expo/agent-cli@latest prebuild --platform ios --no-install
npx --yes @expo/agent-cli@latest run:ios
```

`check:widgets` builds both Expo’s widget runtime and the gallery registry, then
executes the serialized layouts in that isolated runtime across all iPhone sizes,
light/dark/tinted appearances, configurations, long content, and empty states.
It validates runtime behavior and native view trees; it does not replace visual
testing on a device. On a simulator or iPhone, verify all nine widget/size
combinations, Edit Widget, deep links, afternoon/midnight changes, and sign-out.

The implementation lives in `src/widgets/`, `src/lib/widget-data.ts`,
`src/lib/widget-timeline.ts`, and `src/components/WidgetSync.ios.tsx`.
