CREATE TRIGGER moderation_assessments_append_only BEFORE UPDATE OR DELETE ON moderation_assessments
  FOR EACH ROW EXECUTE FUNCTION ip_forbid_change();
--> statement-breakpoint

-- Pending jobs coalesce by subject and field in the same transaction as the write.
CREATE FUNCTION ip_enqueue_assessment() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  current_row jsonb := to_jsonb(NEW);
  previous_row jsonb := to_jsonb(OLD);
  subject text := current_row ->> TG_ARGV[1];
  column_name text;
  pending_key text;
  i integer;
BEGIN
  IF TG_ARGV[0] = 'activity_note' AND EXISTS (
    SELECT 1 FROM activities WHERE activities.id = subject::uuid AND activities.action LIKE 'moderation.%'
  ) THEN RETURN NULL; END IF;
  FOR i IN 2..TG_NARGS-1 BY 2 LOOP
    column_name := TG_ARGV[i+1];
    IF coalesce(current_row ->> column_name, '') = '' OR current_row -> column_name = '[]'::jsonb THEN CONTINUE; END IF;
    IF TG_OP = 'UPDATE' AND previous_row -> column_name IS NOT DISTINCT FROM current_row -> column_name
      AND previous_row -> 'language' IS NOT DISTINCT FROM current_row -> 'language' THEN CONTINUE; END IF;
    pending_key := TG_ARGV[0] || ':' || subject || ':' || TG_ARGV[i];
    -- Share the retry/reclaim lock in modules/jobs/queue. An attempted job may already
    -- have a screen fact when the judge fails. Give a replacement write its own job ID.
    PERFORM pg_advisory_xact_lock(hashtextextended('jobs:moderation.assess:' || pending_key, 0));
    UPDATE jobs SET state = 'done', finished_at = now()
      WHERE jobs.kind = 'moderation.assess' AND jobs.dedupe_key = pending_key
        AND jobs.state = 'pending' AND jobs.attempts > 0;
    INSERT INTO jobs (id,kind,queue,payload,dedupe_key)
    VALUES (gen_random_uuid(),'moderation.assess','moderation',
      jsonb_build_object('kind',TG_ARGV[0],'id',subject,'field',TG_ARGV[i]),
      pending_key)
    ON CONFLICT (kind,dedupe_key) WHERE state = 'pending' AND dedupe_key IS NOT NULL
      -- Lock a coalesced row until this edit commits, so a claimant cannot read the previous text.
      DO UPDATE SET run_at = jobs.run_at;
  END LOOP;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF title, summary, tags, language ON ideas
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('idea', 'id', 'title', 'title', 'summary', 'summary', 'tags', 'tags');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF content, change_note, decision_note ON idea_revisions
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('revision', 'id', 'content', 'content', 'changeNote', 'change_note', 'decisionNote', 'decision_note');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF statement, language ON claims
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('claim', 'id', 'statement', 'statement');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF summary, limitations, locator, withdrawn_reason, language ON evidence
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('evidence', 'id', 'summary', 'summary', 'limitations', 'limitations', 'locator', 'locator', 'withdrawnReason', 'withdrawn_reason');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF title, body, language ON arguments
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('argument', 'id', 'title', 'title', 'body', 'body');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF body, language ON comments
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('comment', 'id', 'body', 'body');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF title, authors, venue, doi, url ON sources
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('source', 'id', 'title', 'title', 'authors', 'authors', 'venue', 'venue', 'doi', 'doi', 'url', 'url');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF title, description, organization, url, language ON initiatives
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('initiative', 'id', 'title', 'title', 'description', 'description', 'organization', 'organization', 'url', 'url');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF summary, lessons, language ON outcomes
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('outcome', 'id', 'summary', 'summary', 'lessons', 'lessons');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF rationale ON evaluations
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('evaluation_submission', 'submission_id', 'rationale', 'rationale');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF rationale ON idea_relations
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('relation', 'id', 'rationale', 'rationale');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF note ON involvements
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('involvement', 'id', 'note', 'note');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF rationale ON stage_transitions
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('stage_transition', 'id', 'rationale', 'rationale');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF display_name, bio, affiliation ON people
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('person', 'id', 'displayName', 'display_name', 'bio', 'bio', 'affiliation', 'affiliation');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF note ON person_expertise
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('expertise', 'id', 'note', 'note');
--> statement-breakpoint
CREATE TRIGGER assessment_write AFTER INSERT OR UPDATE OF note ON activity_notes
  FOR EACH ROW WHEN (current_setting('ideaproxima.moderation_ai_mode', true) = 'shadow')
  EXECUTE FUNCTION ip_enqueue_assessment('activity_note', 'activity_id', 'note', 'note');
