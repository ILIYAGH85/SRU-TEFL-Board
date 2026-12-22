# Tehran Almanac

The Home ribbon and Daybook timetable use the same Tehran schedule. See [Inventory](Inventory.md) for the original routes, role boundaries and states. The previous gallery.html documents the retired design.

## Components

- public/style.css defines light, dark, density and rail variables, controls, forms, dialogs, navigation, motion and touch targets. The tokens.json snapshot lists the defaults. Logical properties handle reading direction. A visible outline follows focused headings or controls.
- public/almanac.css covers the ribbon, calendar, agenda, week lanes, course cards, small screens and print. The layout changes at 760px. Eight course signatures repeat after eight offerings. Each uses a text label, a shape and a color. The assignment follows the board's Course record order, so reordering the underlying records can change it.
- public/almanac.js draws the seal, course motifs and time rail. Keep unknown times off the rail. The text below remains the accessible event list. All new typography is local WOFF2 with license files beside it.
- public/views.js composes the screens. public/interaction.js handles directional day swipes and inserts validated numeric grid coordinates into the local stylesheet. public/boot.js handles failure independently of the module graph. Update build.js and public/sw.js together for shell changes.

## Reproduce locally

Run npm ci and npm run check first. Use Node 24 and Chromium at /usr/bin/chromium or set CHROME_PATH. From the repository root run each command separately.

```sh
node design/review.mjs review
node design/review.mjs full
node design/review.mjs axe
```

Results go under .local/almanac. The review harness uses a disposable local directory, blocks service workers and external requests, and supplies synthetic board responses. It exercises staff presentation via fixtures. The existing browser suite separately tests real local authentication, permissions and offline behavior. The review script uses port 4788 unless PORT is set.

## Screen review

| Area | Review finding and response |
| --- | --- |
| Home | Separate countdown and deadline summaries were competing for attention. The next class leads the ribbon, with due work and the daily list immediately below. Restore activity dots on week links. |
| Timetable | Long controls pushed sessions out of view. Put print and range export in one menu, move options below the day, keep explicit day links alongside swipe. Keep the selected tab legible on hover. |
| Calendar | Both digits and the primary month must follow locale in Dual. Show the secondary day underneath and shorten Persian weekdays at narrow widths. Remove duplicate current-time markers. |
| Tasks and record | Avoid a blank filter panel with no work. Preserve uncertainty, large check targets and undo. Keep the feedback layer from intercepting clicks on the form below. |
| Courses and course detail | Replace look-alike cards with course motifs, next session and open workload. Let lengthy course names wrap. |
| Materials and document detail | Hide filters on an empty collection. Keep availability, source and local PDF controls together. |
| Announcements and presentations | Use quiet rows with dates and statuses and fold secondary filters away. |
| Search, saved, notifications and More | Keep search focused on entry. Show full link names, acknowledgment controls and return paths. |
| Workspace and settings | Separate personal work from preferences. Group optional settings in disclosures. |
| Sign in and editor | Use a bounded scrolling dialog with sticky actions. Keep the underlying board visually separate. |
| Administration, review, import, permissions, history and Morg | Wrap shortcuts as whole controls. Keep scoped records and existing permission checks. Give long import forms the available width. |
| Boot and navigation | Isolate loading from normal flow. Keep retry independent. Focus the destination heading or switcher so a large outline no longer frames the page. |

The layout sweep checks document width, theme, language and uncaught exceptions. A passing sweep cannot detect every clipping or semantic issue. Axe reports automated findings only. Physical phones, screen readers and production network behavior require separate review.
