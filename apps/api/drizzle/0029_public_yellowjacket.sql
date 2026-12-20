CREATE TABLE "lens_statistics" (
	"metric" text PRIMARY KEY NOT NULL,
	"value" double precision,
	"algorithm" text NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ranking_entries" (
	"generation" uuid NOT NULL,
	"value" double precision NOT NULL,
	"idea_id" uuid NOT NULL,
	CONSTRAINT "ranking_entries_generation_value_idea_id_pk" PRIMARY KEY("generation","value","idea_id")
);
--> statement-breakpoint
CREATE TABLE "ranking_generations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lens" text NOT NULL,
	"algorithm" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "idea_metrics_metric_value_idx";--> statement-breakpoint
ALTER TABLE "ranking_entries" ADD CONSTRAINT "ranking_entries_generation_ranking_generations_id_fk" FOREIGN KEY ("generation") REFERENCES "public"."ranking_generations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ranking_latest_idx" ON "ranking_generations" USING btree ("lens","published_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idea_metrics_rank_idx" ON "idea_metrics" USING btree ("metric","value" DESC NULLS LAST,"idea_id" DESC NULLS LAST);