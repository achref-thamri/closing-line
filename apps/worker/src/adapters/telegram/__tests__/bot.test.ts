import { beforeEach, describe, expect, it, vi } from "vitest";
import { botInfo } from "../../../__tests__/helpers.ts";
import { hasAction } from "../../../app/chat.ts";
import { silentLogger } from "../../../lib/logger.ts";
import { COMMANDS, createTelegramBot, type BotFlows } from "../bot.ts";

const chat = { id: 200, type: "private", first_name: "Sam" } as const;
const from = { id: 200, is_bot: false, first_name: "Sam" } as const;

let calls: { method: string; payload: Record<string, unknown> }[];

/** A stand-in bettors flow: it owns the real join buttons and does only what a test passes in. */
function setup(overrides: Partial<BotFlows> = {}) {
    const bot = createTelegramBot({ botToken: "1:secret", logger: silentLogger, botInfo });
    bot.api.config.use((_prev, method, payload) => {
        calls.push({ method, payload });
        // grammY types each reply by the method called; one stand-in for every method can't be typed.
        return Promise.resolve({ ok: true, result: true } as never);
    });
    bot.attach({
        owns: (data) => hasAction(data, ["ap", "dn"]),
        start: () => Promise.resolve({ text: "" }),
        tips: () => Promise.resolve({ text: "" }),
        tap: () => Promise.resolve({ text: "" }),
        ...overrides,
    });
    return bot;
}

function message(extra: Record<string, unknown>, updateId = 1) {
    return { update_id: updateId, message: { message_id: 10, date: 0, chat, from, ...extra } };
}

function command(name: string, updateId = 1) {
    return message(
        { text: name, entities: [{ type: "bot_command", offset: 0, length: name.split(" ")[0]?.length }] },
        updateId,
    );
}

function tapUpdate(data: string, updateId = 1) {
    return {
        update_id: updateId,
        callback_query: {
            id: "q",
            from,
            chat_instance: "c",
            data,
            message: { message_id: 11, date: 0, chat, from: botInfo, text: "question" },
        },
    };
}

const sent = (method: string) => calls.filter((call) => call.method === method).map((call) => call.payload);

beforeEach(() => {
    calls = [];
});

describe("telegram bot", () => {
    it("answers /start and /tips, and lists them for Telegram's menu", async () => {
        const start = vi.fn().mockResolvedValue({ text: "Welcome" });
        const tips = vi.fn().mockResolvedValue({ text: "Value tips are off." });
        const bot = setup({ start, tips });
        await bot.handleUpdate(command("/start"));
        await bot.handleUpdate(command("/tips off", 2));
        expect(start).toHaveBeenCalledWith(200, "Sam");
        expect(tips).toHaveBeenCalledWith(200, "Sam", "off");
        expect(sent("sendMessage").map((payload) => payload.text)).toEqual(["Welcome", "Value tips are off."]);
        expect(COMMANDS.map((each) => each.command)).toEqual(["tips", "start"]);
    });

    it("routes join buttons and edits the message in place", async () => {
        const tap = vi.fn().mockResolvedValue({ text: "Sam now gets the tips." });
        const bot = setup({ tap });
        await bot.handleUpdate(tapUpdate("ap:300"));
        await bot.handleUpdate(tapUpdate("zz:1", 2));
        expect(tap).toHaveBeenCalledWith(200, "ap:300");
        expect(sent("editMessageText").map((payload) => payload.text)).toEqual([
            "Sam now gets the tips.",
            "Unknown button.",
        ]);
        expect(sent("answerCallbackQuery")).toHaveLength(2);
    });

    it("still answers the tap when the flow throws, so the button stops spinning", async () => {
        const tap = vi.fn().mockRejectedValue(new Error("database down"));
        const bot = setup({ tap });
        await expect(bot.handleUpdate(tapUpdate("ap:300"))).rejects.toThrow("database down");
        expect(sent("answerCallbackQuery")).toHaveLength(1);
    });

    it("answers a tap on a message without a chat and does nothing else", async () => {
        const tap = vi.fn();
        const bot = setup({ tap });
        const update = tapUpdate("ap:300");
        const { message: _message, ...inline } = update.callback_query;
        await bot.handleUpdate({ ...update, callback_query: { ...inline, inline_message_id: "i" } });
        expect(tap).not.toHaveBeenCalled();
        expect(calls.map((call) => call.method)).toEqual(["answerCallbackQuery"]);
    });

    it("sends messages with or without buttons", async () => {
        const bot = setup();
        await bot.messenger.send(100, { text: "plain" });
        await bot.messenger.send(100, { text: "ask", keyboard: [[{ text: "✅ Allow", data: "ap:200" }]] });
        expect(sent("sendMessage")).toEqual([
            { chat_id: 100, text: "plain" },
            {
                chat_id: 100,
                text: "ask",
                reply_markup: { inline_keyboard: [[{ text: "✅ Allow", callback_data: "ap:200" }]] },
            },
        ]);
    });
});
