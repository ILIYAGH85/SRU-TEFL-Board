# SRU TEFL Board • implementation and handoff

## Protected sample preview · 22 December 2026

See HANDOFF.md for the active implementation ledger, evidence and continuation. No production changes. Use node preview/build.mjs after npm run build for the isolated sample API. Never promote that bundle.


## Visual and navigation release · 21 December 2026

Vercel dpl_EZ7Bk4YDEZDm9YCei58HNxGDLFCN supersedes dpl_9zjiCB74BjH6gPuTcoaepYLGwbMp. New campus artwork, icon, theme, grouped navigation, mobile destinations and class alerts. Source entry points are public/views.js and public/style.css. npm run check passed with 16 tests and four axe scans. All 71 public records matched across the release, as did the eight deployed shell and brand files against the build.

## Semester 4051 weekly timetable

The owner supplied seven weekly sessions for six courses. server/timetable4051.js applies the pattern starting the week of 19 December 2026 and skips boards with existing sessions. The December 21 cancellation is scoped to one occurrence. No rooms or term end inferred. Set the final teaching date in the semester Through field once confirmed. Open weekly sessions follow the active semester. Subscription feeds limit these projections to 14 days ahead. Use the selected week for one-time exports.

## Semester 4051 release · 21 December 2026

Verified production deployment dpl_HZdcM4VqaRBae2XagJypAsnUzqEo. Live JS, CSS, worker and all 63 public records matched the tested output. Previous deployment dpl_8Wwn2LD1WBVWjrPt2AyyKy7LTwZe. Only deploy the output of npm run build from release/. Exclude .local and all original indexes.

Google Classroom's student guide (https://support.google.com/edu/classroom/answer/6020284) groups work by status. Google Calendar's Android guide (https://support.google.com/calendar/answer/6110849) uses date selection to reveal a daily agenda. Home adopts these patterns with counts, undo and direct LMS access. Completion is personal and does not imply an LMS submission.

server/index4051.js validates a deterministic migration gated by the three legacy work IDs. The API applies it on read and persists it on the next board write. No write is required on GET. The marker prevents reimport. Preserve the marker, IDs and history during future upgrades. Roll back the UI through Vercel. After persistence, use history or scoped corrections for data changes rather than reverting the entire store.

All 15 tests passed with lint, scoped type checks, build, browser workflows and four automated accessibility scans. Local 11-width check used public records. Material metadata is searchable. No textbook files or private chats shipped. Unverified schedule times, private photos, personal submissions, historical rosters, unrelated courses and unreviewed page extracts were excluded. Further work includes manual review of remaining page references and confirming the schedule against current official notices.

## Historical baseline

Isolated release candidate, 21 December 2026. Not deployed. No secrets, production data or deployment settings were changed by the comprehensive upgrade. The earlier six-course filter deployment had already completed. Read-only inspection found the original three published work items, six course names and ten categories. All three static UI files matched their local SHA-256 digests. The live payload was compared in memory and was not copied into this package.

The source root is /workspace/sites/sru-board/release. Run npm ci and npm run check there. The previous dist tree and ChatGPT Sites configuration were left intact. The tracked Git history predates several Vercel edits. Use the actual dist tree and retained Vercel deployment for the baseline. No AGENTS.md, tracked test suite or operational docs were present in that baseline. The old JS, HTML and CSS used one page, one private object, one HMAC admin, 120-second refresh and a device completion array. The core risks were an inferred 23:59 cutoff, hard deletion, unrestricted reader polling, inaccessible controls and no isolation for additional roles. The temporary original course/filter harness passed.

## Completion matrix

| Area | Status | Evidence and remaining scope |
|---|---|---|
| Audit and preservation | Implemented and verified | SHA comparison, previous harness, read-only migration and legacy keys. No live cutover. |
| Navigation and design system | Implemented and verified | Hash routes, responsive sidebar, mobile navigation, keyboard search, print and component tokens. Scroll restoration is best effort. |
| Dashboard | Partially implemented | Tehran day, dual dates, week when configured, next session, cancelled and changed classes, work and recent changes. Countdown is minute-level with a 120-day horizon. No real timetable was supplied. |
| Coursework and certainty | Implemented and verified | Two kinds, ten categories, course filters, date-only rules, explicit unknown and conflicting states, independent verification, instructions and shareable details. No speculative deadline alerts. |
| Views and personal tracking | Implemented but not fully tested | Compact, grouped and sorted views, five states, notes, personal checklist, target, priority, submission, reminders and bookmarks. Optional Kanban and dependency graph are absent. |
| Timetable | Implemented but not fully tested | Day, week, agenda, alternate weeks, exceptions, future splits, conflicts, holidays and ICS. Class indicators are textual. One-day date moves use cancellation plus makeup. No drag editor. |
| Calendars and timezone | Implemented and verified | Persian, Gregorian, dual dates, month boundaries, configurable week, ICS and Tehran UTC conversion. Admin date inputs use canonical Gregorian values. |
| Public subscription | Implemented but awaiting configuration | PUBLIC_CALENDAR must be enabled. Public-only projection tested with privileged cookies. No Google OAuth or private calendar subscription. |
| Announcements | Implemented but not fully tested | Dates, expiry, archive, importance, pinning, individual read state, source, corrections and filters. Single associated course or general notice. |
| Courses and semesters | Implemented and verified | Dynamic offerings, code, professor, ordering, cloning into a new semester without assignments, access roles, archive and history. Color metadata is stored but does not drive all UI accents. |
| Materials and indexing | Partially implemented | Searchable metadata, chapter and page index text, authorized external links, local PDF.js viewer, offline PDF copies, notes and page resume. No shared binary upload, OCR, global full-text document index, rich annotations, archive extraction or media transcription. |
| Presentations | Implemented but not fully tested | Event details, order, waiting status, groups, recording mode and linked Work. Submission deadlines are separate. No automated presenter allocation. |
| Morg | Implemented and verified | Server visibility rules, scoped edits, private records and member controls. Uses the same private academic object with server projection. No separate collaboration or chat service. |
| Guest workspace | Implemented and verified | Personal notes, progress, checklists, backup and reset, device isolation, manual guest migration. Profile data stays in localStorage and local PDFs in IndexedDB. |
| Accounts and sync | Partially implemented | Optional username/password, per-user versions, manual sync, login and reconnect sync, conflict backups. No continuous background sync, automatic field merge, persistent retry queue or authenticated offline cold start. |
| Authorization and security | Partially implemented | JOSE sessions, bcrypt, five roles, scoped writes, CSRF checks, server validation, access-aware projections and headers. No global rate limiter, email verification, MFA, passkeys or self-service recovery. |
| Administrative controls | Implemented but not fully tested | Create, edit, preview, duplicate, scheduled records, archive, selected archive/restore, manual structured imports, CSV/JSON snapshots, role audit and revision recovery. No general bulk field editor, automatic backup scheduler or database restoration button. |
| Telegram and review | Partially implemented | Trusted registry, stable IDs, authenticated webhook, duplicate checks, edit and conflict indicators, manual import, review/merge and strict Work template. Text heuristics are narrow. No arbitrary language auto-publication, historic backfill, attachment downloads, durable processing jobs, automatic clarification or full error dashboard. |
| Live Telegram connection | Blocked by an external dependency | Needs an authorized bot, source IDs, approved group access, webhook provisioning and network verification. No live Telegram write or registration occurred. |
| Notifications | Partially implemented | In-app changes, threshold hours, quiet hours, foreground deadline alerts, per-record-type change filters, date reminders and ICS alarms. No reliable closed-browser Web Push, email, outbound Telegram or background scheduler. |
| Search and intelligence | Partially implemented | Normalization, aliases in ingest, partial and one-character fuzzy matching, grouped results, personal notes, basic structured English/Persian queries. No broad conversational engine or AI provider. No automatic content summarization, full result highlighting or general natural-language date resolution. |
| Study planning | Partially implemented | Capacity warnings, target/confirmed deadline workload, subtasks and ordered suggestions. No time-slot optimizer or dependency-aware solver. |
| Localization and preferences | Partially implemented | English/Persian, RTL, dark/system mode, density, week start, numerals, hidden courses and sections. Some validation, browser-native inputs, clock units and operational strings need native review. Official text is unchanged. |
| PWA and low bandwidth | Implemented but not fully tested | Manifest, icons, hashed worker cache, public offline reload, local changes, user-selected PDF cache, refresh and low-data settings. No certified installation tests on actual Android or iOS. |
| Quality and validation | Partially implemented | Local production compilation, role tests, layout suite and selected axe checks passed. Real networks, physical devices, screen readers, INP, Lighthouse and capacity tests remain. |
| Deployment | Blocked by an external dependency | Owner authorization is required for staging infrastructure, live configuration and production. No new Vercel project or paid service. |
| Documentation | Implemented and verified | Setup, architecture, admin, intake, security, recovery and this continuation record. |

## Evidence

- Clean npm ci installed 120 packages in this environment. npm audit --omit=dev reported zero known production vulnerabilities. ESLint passed on authored JS. tsc checked the server, API and common domain/model JS. The DOM/UI modules have lint and browser coverage, not a complete static type check.
- 12 Node tests passed with TZ=America/Chicago. The adapter writes to disposable files. Local Chromium used America/New_York. Exact production Blob ETag behavior is still an external staging test.
- esbuild compiled the static client and server bundle. Final run measured main.js 109,308 bytes raw and 33,925 bytes gzip. style.css was 9,953 bytes raw and 3,226 bytes gzip. PDF.js loads separately. The release function import succeeded. No Vercel production build or deployment occurred.
- Compiled client with isolated API passed in local headless Chromium. The final 360 × 790 CSS pixel run recorded LCP 764 ms and layout shift 0.0747 before interaction, from the PerformanceObserver API on a local network without throttling. This is a single lab observation. There was no field measurement, INP or Lighthouse score.
- No horizontal overflow was detected by the automated layout check at widths 320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels for nine principal screens. Admin creation and editing ran at 360. A second pass exercised 16 routes at 360 in dark RTL. No uncaught page errors. Four axe scans using WCAG 2 A/AA and 2.1 A/AA tags reported zero violations on Home, Administration, dark RTL Home and dark RTL Coursework. These checks do not certify WCAG 2.2, keyboard ergonomics, 200% zoom, contrast in every state or physical devices.
- The first run exposed an accessible-name mismatch on the notification count. A PDF cleanup test later found a PDF.js loading-task disposal issue. Both were corrected and the suite rerun. The PDF test creates a two-page fixture in memory, opens it, searches page two and stores a copy. No university PDF was published.

## A–Z acceptance coverage

| Scenario | Evidence |
|---|---|
| A, B | Browser guest timetable, materials, private progress and notes after reload. Second browser context unaffected. |
| C | Browser registration, guest import and sync. API profile separation and stale version rejection. Manual conflict-choice UI needs more coverage. |
| D, E | Unit tests for missing deadlines and all-day dates. UI shows time unspecified. |
| F | Extension preserves ID and previous evidence, changes reminders and date. Re-import behavior across third-party calendars unverified. |
| G, H | Different deadline candidates and five repeated deliveries tested. Semantic near-duplicates are partial. |
| I, J, K | Authenticated local webhook, trusted scope, jokes, forwarded/manual review rules and out-of-course protection. No live provider. |
| L, M | Isolated cancellation, room change, next class, alternate weeks and future split. |
| N, O | Persian leap boundaries, Nowruz, Tehran midnight outside Iran, Gregorian leap month and UTC export. |
| P | Restricted data excluded for guests and nonmembers including ordinary managers and a privileged public-feed request. |
| Q | Admin browser creates, edits, archives, restores and refreshes. HTTP versions and API scope tested. |
| R | New term creates fresh course IDs and no historical work. |
| S | Guest offline reload and note changes survive reconnection. Signed-in offline conflict/retry is partial. |
| T, U | Chromium width matrix, mobile admin form, Persian and dark RTL scans. No physical Android or manual native review. |
| V | Manual intake and publishing work without bot or AI. Invalid source rejected. No provider outage drill. |
| W | In-memory live comparison matched 3 current items, 6 courses and 10 categories, plus legacy fixture. No production write. |
| X | Restricted-source explanation, exact public permalink validation and rejection of private links. |
| Y | Server rechecks roles, membership, course scope, Origin and per-user access. Students cannot promote themselves. |
| Z | Clean install, lint, scoped type check, 12 Node tests, compiled browser suite and release build pass. Vercel staging untested. |

## Next session

1. Open release/ and run npm ci then npm run check. The distributable .build directory is regenerated. Do not deploy the sibling dist directory. Inspect current Vercel status read-only if continuing.
2. Prioritize stronger authentication abuse handling, account recovery, persistent retry and an isolated staging restore test. Keep optional registration off until reviewed. Validate the private Blob write and conditional overwrite against a separate staging store. Check local and staging data preservation before enabling a production writer.
3. Continue server/import.js and public/admin.js with a durable failed intake log, scoped retry, reviewed aliases, redaction and field-level merge coverage. Only configure a bot with explicit authority. Test subscription refresh and reliable reminders separately.
4. Complete the localization pass, improve offline account recovery, add full keyboard and zoom coverage, real mobile/low bandwidth testing and performance budgets. Run the A–Z gaps above. Validate demand for a larger transactional store before adopting external dependencies.
5. Follow README.md for financial gates, staging, release and rollback. Obtain explicit authorization before changing live credentials, storage, production settings or deployment. No remaining local step requires an existing password.
