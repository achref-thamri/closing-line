/**
 * Redraws the README images from demo data: the dashboard (served in demo mode on port 3100) and a tip, drawn
 * from the real message code. docs/operations.md has the commands.
 */
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { formatTip, type Tip } from "../src/app/tips.ts";

const images = join(fileURLToPath(new URL(".", import.meta.url)), "../../../docs/images");

const tip: Tip = {
    homeTeam: "Hull City",
    awayTeam: "Watford",
    kickoff: new Date("2026-11-07T15:00:00Z"),
    pick: "Watford",
    fairOdds: 2.97,
    minOdds: 3.03,
    offers: [
        { bookmaker: "unibet_se", offeredOdds: 3.1, netOdds: 3.1, edge: 0.044 },
        { bookmaker: "nordicbet", offeredOdds: 3.05, netOdds: 3.05, edge: 0.027 },
    ],
    paperStakeKr: 50,
    seenAt: new Date("2026-11-07T08:02:00Z"),
};

function escape(text: string): string {
    return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** Chat bubbles in a neutral style. */
function chat(title: string, messages: string[]): string {
    const bubbles = messages
        .map((message) => `<div class="msg"><div class="bubble">${escape(message)}</div></div>`)
        .join("");
    return `<!doctype html><meta charset="utf-8"><style>
        body { margin: 0; background: #e8edf2; font: 15px/1.4 -apple-system, "Segoe UI", sans-serif; }
        header { background: #fff; padding: 12px 16px; font-weight: 600; border-bottom: 1px solid #d0d7de; }
        main { padding: 12px 16px 16px; display: flex; flex-direction: column; gap: 8px; width: 420px; }
        .msg { display: flex; flex-direction: column; max-width: 85%; align-self: flex-start; }
        .bubble { white-space: pre-wrap; padding: 8px 12px; border-radius: 12px; background: #fff; }
    </style><header>${escape(title)}</header><main>${bubbles}</main>`;
}

const browser = await chromium.launch();
try {
    const page = await browser.newPage({ deviceScaleFactor: 2 });

    // The top of the page: leaderboard, chart and the first bets. 1440 px shows every column of the table.
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("http://localhost:3100");
    // Real bets must never end up in the README: stop unless the dashboard is running on demo data.
    if ((await page.getByText("Demo data").count()) === 0) {
        throw new Error("the dashboard on port 3100 isn't showing demo data; start it without DATABASE_URL");
    }
    await page.getByTestId("bankroll-chart").locator("svg").first().waitFor();
    await page.screenshot({ path: join(images, "dashboard-demo.png") });

    await page.setViewportSize({ width: 452, height: 400 });
    const tipText = formatTip(tip, "Europe/Copenhagen") ?? "";
    await page.setContent(chat("Closing Line (example tip)", [tipText]));
    await page.locator("main").screenshot({ path: join(images, "telegram-tip.png") });
} finally {
    await browser.close();
}
console.log("wrote dashboard-demo.png and telegram-tip.png");
