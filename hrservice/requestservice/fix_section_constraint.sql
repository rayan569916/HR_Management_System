-- ============================================================
-- Fix: section name uniqueness is per template, not global
-- ============================================================

-- Step 1: Add the template_id column in case Hibernate hasn't done it yet
ALTER TABLE agreement_sections
    ADD COLUMN IF NOT EXISTS template_id BIGINT;

-- Step 2: Drop the old global constraints
ALTER TABLE agreement_sections
    DROP CONSTRAINT IF EXISTS agreement_sections_name_key;

ALTER TABLE agreement_sections
    DROP CONSTRAINT IF EXISTS uk_agreement_sections_name;

ALTER TABLE agreement_sections
    DROP CONSTRAINT IF EXISTS uk7w77vkyhkf3a7fjr49c30x9fu;

ALTER TABLE agreement_sections
    DROP CONSTRAINT IF EXISTS uq_section_name_template;

-- Step 3: Add the correct composite constraint
ALTER TABLE agreement_sections
    ADD CONSTRAINT uq_section_name_template
        UNIQUE (name, template_id);
