DELETE FROM "bets" WHERE "player_id" IN (SELECT "id" FROM "players" WHERE "kind" = 'bettor');--> statement-breakpoint
DELETE FROM "chat_sessions" WHERE "kind" <> 'join_request';--> statement-breakpoint
ALTER TABLE "bets" DROP CONSTRAINT "bets_has_event";--> statement-breakpoint
ALTER TABLE "bets" DROP CONSTRAINT "bets_cashout_has_offer";--> statement-breakpoint
ALTER TABLE "bets" DROP CONSTRAINT "bets_settled_consistently";--> statement-breakpoint
DROP INDEX "bets_open_idx";--> statement-breakpoint
DROP INDEX "bets_one_per_selection";--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "sport";--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "event_name";--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "player_name";--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "line";--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "self_reported";--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "tag";--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "received_at";--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "cashout_offer_ore";--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "implied_current_odds";--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "held_status";--> statement-breakpoint
DROP TYPE "public"."bet_tag";--> statement-breakpoint
DROP TYPE "public"."sport";--> statement-breakpoint
ALTER TABLE "bets" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "bets" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."bet_status";--> statement-breakpoint
CREATE TYPE "public"."bet_status" AS ENUM('open', 'won', 'lost', 'void');--> statement-breakpoint
ALTER TABLE "bets" ALTER COLUMN "status" SET DATA TYPE "public"."bet_status" USING "status"::"public"."bet_status";--> statement-breakpoint
ALTER TABLE "bets" ALTER COLUMN "status" SET DEFAULT 'open';--> statement-breakpoint
ALTER TABLE "chat_sessions" ALTER COLUMN "kind" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."chat_session_kind";--> statement-breakpoint
CREATE TYPE "public"."chat_session_kind" AS ENUM('join_request');--> statement-breakpoint
ALTER TABLE "chat_sessions" ALTER COLUMN "kind" SET DATA TYPE "public"."chat_session_kind" USING "kind"::"public"."chat_session_kind";--> statement-breakpoint
ALTER TABLE "bets" ALTER COLUMN "fixture_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bets" ADD CONSTRAINT "bets_settled_consistently" CHECK (("bets"."status" = 'open') = ("bets"."settled_at" is null));--> statement-breakpoint
CREATE INDEX "bets_open_idx" ON "bets" USING btree ("fixture_id") WHERE "bets"."status" = 'open';--> statement-breakpoint
CREATE UNIQUE INDEX "bets_one_per_selection" ON "bets" USING btree ("player_id","fixture_id","market","selection");
