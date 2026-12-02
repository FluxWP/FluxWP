---
"@fluxwp/modules": patch
"@fluxwp/graphql": patch
---
CRM: Settings › WhatsApp clean-up card (preview, confirm, batch delete of WhatsApp-only contacts and copied chat messages); the "write WhatsApp messages to the timeline" switch is gone (`chatEvents` stays in the schema as an ignored field); new `flxCrmChatCleanup` query and `flxCrmChatCleanupRun` mutation.
