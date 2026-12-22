# Connect your assistant to SRU TEFL Board

This local connector needs a chatbot host supporting **local MCP over stdio** and Node.js 24. A prompt alone cannot run it. A hosted chatbot without local tools needs a separate authenticated integration. No inbound port, new database, API key or paid AI service is required. Existing hosting limits still apply.

## 1. Start read-only

From the repository root, run `cd integrations/assistant`. If using the standalone ZIP, open its extracted folder instead. Run the following commands there.

```sh
npm ci --ignore-scripts
node check.mjs
```

The check reads the live public board. In the chatbot's MCP settings merge this entry, replacing the path with the absolute path on the machine running the chatbot. Use forward slashes on Windows.

```json
{"mcpServers":{"sru":{"command":"node","args":["--use-system-ca","--use-env-proxy","/absolute/path/board.mjs"]}}}
```

Restart the host, give the bot BOT_MANUAL.md and ask "Use list_board to list my TEFL courses. Make no changes." If the tool is missing, verify your client supports stdio. A chatbot with browser control can instead follow the manual's browser steps in a dedicated session.

## 2. Grant narrow access

Use a dedicated bot-only account, never the owner's admin credentials. Public registration was disabled when checked. If no spare bot account exists, the owner must arrange account creation before continuing. The existing app supports registration when enabled, with no administrator create-user button. Do not use another student's account. No account or hosting setting has been changed by this kit.

As superadmin open https://sru-tefl-board.vercel.app/#Users and assign the dedicated account **Course administrator**. Select only intended courses, leave Morg off and save. Use the exact IDs returned by list_board. For example, course-1 was Fiction and fr-4051 was French I at the time of inspection.

Set environment variables through the MCP host's secret manager. Alternatively put the following in a private file outside the repository and outside any folder the assistant can read. Restrict its permissions to your OS account. Add "--env-file=/absolute/private/sru.env" to args immediately before the script path. Never upload that file or paste secrets into a prompt.

```text
SRU_USER=your_dedicated_bot_username
SRU_PASSWORD="replace locally with the bot password"
SRU_COURSES=course-1,fr-4051
SRU_MODE=draft
SRU_ARCHIVE=no
```

The course list must match the account exactly. Restart after changes. First check list_board. Start with one real, authorized draft and inspect it in Administration. Set SRU_MODE=publish for authorized direct publishing. Set SRU_ARCHIVE=yes to allow archive and restore. Draft mode can only archive drafts. Publish mode with archive enabled can archive any supported public-audience record in scope, including work added by humans. No permanent deletion or mass actions are exposed.

## 3. Operate safely

Only connect a trusted, owner-only chatbot. Limit its tools to this connector and disable shell, filesystem and unrelated browser access. The connector trusts its host and cannot identify who is speaking. A public bot needs separate user authentication and authorization. Keep host confirmation on for destructive actions unless a trusted owner-only workflow validates exact targets. Do not forward arbitrary messages into a write-enabled bot. Basic text filters cannot detect all private content. Scoped titles, including drafts, reach the model in write mode.

The connector uses the existing site login and holds its session in memory. Server permissions remain authoritative. The bot account itself has wider rights than these tools, so protect its password. Check Administration → History for changes. For an incorrect archive, use Administration → Archived → Restore. To revoke access disable the account in Users, remove the credentials and restart the host. A 409 means the board changed. A 403 can indicate wrong permissions or origin. Never disable TLS verification.

No background listener is included. The host must invoke tools. Publishing does not grant Telegram access. The bot cannot alter courses, sessions, permissions, private records, or personal notes through these tools.
