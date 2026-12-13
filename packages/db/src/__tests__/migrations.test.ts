import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

const folder = join(import.meta.dirname, "..", "..", "migrations");
const files = readdirSync(folder)
    .filter((file) => file.endsWith(".sql"))
    .sort();

async function run(db: PGlite, file: string): Promise<void> {
    await db.exec(readFileSync(join(folder, file), "utf8").replaceAll("--> statement-breakpoint", ""));
}

describe("0021_drop_bet_logging", () => {
    it("deletes the bettors' bets and chat sessions and keeps everything else", async () => {
        const db = new PGlite();
        const index = files.indexOf("0021_drop_bet_logging.sql");
        for (const file of files.slice(0, index)) await run(db, file);
        await db.exec(`
            insert into players (id, name, kind, starting_bankroll_ore, telegram_chat_id) values
                ('scanner', 'Scanner', 'scanner', 1000000, null),
                ('owner', 'Owner', 'bettor', 1000000, '1');
            insert into fixtures (id, league, home_team, away_team, kickoff)
                values ('evt1', 'soccer_epl', 'Liverpool', 'Arsenal', now());
            insert into bets (id, player_id, fixture_id, market, selection, stake_ore, locked_odds, bookmaker) values
                ('00000000-0000-7000-8000-000000000001', 'scanner', 'evt1', 'h2h', 'home', 10000, 2.1, 'unibet_se');
            insert into bets (id, player_id, event_name, market, selection, stake_ore, locked_odds, bookmaker,
                              self_reported, status, cashout_offer_ore, profit_ore, settled_at) values
                ('00000000-0000-7000-8000-000000000002', 'owner', 'Aurora – Team Liquid', 'winner', 'Aurora',
                 10000, 3.2, 'nordicbet', true, 'cashed_out', 12000, 2000, now());
            insert into chat_sessions (chat_id, kind, value, updated_at) values
                (1, 'bet_draft', '{}', now()),
                (2, 'join_request', '{"name": "Ann"}', now());
        `);

        await run(db, "0021_drop_bet_logging.sql");

        const bets = await db.query<{ player_id: string; status: string }>("select player_id, status from bets");
        expect(bets.rows).toEqual([{ player_id: "scanner", status: "open" }]);
        const chats = await db.query<{ kind: string }>("select kind from chat_sessions");
        expect(chats.rows).toEqual([{ kind: "join_request" }]);
        const players = await db.query<{ id: string }>("select id from players order by id");
        expect(players.rows.map((row) => row.id)).toEqual(["owner", "scanner"]);
        await db.close();
    }, 30_000);
});

describe("0022_drop_market", () => {
    it("keeps every bet and price, and still allows one bet per selection", async () => {
        const db = new PGlite();
        const index = files.indexOf("0022_drop_market.sql");
        for (const file of files.slice(0, index)) await run(db, file);
        await db.exec(`
            insert into players (id, name, kind, starting_bankroll_ore) values ('scanner', 'Scanner', 'scanner', 1000000);
            insert into fixtures (id, league, home_team, away_team, kickoff)
                values ('evt1', 'soccer_epl', 'Liverpool', 'Arsenal', now());
            insert into bets (id, player_id, fixture_id, market, selection, stake_ore, locked_odds, bookmaker) values
                ('00000000-0000-7000-8000-000000000001', 'scanner', 'evt1', 'h2h', 'home', 10000, 2.1, 'unibet_se');
            insert into odds_snapshots (fixture_id, bookmaker, market, selection, price, bookmaker_updated_at, taken_at, kind)
                values ('evt1', 'pinnacle', 'h2h', 'home', 2.0, now(), now(), 'poll'),
                       ('evt1', 'pinnacle', 'h2h', 'home', 1.9, now(), now(), 'closing');
        `);

        await run(db, "0022_drop_market.sql");

        const bets = await db.query<{ selection: string }>("select selection from bets");
        expect(bets.rows).toEqual([{ selection: "home" }]);
        const odds = await db.query<{ kind: string }>("select kind from odds_snapshots order by price");
        expect(odds.rows.map((row) => row.kind)).toEqual(["closing", "poll"]);
        await expect(
            db.exec(`insert into bets (id, player_id, fixture_id, selection, stake_ore, locked_odds, bookmaker) values
                ('00000000-0000-7000-8000-000000000002', 'scanner', 'evt1', 'home', 10000, 2.1, 'leovegas')`),
        ).rejects.toThrow("bets_one_per_selection");
        await expect(
            db.exec(`insert into bets (id, player_id, fixture_id, selection, stake_ore, locked_odds, bookmaker) values
                ('00000000-0000-7000-8000-000000000003', 'scanner', 'evt1', 'over', 10000, 2.1, 'leovegas')`),
        ).rejects.toThrow("bets_selection");
        await db.close();
    }, 30_000);
});
