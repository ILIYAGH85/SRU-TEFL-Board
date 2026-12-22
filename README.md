# SRU TEFL Board

This is an isolated release candidate for the student board. Students can browse without registering. A student’s completion status, personal dates and private notes are separate from the shared academic records. No fixture data is seeded in the release.

The original checkout remains in the parent project's dist directory. Its static hosting configuration cannot run the upgraded API. Treat this directory as the application source root. Do not publish the parent workspace or copy credentials into it.

## AI assistant integration

For ChatGPT on Android with ChatMate, use the [private export and review workflow](integrations/assistant/CHATMATE.md). It works without local MCP tools.

**Bots, start with the [bot manual](integrations/assistant/BOT_MANUAL.md).** Read it before managing coursework or announcements. Use `list_board` to discover current course IDs and permissions.

For owners, follow the [setup guide](integrations/assistant/SETUP.md) to connect a compatible chatbot. The [connector and tests](integrations/assistant/) run separately from the website. Access starts read-only. Deletion uses reversible archiving.

## Local setup

Use Node 24, npm and a current Chromium. Run from this directory.

```sh
npm ci
export LOCAL_ADMIN_PASSWORD="$(openssl rand -hex 32)"
npm run dev
```

Open http://localhost:4317 and sign in as admin with the generated local-only password. Keep it out of shell transcripts and shared terminals. Local sessions expire on server restart. The loopback adapter writes to .local, enables optional student registration and the public calendar for tests, and never loads live Vercel credentials. To test the local webhook set LOCAL_HOOK to an independent random secret. The local test server is unsuitable for network exposure.

## Checks and release build

```sh
npm run check
npm audit --omit=dev
```

The check command runs ESLint, a scoped TypeScript check over the JavaScript domain model, API and server, Node tests, the production compiler and browser tests of the compiled client. If Chromium is elsewhere set CHROME_PATH. Local tests use ports 4348, 4349 and 4351, randomly generated credentials and disposable folders. npm ci installs local PDF.js assets through vendor.js. Keep esbuild's platform-specific optional dependency enabled.

To build without launching tests run npm run build. This regenerates .build with public assets, the bundled Node function, Vercel settings and runtime dependencies. The source zip includes package-lock.json. The release package is regenerated from source and contains no local data. See IMPLEMENTATION_STATUS.md for test scope and limitations.

## Staging and migration

1. Make an access-controlled backup of the production Blob store and retain the previous Vercel deployment ID. Check the backup by restoring to a separate private store. Keep passwords and user profiles out of shared test exports.
2. For a staging test use an isolated project and private Blob store. Never point a preview at the production token. Existing preview and development credentials may be inherited from a store connection. Inspect them first. Start with a sanitized legacy coursework.json or an empty store.
3. Set APP_ORIGIN to the exact canonical HTTPS origin without a trailing slash. Supply TEFL_ADMIN_PASSWORD and an independent SESSION_SECRET of at least 32 random bytes. Set BLOB_READ_WRITE_TOKEN from that private store. The environment template has no secrets. Keep ALLOW_REGISTRATION, PUBLIC_CALENDAR and Telegram off until individually reviewed. No SMS or paid identity service is required.
4. Use .build as the Vercel upload root, framework Other, no custom build step and automatic public directory detection. Keep api/board.js at root under api. The package targets Node 24. Production metadata reported Node 26, so test runtime compatibility before promotion. Do not select the original static dist directory. With the owner’s staging authorization, link .build to the staging project and run vercel deploy from it. Set APP_ORIGIN to the stable test domain and retest there.
5. GET /api/board reads coursework-v2.json first. If absent, it projects coursework.json into schema 2 without writing. The first successful shared change saves the new object. The legacy object is never overwritten. Quiesce v1 writes at cutover. After v2 exists, v1 writes do not propagate. Compare record IDs, source fields and dates before enabling writers. For an independent read-only check run curl -fsS https://sru-tefl-board.vercel.app/api/board | node test/migration.js against v1.
6. Verify the complete student and admin path against the isolated store, including Blob ETag conflicts, private membership, rollback and real low-bandwidth access. Verify each legacy due date before assigning confirmed status. Check semester 4051 with the owner.
7. Production publication requires explicit owner authorization. Only then prepare the production configuration, deploy the tested build to the existing sru-tefl-board project and check the canonical domain. Reuse existing production credentials without rotating them unless authorized separately.

## Rollback

Pause writers and webhook delivery. Back up both schemas and personal objects. Restore the previous Vercel release using the saved deployment ID. Check guest and admin access. The previous reader sees only the v1 snapshot. Reconcile subsequent v2 edits from the backup before resuming data entry. Avoid deleting the v2 object or overwriting either version blindly. For a wrong record use History instead of an infrastructure rollback.

## Operating costs and availability

No service was purchased or enabled for this upgrade. The existing plan and remaining balances were not verified. The [Vercel Blob pricing documentation](https://vercel.com/docs/vercel-blob/usage-and-pricing) lists Hobby allowances of 1 GB-month, 10,000 simple operations, 2,000 advanced operations and 10 GB of data transfer. [Function limits](https://vercel.com/docs/functions/limitations) list 2 GB of memory and a 300-second maximum with Fluid compute. Eligibility, platform traffic and other quotas apply separately. Review the account dashboard and current terms before launch.

A board request normally costs one private read once v2 exists, and up to two before that. A shared edit adds a write. Account sync reads the shared object and the personal object per request. Syncing a modified profile may require two requests and a write. At 50 students making 5 board requests a day, 30 days is roughly 7,500 reads before any additional synchronization, webhook or calendar traffic. Keep the calendar feed disabled until usage is understood. The foreground refresh interval is ten minutes and low-data mode suppresses scheduled reads. Free quotas can halt service. A webhook flood, repeated refreshes or heavy account use may exceed them. No assumptions were made about reachability from Iran. Test the actual campus and mobile networks. Local development and the cached guest board work without a paid account. For a larger cohort, replace the store adapter with a transactional database on institution-provided infrastructure.

See ARCHITECTURE.md, ADMIN_GUIDE.md, TELEGRAM_INTEGRATION.md, SECURITY.md and IMPLEMENTATION_STATUS.md.
