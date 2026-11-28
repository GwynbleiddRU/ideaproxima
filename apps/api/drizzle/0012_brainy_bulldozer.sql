CREATE TABLE "search_documents" (
	"subject_kind" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"language" text NOT NULL,
	"tsv" "tsvector" NOT NULL,
	"tsv_simple" "tsvector" NOT NULL,
	"visible" boolean DEFAULT true NOT NULL,
	"sort_at" timestamp with time zone NOT NULL,
	"analyzer" text NOT NULL,
	"indexed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "search_documents_subject_kind_subject_id_pk" PRIMARY KEY("subject_kind","subject_id"),
	CONSTRAINT "search_documents_kind_check" CHECK ("subject_kind" in ('idea', 'claim', 'argument', 'source', 'person'))
);
--> statement-breakpoint
CREATE INDEX "search_documents_tsv_idx" ON "search_documents" USING gin ("tsv");--> statement-breakpoint
CREATE INDEX "search_documents_tsv_simple_idx" ON "search_documents" USING gin ("tsv_simple");--> statement-breakpoint
CREATE INDEX "search_documents_filter_idx" ON "search_documents" USING btree ("subject_kind","language") WHERE visible;