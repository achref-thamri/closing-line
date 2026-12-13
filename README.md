# Closing Line

[![CI](https://github.com/achref-thamri/closing-line/actions/workflows/ci.yml/badge.svg)](https://github.com/achref-thamri/closing-line/actions/workflows/ci.yml)

Can a program, or a good bettor, beat the bookmakers? Closing Line tests that on European football.
It finds bookmakers paying more than a bet is worth, sends those as tips on Telegram, and measures every player the
same way. Real money comes only after a long track record.

![Dashboard with demo data: leaderboard, bankroll chart and latest bets](docs/images/dashboard-demo.png)

<p>
  <img src="docs/images/telegram-tip.png" width="380" alt="A value tip in Telegram with an I bet this button per bookmaker">
  <img src="docs/images/telegram-log.png" width="300" alt="Logging a bet in Telegram with /log, one question at a time">
</p>

_The dashboard, a tip and a logged bet, all on demo data._

## The idea

Pinnacle is the sharpest bookmaker, so its odds minus its margin count as the fair price. When Unibet or LeoVegas
pays at least 3% more than that (2% on draws), the scanner bets and sends a tip. Longer odds need a bigger edge, and outsiders
(fair odds of 5 or more) are skipped.

```mermaid
flowchart LR
    P["Pinnacle odds"] --> F["Fair price<br/>(margin removed)"]
    U["Unibet / LeoVegas odds"] --> E{"Pays 3%+ more<br/>(2% on draws)?"}
    F --> E
    E -- "yes" --> T["Bet + tip<br/>on Telegram"]
    E -- "no" --> X["Pass,<br/>reason stored"]
    T --> C["Closing price<br/>before kickoff"]
    C --> V["CLV: did we beat it?"]
```

One bet winning is mostly luck, so bets are judged by closing line value (CLV): did you get a better price than the
market's last one before kickoff? Over a few hundred bets, that's the best sign of real skill. A player also has to
beat a benchmark that just backs the favourite in every match.

[How it works](docs/how-it-works.md) follows one bet from the odds to the stake and the CLV, with real numbers.

| Player        | Bets on                                                                                           |
| ------------- | ------------------------------------------------------------------------------------------------- |
| Value scanner | Prices far enough above the fair price for their odds, fair odds under 5; pauses after a bad week |
| Favourite     | Pinnacle's favourite in every match, flat stake (the benchmark)                                   |
| Bettors       | Their own real bets, logged on Telegram, from a tip or their own judgement                        |

## What happens each day

```mermaid
flowchart LR
    S["06:00<br/>Fetch fixtures"] --> M["Match-day and Wednesday<br/>morning odds poll"]
    M --> P["15 min before kickoff<br/>Odds poll + closing prices"]
    P --> R["Hourly<br/>Settle results"]
```

- Each odds poll reads Pinnacle, Unibet, LeoVegas and six reference books in one call. A tip says the lowest price
  still worth taking, and a later message says so if the price is gone.
- Just before kickoff, open bets get their CLV and the benchmark places its bet. The scanner doesn't bet then, since
  that price is the closing price.
- Finished matches settle within the hour.

## On Telegram

| Command | What it does                                                      |
| ------- | ----------------------------------------------------------------- |
| `/log`  | Log a bet, one question at a time, with buttons for known answers |
| `/open` | Settle an open bet, cash-outs included                            |
| `/undo` | Delete your last bet while it is open                             |

Tips come with an "I bet this" button per bookmaker that logs the bet. Telegram also gets a morning reminder of open
bets and a Monday report with everyone's results.

## Running it

Needs Node 24 and pnpm. No Docker or database needed locally.

```sh
corepack enable
pnpm install
pnpm check                             # format, lint, typecheck, unused code, tests
pnpm --filter @closing-line/web dev    # dashboard on demo data, http://localhost:3300
```

To run Closing Line itself, copy `.env.example` to `.env`, add four free keys and start
`node --env-file=.env apps/worker/src/main.ts`. [Running and deploying](docs/operations.md) says where to get the
keys, how to pick bookmakers outside Denmark, and how to host it on your own server.

## Going live

It covers eight leagues (Premier League, Championship, Bundesliga, La Liga, Serie A, Ligue 1, Serie B and the Belgian
Pro League) on free data plans. The record is kept on paper until a player qualifies: that takes 300 settled bets over at
least three months, with positive average CLV, a better ROI than the favourite benchmark and a drawdown under 30%.
For the scanner, only bets its current rules would still place count (ADR 0012). The dashboard shows where each
player stands.

## What the data shows

- Every rule in the scanner has evidence behind it, from past seasons and the live record, with the figures in
  [scanner rules](docs/scanner-rules.md). Rules that didn't hold up, like over/under 2.5 and Betfair as a tip book,
  are listed there too.
- Prices taken 4-7 days before kickoff have beaten the closing price most often.
- A goal model of its own doesn't beat Pinnacle's prices ([ADR 0011](docs/adr/0011-no-goal-model-player.md)), so
  the scanner only looks for slow or generous bookmakers.

## Limits

- The record is kept on paper until the go-live rule passes. Bookmakers limit accounts that keep beating them, so a
  record that works may not survive real stakes.
- It can't find mistakes the whole market makes, only bookmakers lagging Pinnacle.
- A few hundred bets still leave a wide range on the true CLV.

## Reading the code

Five files that show how it works:

- [`packages/core/src/scanner.ts`](packages/core/src/scanner.ts): fair prices, value bets and the scanner's rules
- [`apps/worker/src/app/pollOdds.ts`](apps/worker/src/app/pollOdds.ts): one odds poll, from prices to bets and tips
- [`packages/core/src/schedule.ts`](packages/core/src/schedule.ts): which jobs are due, as a pure function
- [`apps/worker/src/app/creditGuard.ts`](apps/worker/src/app/creditGuard.ts): keeping a free API quota alive for a month
- [`packages/core/src/goLive.ts`](packages/core/src/goLive.ts): the rule a player must pass before real money

And the three hardest decisions: [Pinnacle as the fair price](docs/adr/0003-pinnacle-as-the-fair-price.md),
[the closing line from our own snapshot](docs/adr/0006-closing-line-from-our-own-snapshot.md) and
[go-live counts only today's rules](docs/adr/0012-go-live-counts-todays-rules.md).

## More

- [How it works](docs/how-it-works.md): the maths of one bet
- [Architecture](docs/architecture.md): code layout, tech stack and tests
- [Running and deploying](docs/operations.md): settings, the back-test, deployment and backups
- [Scanner rules](docs/scanner-rules.md): why each scanner setting is what it is, with the back-tests
- [Decision records](docs/adr/): why things are built the way they are

Not betting advice. This is a personal project, under the [MIT license](LICENSE).
