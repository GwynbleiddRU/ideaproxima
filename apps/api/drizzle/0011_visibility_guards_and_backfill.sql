DROP TRIGGER sources_append_only ON sources;
--> statement-breakpoint
CREATE TRIGGER sources_guard AFTER UPDATE OR DELETE ON sources
  FOR EACH ROW EXECUTE FUNCTION ip_guard_columns('hidden_at');
--> statement-breakpoint
DROP TRIGGER outcomes_append_only ON outcomes;
--> statement-breakpoint
CREATE TRIGGER outcomes_guard AFTER UPDATE OR DELETE ON outcomes
  FOR EACH ROW EXECUTE FUNCTION ip_guard_columns('hidden_at');
--> statement-breakpoint
DROP TRIGGER idea_revisions_guard ON idea_revisions;
--> statement-breakpoint
CREATE TRIGGER idea_revisions_guard AFTER UPDATE OR DELETE ON idea_revisions
  FOR EACH ROW EXECUTE FUNCTION ip_guard_columns('status', 'decided_by', 'decided_at', 'decision_note', 'hidden_at');
--> statement-breakpoint
CREATE TRIGGER activity_notes_append_only AFTER UPDATE OR DELETE ON activity_notes
  FOR EACH ROW EXECUTE FUNCTION ip_forbid_change();
--> statement-breakpoint
INSERT INTO content_visibility (subject_kind, subject_id, field, state, since)
SELECT 'idea', ideas.id, '', 'hidden', ideas.hidden_at FROM ideas WHERE ideas.hidden_at IS NOT NULL
UNION ALL
SELECT 'argument', arguments.id, '', 'hidden', arguments.hidden_at FROM arguments WHERE arguments.hidden_at IS NOT NULL
UNION ALL
SELECT 'claim', claims.id, '', 'hidden', claims.hidden_at FROM claims WHERE claims.hidden_at IS NOT NULL
UNION ALL
SELECT 'comment', comments.id, '', 'hidden', comments.hidden_at FROM comments WHERE comments.hidden_at IS NOT NULL
UNION ALL
SELECT 'evidence', evidence.id, '', 'hidden', evidence.hidden_at FROM evidence WHERE evidence.hidden_at IS NOT NULL
UNION ALL
SELECT 'initiative', initiatives.id, '', 'hidden', initiatives.hidden_at FROM initiatives WHERE initiatives.hidden_at IS NOT NULL;
