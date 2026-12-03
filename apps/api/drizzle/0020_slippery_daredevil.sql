ALTER TABLE "appeals" ADD COLUMN "received_by" uuid;--> statement-breakpoint
ALTER TABLE "moderation_cases" ADD COLUMN "notice_reason" text;--> statement-breakpoint
ALTER TABLE "appeals" ADD CONSTRAINT "appeals_received_by_people_id_fk" FOREIGN KEY ("received_by") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "content_visibility_decision" ON "content_visibility" USING btree ("decision_id");