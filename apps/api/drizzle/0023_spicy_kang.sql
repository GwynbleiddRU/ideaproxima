ALTER TABLE "moderation_cases" DROP CONSTRAINT "moderation_cases_origin";--> statement-breakpoint
ALTER TABLE "moderation_assessments" DROP CONSTRAINT "assessment_mode";--> statement-breakpoint
DROP INDEX "moderation_cases_open_key";--> statement-breakpoint
ALTER TABLE "moderation_assessments" ADD COLUMN "case_id" uuid;--> statement-breakpoint
ALTER TABLE "moderation_assessments" ADD COLUMN "reason" text;--> statement-breakpoint
ALTER TABLE "moderation_assessments" ADD CONSTRAINT "moderation_assessments_case_id_moderation_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."moderation_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assessment_case" ON "moderation_assessments" USING btree ("case_id");--> statement-breakpoint
CREATE UNIQUE INDEX "moderation_cases_open_key" ON "moderation_cases" USING btree ("subject_kind","subject_id","field") WHERE state <> 'decided' and origin in ('report', 'moderator', 'automated');--> statement-breakpoint
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_origin" CHECK ("origin" in ('report', 'moderator', 'appeal', 'notice', 'automated'));--> statement-breakpoint
ALTER TABLE "moderation_assessments" ADD CONSTRAINT "assessment_mode" CHECK ("mode" in ('shadow', 'flag'));