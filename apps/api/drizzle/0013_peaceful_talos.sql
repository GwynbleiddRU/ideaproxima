DROP INDEX "ideas_search_idx";--> statement-breakpoint
DROP INDEX "claims_search_idx";--> statement-breakpoint
ALTER TABLE "ideas" DROP COLUMN "search";--> statement-breakpoint
ALTER TABLE "claims" DROP COLUMN "search";