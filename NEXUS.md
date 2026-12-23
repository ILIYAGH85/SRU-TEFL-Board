# Nexus setup

Set in Vercel (Preview needs its own values and, ideally, its own Blob store):

- TEFL_ADMIN_PASSWORD, SESSION_SECRET (SESSION_SECRET needs 32+ characters; without it
  the admin password does, or every request returns 503)
- TELEGRAM_WEBHOOK_SECRET
- TELEGRAM_BOT_TOKEN (attachment and PDF retrieval)
- NEXUS_REVIEW_TOKEN (32+ random characters, sent by Felix as X-Nexus-Token)
- APP_ORIGIN (the preview URL, for Preview)

Then sign in as Superadmin and run the configureNexus action once.

Open items: ChatMate suggestions are not visible to the Felix API; channel and
anonymous-admin posts are ignored; PDF extraction is not yet verified on Vercel.
