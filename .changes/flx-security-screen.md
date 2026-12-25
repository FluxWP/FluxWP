---
"@fluxwp/modules": minor
"@fluxwp/graphql": minor
---
Two-step verification (`flxr-security`): new screen of Flux Admin's Roles module. On/off switch with how many people are protected, a card per method (authenticator app, e-mail, SMS, WhatsApp), the roles that must use it with the time to set it up, trusted devices, customers and the weekly reminder, and the list of people with panel access with a reset for a lost phone. New operations `FlxSecurityScreen`, `FlxTwoFactorSave`, `FlxTwoFactorReset`.
