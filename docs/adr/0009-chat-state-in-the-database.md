# 9. Telegram join requests live in the database

Date: 2026-11-03. Status: accepted.

## Context

Someone who sends `/start` waits for the owner's Allow or Deny. The worker kept pending join requests in memory, and
`main` deploys itself after every green CI run, so a join request sent before a restart lost the person's name.

## Decision

- A `chat_sessions` table holds one row per chat and kind (`join_request`), with the value as JSON and the time it
  was written. The flow reads and writes it on every message; there is no cache.
- The flow checks a stored value with zod when it reads it. A row that doesn't fit falls back to the chat id as the
  name, instead of the flow failing on it.
- `chat_id` is a `bigint`, because Telegram group ids go beyond 32 bits.

## Consequences

- Deploys and crashes no longer lose join requests.
- Each message costs one or two small primary-key queries, which is nothing at this volume.
- The worker is still the only process that talks to Telegram, so two writers racing on the same row is not a
  concern; it would be if the worker ever ran as more than one instance.
