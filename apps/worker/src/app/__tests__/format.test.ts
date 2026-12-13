import { describe, expect, it } from "vitest";
import { kroner, signedKroner } from "../format.ts";

describe("kroner", () => {
    it("formats øre as kroner, with a sign when asked", () => {
        expect(kroner(255_717)).toBe("2,557.17 kr");
        expect(signedKroner(89_717)).toBe("+897.17 kr");
        expect(signedKroner(-150_000)).toBe("−1,500 kr");
    });
});
