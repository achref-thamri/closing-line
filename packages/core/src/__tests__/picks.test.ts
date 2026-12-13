import { describe, expect, it } from "vitest";
import { bookName, sideName } from "../picks.ts";

describe("bookName", () => {
    it("names known bookmakers and title-cases the rest", () => {
        expect(bookName("unibet_se")).toBe("Unibet");
        expect(bookName("betfair_ex_eu")).toBe("Betfair Exchange");
        expect(bookName("expekt")).toBe("Expekt");
    });
});

describe("sideName", () => {
    it("names the team a match-result selection backs", () => {
        const match = { homeTeam: "Bayern Munich", awayTeam: "Arsenal" };
        expect([sideName(match, "home"), sideName(match, "draw"), sideName(match, "away")]).toEqual([
            "Bayern Munich",
            "Draw",
            "Arsenal",
        ]);
    });
});
