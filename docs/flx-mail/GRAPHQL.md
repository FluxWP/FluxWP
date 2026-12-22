# Flux Mail GraphQL

Every Flux Mail screen reads and writes through GraphQL: settings, templates, the send log, the system check, connections, the blocklist, the queue, Send and the mailbox. The exception is the dialogs of Connections (QR, server settings, tests), which use the `flxi/v1` REST routes.

Registration runs on `flx_gql_register` and is skipped when Flux GraphQL is not loaded. REST keeps working either way.

## Settings

`flxMailSettings` returns the form. Passwords are `FlxMailSecret` (`set`, `mask`, `fromConfig`) and the value is never selected. `flxMailSettingsUpdate` takes the same fields. An empty secret is left as stored; `"__clear__"` removes it. `FLXI_SMTP_PASS`, `FLXI_SMTP_NOREPLY_PASS` and `FLXI_IMAP_PASS` come back as `fromConfig: true`; a write to one of them is refused with `INVALID_INPUT`. `mask` is always the fixed `••••••••` when a value is set (empty otherwise), never part of the password. An invalid email in `flxMailSettingsUpdate` is a field error; the classic form and the MCP tool keep dropping an invalid address to the default.

The kit’s generated `flxiSettings` field is only `tagline` and `footerArt` (the `flxi_settings` option slice). The screen does not use it. `FlxMailSettings` is the screen: the whole form, the write-only secrets and the read-only status (last test, WooCommerce brand time, another SMTP plugin, account notes, active social-login plugins, quota, DNS, opt-out counts).

`flxMailSettingsUpdate` and the classic settings form both call `FLXI_Settings_Service::save()`, which calls `flxi_sanitize_setting()` and `flxi_update_settings()`. A non-empty address that is not an email is rejected there for every writer. An empty address keeps the stored default, the same as a blank classic field. A settings test (`flxMailTestSend` with no template) writes `flxi_last_test` once.

Logos go through the shared `POST /flx/v1/upload` with context `flx-mail/logo`, then `logoUploadId` / `logoWhiteUploadId` on the settings input.

## Other operations

Templates are a connection (`first` at most 50): `flxMailTemplates`, `flxMailTemplate`, `flxMailTemplateUpdate`, `flxMailTemplateReset`. WooCommerce rows only toggle and link to WooCommerce’s own editor.

`flxMailPreview` renders saved or unsaved content. `flxMailPreviewPdf` exports that render. `flxMailTestSend` sends a test (settings, a template, or the send screen’s unsaved `free` content). `flxMailDnsCheck` stores SPF, DMARC and MX. `flxMailWcBrandApply` copies the brand onto WooCommerce emails. `flxMailImapTest` checks the saved mailbox login and does not return the password.

`flxMailLogs` filters by status, channel, template, campaign and search. `flxMailLog` includes the body only when “store the content” is on. `person` is the shared `FlxPerson` when Flux CRM is active and `flxcrm_gql_can_see_contact` allows it; otherwise null.

`flxMailSystemChecks` is the `flxi.*` rows. It is an empty list when Flux Speed owns the system screen.

## Blocklist, queue and Send

`flxMailBlocklist` lists full blocks (kept by Flux Chat) and opt-outs per channel, filtered by `type`, `channel` and `search`. `flxMailBlockAdd`, `flxMailBlockRemove`, `flxMailOptoutAdd` and `flxMailOptoutRemove` change it. `flxMailFullBlocks` says whether full blocks are available.

`flxMailSendForm` returns what the form needs (channels, sources, connections). `flxMailRecipientsPreview` counts the recipients and says who is left out. `flxMailCampaignCreate` starts a send. `requestId` is made once by the client: the same id never makes a second send. A repeat returns the first send with `repeated: true`; a request that arrives while the first is still running gets `CONFLICT`. One recipient is sent at once, more go to the queue. `flxMailMediaAdd` stores an uploaded file and returns its address.

`flxMailQueue` returns one send (or everything): counts, rows as a connection, Netgsm batches and events. `flxMailCampaignPause`, `flxMailCampaignResume`, `flxMailCampaignStop`, `flxMailNetgsmReport` and `flxMailNetgsmCancel` act on it. `flxMailQueueRun` moves one slice within a server budget; the screen calls it at most every 10 seconds and only while its tab is visible.

## Mailbox

`flxMailMailboxStatus` has the counters and the last sync. `flxMailMailbox` lists a folder; `flxMailMailboxMessage` returns one email with its HTML, files and conversation. Reading does not mark it: the client calls `flxMailMailboxMark` (up to 100 ids). `flxMailMailboxSync` fetches for up to 20 seconds and says when there is `more`.

The HTML is what the sender wrote. Show it only in a sandboxed frame without scripts, and load remote images only when the reader asks. File addresses carry a REST nonce and answer with the raw bytes.

`flxMailMailboxReply` makes a draft (`REPLY`, `REPLY_ALL`, `FORWARD`) and sends nothing. `flxMailDraftCreate`, `flxMailDraftSave`, `flxMailDraftDelete` and `flxMailDraftPreview` work on drafts; `flxMailDraftAi` lets Flux AI write one, which waits for approval. `flxMailDraftSend` sends a draft once: a repeat or a request that arrives meanwhile gets `CONFLICT`. `flxMailLayouts`, `flxMailLayoutSave` and `flxMailLayoutDelete` are the layouts.

A missing record is a top level `NOT_FOUND` error. A bad field is an `INVALID_INPUT` entry in the payload’s `errors`, with `field`.

## Access and dates

Every root field requires `manage_options` or `flxi_manage`. `flxi_manage` is registered on `flx_gql_capabilities` and is present on `flxViewer.capabilities` for a user who has it.

Dates are `FlxDateTime` through `flx_gql_datetime()`. The send log stores `created_at` as GMT (`flxi_now()`, `current_time( 'mysql', true )`). The field is that GMT instant; `label` follows the site timezone. Last test, DNS `checkedAt`, WooCommerce brand time and quota `next` are Unix timestamps. Template and settings writes go through `flxi_save_template()` (`flxi_template_saved` once) and `flxi_update_settings()`, which the rest of the plugin reads back with `flxi_template()` and `flxi_setting()`.
