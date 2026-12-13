ALTER TABLE "bets" DROP CONSTRAINT "bets_h2h_selection";--> statement-breakpoint
ALTER TABLE "odds_snapshots" ALTER COLUMN "kind" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."snapshot_kind";--> statement-breakpoint
CREATE TYPE "public"."snapshot_kind" AS ENUM('poll', 'closing');--> statement-breakpoint
ALTER TABLE "odds_snapshots" ALTER COLUMN "kind" SET DATA TYPE "public"."snapshot_kind" USING "kind"::"public"."snapshot_kind";--> statement-breakpoint
DROP INDEX "bets_one_per_selection";--> statement-breakpoint
CREATE UNIQUE INDEX "bets_one_per_selection" ON "bets" USING btree ("player_id","fixture_id","selection");--> statement-breakpoint
ALTER TABLE "bets" DROP COLUMN "market";--> statement-breakpoint
ALTER TABLE "odds_snapshots" DROP COLUMN "market";--> statement-breakpoint
ALTER TABLE "bets" ADD CONSTRAINT "bets_selection" CHECK ("bets"."selection" in ('home', 'draw', 'away'));