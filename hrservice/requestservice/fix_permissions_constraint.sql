-- Fix: Drop the hardcoded check constraint on permissions.code.
-- The Java PayrollPermissionCode enum already guarantees only valid values
-- are ever inserted, so the DB constraint is redundant and breaks on any new enum addition.
ALTER TABLE permissions DROP CONSTRAINT IF EXISTS permissions_code_check;
