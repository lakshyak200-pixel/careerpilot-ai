-- Idempotent migration to ensure public.resumes has parsed_data JSONB column
ALTER TABLE public.resumes
    ADD COLUMN IF NOT EXISTS parsed_data JSONB DEFAULT '{}'::jsonb;
