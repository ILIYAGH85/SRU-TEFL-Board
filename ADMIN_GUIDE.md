# Operations guide

## Start a semester

1. Sign in as admin. Open Administration, then Add Semester. Set the actual term label, optional dates and Draft. Choose a previous term only if you want draft copies of its course structures. The copy omits deadlines, student progress, source credentials, class schedules and assignments.
2. Create or review courses. Give each a unique course code for structured imports. Verify professors, public contacts, classroom, sources and ordering. Publish the courses after checking them. The six original English-related courses remain available. Do not add عمومی courses.
3. Publish the semester and mark Current semester. The previous term becomes inactive. Keep it available for historical viewing or archive it afterward. Historical progress stays keyed to the original records.
4. Assign administrators and scope trusted sources to the new course IDs. A course contact is display metadata. Assigning a person’s display name never grants access.

## Daily work

- Add Work and select Task or Assignment. Pick the course and category. Choose a verification state separately from deadline certainty. Enter the wording exactly if unclear, leave the date blank if necessary and select Unknown or Awaiting clarification. A date alone needs no time. Set Extended only after verifying an extension. Save Draft, Scheduled with a Tehran date, or Published. Scheduled content is revealed on a fresh board read once eligible.
- Record any special instructions, files, group obligations, estimates and proof. Keep restricted sources as descriptions. Public links require HTTPS. Share only permitted public message permalinks. Redact student details, contact data and private links before publication. Review preview differences before saving. A corrected deadline belongs on the original record. Add the reason, retain source references and check History.
- Add Session with the first occurrence date, clock times, room and delivery mode. Weekly and Fortnightly need an end date. Enter an irregular class or holiday once. In Timetable, edit the specific occurrence, choose the scope and save. A date-specific cancellation stays visible. Moving to a different day is safest as a one-date cancellation and a separate makeup session. Resolve future exceptions before splitting a series. Today and week controls follow the selected calendar preferences.
- Add Presentation with the presentation date, optional group, status and related Work. Keep upload cutoffs on that Work. A passed date does not complete a presentation.
- Add Announcement with its effective and expiry dates, urgency, source, summary and links. Check the past and scheduled section after corrections.
- Add Material with metadata and page index. Use Metadata only for restricted materials. Supply a public link only when allowed. The PDF control can open a permitted local copy, navigate, zoom, search selectable text and remember a page. The student decides whether to save an offline copy. Text search is local to the opened PDF. The system performs no OCR or recording transcription.

## Review and restore

Import accepts plain message text, a JSON array or a UTF-8 CSV with a text column. Use Academic drafts for structured record arrays or CSV rows with type, title, course and other schema fields. Maximum 40 rows and 300 KB per UI file. Imported academic records start as drafts. Preview and review them individually. For message intake see TELEGRAM_INTEGRATION.md.

Use Administration to find and duplicate records, archive or restore selected records and export a scoped JSON snapshot or flattened CSV. Export files can contain private information and require secure storage. History shows changes and supports returning to a previous revision. A revision restoration produces a new revision. A 409 means someone else saved a newer version. Copy unsaved details, reload and compare before retrying. Do not restore a stale entire store to undo an ordinary edit.

## Permissions

Only the superadmin manages roles, course assignments, membership and disabling accounts. Enable student registration only after reviewing the abuse controls. An account must exist before assignment. Changes invalidate that user’s current session. Morg membership is independent of role. A course administrator needs both explicit course access and Morg membership for restricted records. Choose Morg as the audience at creation. If the audience was wrong, archive and recreate under the intended audience. Never put private URLs, grades, receipt details or Telegram IDs in public text.

## Student guidance

Viewing public information requires no login. The status button changes personal completion only. Open a record to set progress or record submission. Workspace contains notes, local reminders, checklists and estimates. Save personal data before clearing a browser. Account users can import guest data and sync explicitly. A conflict offers both copies. The personal JSON export excludes PDF bytes. Remove local PDFs separately on a shared device.

In Settings choose the language, calendar, week start, theme, alerts and data use. Exact deadline reminders default to 48 and 24 hours. Browser reminders require permission and an open supported browser. Personal date reminders are shown in the app. Use one-time ICS exports for an external calendar or subscribe to the optional public feed. Calendar software controls delivery and refresh timing.
