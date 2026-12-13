# Architecture

One worker process runs the jobs and the Telegram conversations. A Next.js dashboard reads the same Postgres database.

```mermaid
flowchart TB
    main["apps/worker<br/>main.ts · compose.ts"] --> runner["scheduler<br/>minute planner + job runs"]
    runner --> app
    subgraph app["use cases"]
        direction LR
        a1[syncFixtures] ~~~ a2[pollOdds] ~~~ a3[settleBets] ~~~ a4[CreditGuard]
        a5[Bettors] ~~~ a6[BetFlow] ~~~ a7[SettleFlow] ~~~ a8[tips] ~~~ a9[weeklyReport]
    end
    app --> core["packages/core: pure<br/>devig · value · staking · settlement · credits · schedule"]
    app --> ports["ports<br/>OddsSource · ResultsSource"]
    adapters["adapters<br/>The Odds API · football-data.org · Telegram"] -. implement .-> ports
    app --> db["packages/db<br/>Drizzle schema · migrations · repositories"]
    db --> pg[("PostgreSQL 18<br/>PGlite in tests")]
```

```
apps/worker/      jobs, Telegram flows, adapters, use cases, scheduler, entry point
apps/web/         Next.js dashboard (server components read the database; demo data without one)
apps/backtest/    replays the scanner on past seasons (command line)
packages/core/    pure betting maths and rules, no I/O
packages/db/      Drizzle schema, SQL migrations, repositories
packages/config/  zod-validated settings and secrets
docs/adr/         architecture decision records
docker/           Dockerfiles and backup scripts
```

Imports point inward: `core` imports nothing, use cases reach vendors only through ports, and only adapters know
vendor APIs. `compose.ts` wires everything together and `main.ts` starts and stops it. ESLint enforces the package
layers: `core` imports no other package, `config` and `db` import only `core`, and apps never import each other.

## Jobs

Every minute the worker asks a pure function which jobs are due, from the clock and the stored fixtures
([ADR 0001](adr/0001-schedule-with-a-minute-planner.md)). Each job has a window and a unique key, claimed in the
database before it runs, so a job runs at most once and never late, even across restarts.

The Odds API's free plan has 500 credits a month. Every call goes through a credit guard
([ADR 0004](adr/0004-credit-guard.md)). It spreads credits over the days left, keeps a reserve for closing prices and
scores, warns at 70% and 90%, and pauses when they run out.

Results come free from football-data.org. It doesn't cover Serie B or the Belgian Pro League, so those settle from
The Odds API's scores: one call a day at 22:00 UTC, 2 credits, covering three days. If the guard refuses the call,
the matches stay open until the next day.

The two feeds name some clubs differently, so results are matched by name and kickoff, with odd cases pinned in
`PINNED_NAMES` (`packages/core/src/teams.ts`). A match still missing six hours after kickoff gets one Telegram alert.
Pin the name within 48 hours or its bets are voided. Promoted clubs are the usual cause, so check the list each
August.

## Data

The database refuses bad data: automated players get one bet per selection (a unique index), only open bets settle,
money is whole øre, and check constraints cover the rest. Every scanner decision is stored,
passes included ([ADR 0010](adr/0010-record-every-decision.md)), and a half-entered Telegram bet survives a restart
([ADR 0009](adr/0009-chat-state-in-the-database.md)).

## Tests

The maths has property-based tests (fast-check). Use cases run against a real Postgres engine in-process (PGlite),
adapters against recorded API responses, and CI runs the repositories again on Postgres 18. A Playwright test drives
the dashboard, and a Docker smoke test boots the whole stack.

## Tech stack

TypeScript (strict, ESM, erasable syntax only) on Node 24 · pnpm workspaces + Turborepo · PostgreSQL 18 + Drizzle
ORM · PGlite · zod · pino · grammY · Next.js (App Router, server components) · Tailwind CSS · Recharts · Vitest +
fast-check · Playwright · ESLint (typescript-eslint strict) · Prettier · husky + lint-staged · Docker Compose ·
GitHub Actions.

Node runs the TypeScript sources directly, so there is no build step and the container runs exactly what was tested
([ADR 0005](adr/0005-typescript-without-a-build-step.md)).
