import { Bot, InlineKeyboard } from "grammy";
import type { Update, BotFullInfo } from "grammy/types";
import type { Bettors } from "../../app/bettors.ts";
import type { ButtonHandler, Messenger, Reply } from "../../app/chat.ts";
import type { Logger } from "../../lib/logger.ts";
import { retrySends } from "./retrySends.ts";

export const COMMANDS = [
    { command: "tips", description: "Turn value tips on or off" },
    { command: "start", description: "Join or show the help" },
];

/** Telegram's message options for a reply: its buttons, if it has any. */
function replyOptions(reply: Reply): { reply_markup?: InlineKeyboard } {
    if (!reply.keyboard) return {};
    const rows = reply.keyboard.map((row) => row.map((button) => InlineKeyboard.text(button.text, button.data)));
    return { reply_markup: InlineKeyboard.from(rows) };
}

/** The parts of the bettors flow the bot calls. */
export type BotFlows = Pick<Bettors, "start" | "tips"> & ButtonHandler;

/** The Telegram commands and the API client for every message the worker sends. */
export type TelegramBot = ReturnType<typeof createTelegramBot>;

/**
 * grammY client, long polling. The token stays inside grammY and is never logged. The client timeout sits above
 * getUpdates' 30-second long poll, and stops a hung request from holding up a job for grammY's default 500 seconds.
 */
export function createTelegramBot(options: {
    botToken: string;
    logger: Logger;
    /** Tests pass this to run updates without Telegram. */
    botInfo?: BotFullInfo;
}) {
    const bot = new Bot(options.botToken, {
        client: { timeoutSeconds: 60 },
        ...(options.botInfo ? { botInfo: options.botInfo } : {}),
    });
    bot.api.config.use(retrySends(options.logger));
    const messenger: Messenger = {
        async send(chatId: number, reply: Reply) {
            await bot.api.sendMessage(chatId, reply.text, replyOptions(reply));
        },
    };

    /** Routes commands and button taps to the bettors flow. */
    function attach(bettors: BotFlows): void {
        bot.command("start", async (ctx) => {
            await ctx.reply((await bettors.start(ctx.chat.id, ctx.from?.first_name ?? "Someone")).text);
        });

        bot.command("tips", async (ctx) => {
            await ctx.reply((await bettors.tips(ctx.chat.id, ctx.from?.first_name ?? "Someone", ctx.match)).text);
        });

        bot.on("callback_query:data", async (ctx) => {
            const chatId = ctx.chat?.id;
            if (chatId === undefined) {
                await ctx.answerCallbackQuery();
                return;
            }
            const data = ctx.callbackQuery.data;
            try {
                const reply = bettors.owns(data) ? await bettors.tap(chatId, data) : { text: "Unknown button." };
                await ctx.editMessageText(reply.text, replyOptions(reply));
            } finally {
                // Even when the flow or Telegram fails, or the button keeps spinning on the bettor's phone.
                await ctx.answerCallbackQuery();
            }
        });

        bot.catch((error) => {
            options.logger.error({ error: error.message }, "telegram update failed");
        });
    }

    return {
        messenger,
        attach,
        api: bot.api,
        handleUpdate: (update: Update) => bot.handleUpdate(update),
        start: async (onStarted: () => void) => {
            // The menu next to the message box lists these, so nobody has to remember them.
            await bot.api.setMyCommands(COMMANDS);
            await bot.start({
                drop_pending_updates: false,
                allowed_updates: ["message", "callback_query"],
                onStart: onStarted,
            });
        },
        stop: () => bot.stop(),
    };
}
