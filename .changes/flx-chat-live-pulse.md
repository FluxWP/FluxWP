---
"@fluxwp/modules": patch
---
WhatsApp screen: reads the site's chat pulse file (`flxChatInbox.pulse`) every 2.5 s while visible and syncs at once when it changes, so new messages show within seconds on hosts without Flux Realtime; the GraphQL poll becomes a 30 s safety net while the file works. A sync that hangs is dropped after 25 s, error backoff stops at 60 s (was 120 s) and resets when the tab comes back, and an incoming line is notified only once.
