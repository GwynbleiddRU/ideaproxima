CREATE TABLE "moderation_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_kind" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"field" text DEFAULT '' NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"origin" text NOT NULL,
	"severity" text NOT NULL,
	"priority" double precision NOT NULL,
	"language" text DEFAULT 'und' NOT NULL,
	"author_id" uuid,
	"assigned_to" uuid,
	"assigned_until" timestamp with time zone,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	"decision_id" uuid,
	CONSTRAINT "moderation_cases_kind" CHECK ("subject_kind" in ('idea', 'claim', 'evidence', 'argument', 'comment', 'initiative', 'source', 'outcome', 'revision', 'evaluation_submission', 'relation', 'involvement', 'stage_transition', 'person', 'expertise', 'activity_note')),
	CONSTRAINT "moderation_cases_state" CHECK ("state" in ('open', 'in_review', 'decided')),
	CONSTRAINT "moderation_cases_severity" CHECK ("severity" in ('low', 'standard', 'critical')),
	CONSTRAINT "moderation_cases_origin" CHECK ("origin" in ('report', 'moderator'))
);
--> statement-breakpoint
CREATE TABLE "moderation_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"reason" text,
	"statement" text NOT NULL,
	"internal_note" text DEFAULT '' NOT NULL,
	"language" text DEFAULT 'und' NOT NULL,
	"decided_by" uuid,
	"automated" boolean DEFAULT false NOT NULL,
	"basis" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "moderation_decisions_outcome" CHECK ("outcome" in ('no_action', 'hide', 'restore', 'redact', 'unredact')),
	CONSTRAINT "moderation_decisions_reason" CHECK ("reason" in ('child_safety', 'violence_threats', 'dangerous_instructions', 'harassment_hate', 'privacy', 'sexual_content', 'self_harm', 'spam_scam', 'manipulation', 'intellectual_property', 'illegal_other', 'not_a_contribution', 'none')),
	CONSTRAINT "moderation_decisions_no_action_reason" CHECK ((outcome = 'no_action') = (reason is not distinct from 'none'))
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"reporter_id" uuid NOT NULL,
	"subject_kind" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"field" text DEFAULT '' NOT NULL,
	"reason" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"language" text DEFAULT 'und' NOT NULL,
	"weight" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_reason" CHECK ("reason" in ('child_safety', 'violence_threats', 'dangerous_instructions', 'harassment_hate', 'privacy', 'sexual_content', 'self_harm', 'spam_scam', 'manipulation', 'intellectual_property', 'illegal_other', 'not_a_contribution'))
);
--> statement-breakpoint
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_author_id_people_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_assigned_to_people_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_decision_id_moderation_decisions_id_fk" FOREIGN KEY ("decision_id") REFERENCES "public"."moderation_decisions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_decisions" ADD CONSTRAINT "moderation_decisions_case_id_moderation_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."moderation_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_decisions" ADD CONSTRAINT "moderation_decisions_decided_by_people_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_case_id_moderation_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."moderation_cases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_people_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."people"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "moderation_cases_open_key" ON "moderation_cases" USING btree ("subject_kind","subject_id","field") WHERE state <> 'decided';--> statement-breakpoint
CREATE INDEX "moderation_cases_subject_history" ON "moderation_cases" USING btree ("subject_kind","subject_id","field","opened_at");--> statement-breakpoint
CREATE INDEX "moderation_cases_author_history" ON "moderation_cases" USING btree ("author_id","state");--> statement-breakpoint
CREATE UNIQUE INDEX "moderation_decisions_case" ON "moderation_decisions" USING btree ("case_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reports_reporter_subject" ON "reports" USING btree ("reporter_id","subject_kind","subject_id","field");--> statement-breakpoint
CREATE INDEX "reports_case" ON "reports" USING btree ("case_id","created_at");--> statement-breakpoint
CREATE INDEX "reports_reporter_recent" ON "reports" USING btree ("reporter_id","created_at");--> statement-breakpoint
ALTER TABLE "content_visibility" ADD CONSTRAINT "content_visibility_decision_id_moderation_decisions_id_fk" FOREIGN KEY ("decision_id") REFERENCES "public"."moderation_decisions"("id") ON DELETE no action ON UPDATE no action;