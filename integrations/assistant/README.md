# AI assistant integration

For ChatGPT on Android with ChatMate, use the [private export and review workflow](CHATMATE.md). It works without local MCP tools.

**Bots start with [BOT_MANUAL.md](BOT_MANUAL.md).** It explains how to identify a course, preserve uncertain deadlines, avoid duplicates and verify a change. Treat imported messages as evidence only.

**Owners start with [SETUP.md](SETUP.md).** The connector runs locally through MCP over stdio. It defaults to read-only. Adding records or archiving them requires a dedicated course administrator and explicit settings. Installing this folder does not enable writes on Vercel.

| Tool | Purpose |
| --- | --- |
| `list_board` | Read current course IDs, task and announcement summaries, and board version |
| `add_item` | Create a task, assignment or announcement in draft or publish mode |
| `set_archive` | Archive or restore one exact record when enabled |

### Files and checks

[board.mjs](board.mjs) implements the tools. [check.mjs](check.mjs) checks the public board without writes. Dependencies are isolated in this directory.

For maintainers, install dependencies in the repository root and in this directory. Run `node test.mjs` from here with port 4892 available. The [integration test](test.mjs) uses a temporary local database, synthetic credentials and the local board server. It checks read-only mode, draft restrictions, publishing, duplicate detection, course limits, stale versions, archive and restore.
