-- ROLLBACK for 022: intentionally preserves settings, modes, and feature flags.
-- Seeded rows may have been edited in the admin panel; deleting entire tables here
-- also destroyed custom rows. A code rollback does not require deleting them.
-- If a complete removal is required, guarded rollback 018 removes the online schema
-- after the operator explicitly confirms the backup and data loss.
begin;
select 'Online configuration preserved; complete schema removal is guarded by rollback 018.' as rollback_note;
commit;
