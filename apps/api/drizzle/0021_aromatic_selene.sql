CREATE TABLE "moderation_assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"subject_kind" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"field" text NOT NULL,
	"surface" text NOT NULL,
	"language" text NOT NULL,
	"classifier" text NOT NULL,
	"policy_version" text NOT NULL,
	"content_hash" text NOT NULL,
	"input_hash" text NOT NULL,
	"label" text NOT NULL,
	"categories" text[] NOT NULL,
	"scores" jsonb NOT NULL,
	"chunk" integer NOT NULL,
	"chunks" integer NOT NULL,
	"truncated" boolean NOT NULL,
	"cached" boolean NOT NULL,
	"latency_ms" integer NOT NULL,
	"input_tokens" integer,
	"mode" text DEFAULT 'shadow' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assessment_label" CHECK ("label" in ('safe', 'controversial', 'unsafe')),
	CONSTRAINT "assessment_mode" CHECK ("mode" in ('shadow'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "assessment_replay" ON "moderation_assessments" USING btree ("job_id","surface","classifier");--> statement-breakpoint
CREATE INDEX "assessment_history" ON "moderation_assessments" USING btree ("subject_kind","subject_id","created_at");--> statement-breakpoint
CREATE INDEX "assessment_inference" ON "moderation_assessments" USING btree ("input_hash","classifier","policy_version","surface","language");