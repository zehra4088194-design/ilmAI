-- Review and apply only after confirming no class has multiple live rows.
-- Existing sessions are never deleted or ended by this migration.
create unique index if not exists class_live_sessions_one_active_per_class
  on public.class_live_sessions(class_id) where status='live';
