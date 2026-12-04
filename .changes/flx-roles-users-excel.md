---
"@fluxwp/modules": minor
---
Roles: the Users screen can download the users as Excel ("Download users", same columns as the import), download an empty template and import users from Excel or CSV ("Import users"): the file is read and every row is planned first (new, update, unchanged, conflict) with nothing written; existing users are matched by ID, e-mail, WhatsApp number or username, organizations by name ignoring case and Turkish letters, and an IBAN can belong to one user only.
