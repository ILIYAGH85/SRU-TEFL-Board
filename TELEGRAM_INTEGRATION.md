# Telegram intake

For ChatGPT on Android with ChatMate, use the [private export and review workflow](integrations/assistant/CHATMATE.md). It works without local MCP tools.

## Operational boundary

No bot was created, registered or given access to a chat. No academic content was sent or imported from live Telegram into the release. Development access to selected class records established course names. ChatGPT and ChatMate sessions do not provide the hosted board with background access. A deployed bot only receives updates Telegram makes available after configuration. Existing history requires authorized, manually submitted evidence.

The manual path works with no bot. Use Import, select Messages, paste a redacted academic message or provide rows containing text and optional course ID, chat, thread, sender, message and attachment filename. IDs must be strings. Manual messages always enter review. The separate Academic drafts mode creates unpublished records and requires administrative access. An assistant can prepare a JSON file for review. Never provide it with a student session, deployment token or shared administrator password.

## Optional bot setup

1. Obtain explicit approval for the bot in the intended academic chat. Use a dedicated Bot API bot and the minimum permissions needed for that chat. Prefer a dedicated announcement channel. Limit updates to message, edited_message, channel_post and edited_channel_post. Privacy mode can restrict visibility. Do not broaden permissions to capture unrelated conversation.
2. Configure a random TELEGRAM_WEBHOOK_SECRET accepted by Telegram's secret_token parameter in the target server environment. Keep the bot token exclusively in a secure provisioning environment. Register setWebhook to the exact HTTPS APP_ORIGIN followed by /api/board with that secret and allowed updates. Confirm getWebhookInfo through a trusted client. No bot token is used by the website.
3. Sign in as superadmin and register the stable numeric chat, sender and optional thread IDs. A channel post may identify the sender by sender_chat rather than from. Match the effective identity exactly. Empty thread means unthreaded messages only. Assign the course, semester and authority. Set Enabled. Leave automatic publication off.
4. The Check receiver control shows server-side configuration and the last verified accepted delivery. It cannot prove Telegram can reach the server. Send a permitted, non-sensitive staging message through an authorized test channel. Verify the queue, timestamp, sender scope and review behavior. Confirm duplicate delivery remains a single queue entry. Do not use a real deadline as a health probe.
5. Only after testing, choose whether a narrowly scoped source should publish Work automatically. The course must have a unique code in the active semester. Only Official and Representative sources can qualify. Unstructured messages, forwarded content and all corrections remain subject to human review.

## Deterministic contract

The exact accepted format for a structured message is

```text
TEFL|COURSE_CODE|Task|TITLE|unknown
TEFL|COURSE_CODE|Assignment|TITLE|YYYY-MM-DD|HH:mm
```

Clock time is optional and applies in Tehran. Dates use Gregorian ASCII digits in this strict automation format. No clock time is inferred. Use the review path for Persian calendar wording, relative expressions and other languages. A canonical message must match the configured chat, sender, topic, code and active semester. A conflicting title, ambiguous phrase, attachment, prior edit, unsupported category or validation failure prevents automatic publication. Existing records never receive automatic overwrites. Original evidence and normalized matching strings are separate. No imported text can change access controls or run commands.

The heuristic stage normalizes mixed digits, Arabic and Persian letter variants and spacing. It uses course titles, aliases, selected Persian names, keywords and Gregorian date candidates. Results are suggestions. Similar words or numbers can be misunderstood. It cannot infer arbitrary sarcasm, resolve all cross-message conflicts, inspect media or identify an author's intent. Require human approval for free-form material. The configurable registry supports trusted Work creation only. Automatic cancellation, arbitrary task changes and publication of private source text are intentionally excluded.

## Operations

The queue shows the original, proposal, authority, language, detected ambiguity, exact-title conflicts and related IDs. Compare changes before merging. Selecting a merge target loads its existing values so omitted fields do not disappear. Apply verified changes manually and check Preview. Approve as a draft, publish or choose a scheduled release. Clarify is an internal state and does not contact anyone. Duplicate and Rejected preserve the evidence. A manual reference never proves origin.

New verified evidence records a delivery timestamp. Invalid scope is rejected before storage. A failed write can be retried after refreshing because repeated normalized messages in the same course and semester are deduplicated. Identical text can be a false match for two separate tasks. Review duplicate counts and use explicit manual creation when necessary. For stale data inspect getWebhookInfo, the configured URL, topic and sender, delivery permissions and store quota. There is no historical backfill, durable external job queue, outgoing Telegram, scheduled health monitor or persistent error ledger.

Keep private message references within the review queue. An administrator may add an exact public HTTPS t.me channel permalink in Source link. Never invent message numbers. For a private group retain the restricted source description and omit the URL. Attachments are registered by metadata only. Neither the bot nor the manual importer downloads files.
