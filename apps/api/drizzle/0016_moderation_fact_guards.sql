CREATE TRIGGER reports_append_only AFTER UPDATE OR DELETE ON reports
  FOR EACH ROW EXECUTE FUNCTION ip_forbid_change();
--> statement-breakpoint
CREATE TRIGGER moderation_decisions_append_only AFTER UPDATE OR DELETE ON moderation_decisions
  FOR EACH ROW EXECUTE FUNCTION ip_forbid_change();
--> statement-breakpoint
-- Preserve phase A rows while requiring provenance on every subsequent insert or update.
ALTER TABLE content_visibility ADD CONSTRAINT content_visibility_new_decision
  CHECK (decision_id IS NOT NULL) NOT VALID;
