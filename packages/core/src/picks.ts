import type { Outcome } from "./settlement.ts";

/** Display names for The Odds API's bookmaker keys. */
const BOOK_NAMES: ReadonlyMap<string, string> = new Map([
    ["pinnacle", "Pinnacle"],
    ["nordicbet", "NordicBet"],
    ["marathonbet", "Marathonbet"],
    ["betsson", "Betsson"],
    ["unibet_se", "Unibet"],
    ["leovegas_se", "LeoVegas"],
    ["sport888", "888sport"],
    ["casumo", "Casumo"],
    ["coolbet", "Coolbet"],
    ["betfair_ex_eu", "Betfair Exchange"],
    ["matchbook", "Matchbook"],
    ["williamhill", "William Hill"],
]);

/** A bookmaker's display name; unknown keys are title-cased ("expekt" → "Expekt"). */
export function bookName(book: string): string {
    return (
        BOOK_NAMES.get(book) ??
        book
            .split("_")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ")
    );
}

/** The team a match-result selection backs, or "Draw". */
export function sideName(match: { homeTeam: string; awayTeam: string }, selection: Outcome): string {
    if (selection === "home") return match.homeTeam;
    if (selection === "away") return match.awayTeam;
    return "Draw";
}
