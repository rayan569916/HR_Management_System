-- ============================================================
-- Fix: duplicate key error on agreement_placeholders.name
--
-- The old constraint (ukl17lbrhv1xrbbmll637781xnc) enforced
-- name to be globally unique across ALL templates.
-- The correct constraint allows the same name per template
-- (composite unique on name + template_id).
-- ============================================================

-- Step 1: Drop the old global unique constraint on name alone
ALTER TABLE agreement_placeholders
    DROP CONSTRAINT IF EXISTS ukl17lbrhv1xrbbmll637781xnc;

-- Step 2: Also drop by the JPA-generated name in case it exists under a different alias
ALTER TABLE agreement_placeholders
    DROP CONSTRAINT IF EXISTS uq_placeholder_name_template;

-- Step 3: Re-create the correct composite constraint (name unique per template)
ALTER TABLE agreement_placeholders
    ADD CONSTRAINT uq_placeholder_name_template
        UNIQUE (name, template_id);

-- Verify: this query should return the new constraint only
SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'agreement_placeholders'::regclass
  AND contype = 'u';

