CREATE TABLE "moderation_control" (
	"name" text PRIMARY KEY NOT NULL,
	"healthy_since" timestamp with time zone,
	"healthy_until" timestamp with time zone,
	"tripped_at" timestamp with time zone,
	"cause" text,
	"reset_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "moderation_holds" (
	"job_id" uuid PRIMARY KEY NOT NULL,
	"subject_kind" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"field" text NOT NULL,
	"author_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"released_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "moderation_assessments" DROP CONSTRAINT "assessment_mode";--> statement-breakpoint
ALTER TABLE "moderation_cases" ADD COLUMN "confirmation_of" uuid;--> statement-breakpoint
ALTER TABLE "moderation_holds" ADD CONSTRAINT "moderation_holds_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "moderation_hold_subject" ON "moderation_holds" USING btree ("subject_kind","subject_id");--> statement-breakpoint
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_confirmation_of_moderation_decisions_id_fk" FOREIGN KEY ("confirmation_of") REFERENCES "public"."moderation_decisions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_confirmation_of_unique" UNIQUE("confirmation_of");--> statement-breakpoint
ALTER TABLE "moderation_assessments" ADD CONSTRAINT "assessment_mode" CHECK ("mode" in ('shadow', 'flag', 'enforce'));