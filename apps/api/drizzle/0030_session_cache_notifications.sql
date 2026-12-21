-- NOTIFY is delivered only after commit. Payloads are private session IDs, never bearer secrets.
create function ip_notify_session() returns trigger language plpgsql as $$
begin
  perform pg_notify('ip_session_changed', old.id::text);
  return null;
end $$;
--> statement-breakpoint
create trigger session_changed after update of person_id, token_hash, revoked_at, expires_at, mfa_at, factor_pending
  or delete on sessions for each row execute function ip_notify_session();
--> statement-breakpoint
create function ip_notify_person_sessions() returns trigger language plpgsql as $$
declare subject uuid;
begin
  if tg_table_name = 'people' then subject := old.id;
  else subject := old.person_id;
  end if;
  perform pg_notify('ip_session_changed', s.id::text) from sessions s
    where s.person_id = subject and s.revoked_at is null and s.expires_at > now();
  return null;
end $$;
--> statement-breakpoint
create trigger session_actor_changed after update of role, deactivated_at on people
  for each row when (old.role is distinct from new.role or old.deactivated_at is distinct from new.deactivated_at)
  execute function ip_notify_person_sessions();
--> statement-breakpoint
create trigger session_account_changed after update of locale, restricted_until, established_at, email_verified_at
  or delete on accounts for each row execute function ip_notify_person_sessions();
