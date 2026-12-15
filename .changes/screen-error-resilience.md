---
"@fluxwp/graphql": minor
---
The GraphQL client never hands a failed HTTP answer to a screen as data: a 4xx/5xx without GraphQL `errors` (WordPress maintenance `wp_die` JSON during a plugin update, a REST error, a proxy page) and a 2xx in the WordPress error shape throw `FlxGraphQLError`; 502/503/504 get the new code `UNAVAILABLE`, a failed `fetch()` is `NETWORK`. New helpers: `isFlxTransientError`, `isFlxExpectedError`, `flxQueryRetry` / `flxRetryDelay` (transient errors retried for about 2.5 minutes, access/input errors never) and `flxCodeForStatus`.
