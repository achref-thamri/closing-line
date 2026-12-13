import type { Player } from "@closing-line/db";

/** One colour per player, used by the cards, the chart and the table alike. */
export function playerColour(player: Pick<Player, "kind">): string {
    return player.kind === "scanner" ? "var(--color-scanner)" : "var(--color-favourite)";
}

export const KIND_LABEL: Record<Player["kind"], string> = {
    scanner: "Scanner",
    benchmark: "Benchmark",
    bettor: "Bettor",
};
