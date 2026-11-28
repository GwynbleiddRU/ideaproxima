CREATE TABLE "activity_notes" (
	"activity_id" uuid PRIMARY KEY NOT NULL,
	"note" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_visibility" (
	"subject_kind" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"field" text DEFAULT '' NOT NULL,
	"state" text NOT NULL,
	"decision_id" uuid,
	"since" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_visibility_subject_kind_subject_id_field_pk" PRIMARY KEY("subject_kind","subject_id","field"),
	CONSTRAINT "content_visibility_state_check" CHECK ("state" in ('hidden', 'held', 'redacted'))
);
--> statement-breakpoint
ALTER TABLE "idea_revisions" ADD COLUMN "hidden_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sources" ADD COLUMN "hidden_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "outcomes" ADD COLUMN "hidden_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "activity_notes" ADD CONSTRAINT "activity_notes_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE no action ON UPDATE no action;