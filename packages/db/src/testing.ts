import { desc, eq } from "drizzle-orm";
import type { Bet, BetWithFixture } from "./bets.ts";
import type { Database } from "./client.ts";
import type { Fixture, JobRun, OddsSnapshot } from "./repositories.ts";
import { bets, fixtures, jobRuns, oddsSnapshots } from "./schema.ts";

/** Reads only tests need, to check what a job wrote. */
export function testReads(db: Database) {
    return {
        betsOf(playerId: string): Promise<Bet[]> {
            return db.select().from(bets).where(eq(bets.playerId, playerId)).orderBy(bets.createdAt);
        },
        async fixture(id: string): Promise<Fixture | undefined> {
            const [row] = await db.select().from(fixtures).where(eq(fixtures.id, id));
            return row;
        },
        /** The newest price per bookmaker and selection for a fixture. */
        latestOdds(fixtureId: string): Promise<OddsSnapshot[]> {
            return db
                .selectDistinctOn([oddsSnapshots.bookmaker, oddsSnapshots.selection])
                .from(oddsSnapshots)
                .where(eq(oddsSnapshots.fixtureId, fixtureId))
                .orderBy(oddsSnapshots.bookmaker, oddsSnapshots.selection, desc(oddsSnapshots.takenAt));
        },
        recentRuns(limit: number): Promise<JobRun[]> {
            return db.select().from(jobRuns).orderBy(desc(jobRuns.startedAt)).limit(limit);
        },
    };
}

/**
 * A complete open scanner bet for tests: home at 2.10 on a tracked fixture, 100 kr. Tests override what they check,
 * so every field has a real value and nothing needs a cast.
 */
export function testBet(overrides: Partial<Bet> = {}): Bet {
    return {
        id: "00000000-0000-7000-8000-000000000001",
        playerId: "scanner",
        fixtureId: "f".repeat(32),
        selection: "home",
        stakeOre: 10_000,
        lockedOdds: 2.1,
        bookmaker: "unibet_se",
        sharpFairOddsAtBet: 2.0,
        edgeAtBet: 0.05,
        status: "open",
        closingFairOdds: null,
        closingProvisional: null,
        clv: null,
        priceGoneAt: null,
        profitOre: null,
        createdAt: new Date("2026-11-01T10:00:00Z"),
        settledAt: null,
        ...overrides,
    };
}

/** `testBet` with its fixture, as the dashboard reads it. */
export function testBetWithFixture(overrides: Partial<BetWithFixture> = {}): BetWithFixture {
    return {
        ...testBet(),
        fixture: {
            homeTeam: "Nice",
            awayTeam: "Paris Saint Germain",
            kickoff: new Date("2026-11-21T15:00:00Z"),
            league: "soccer_france_ligue_one",
        },
        ...overrides,
    };
}
