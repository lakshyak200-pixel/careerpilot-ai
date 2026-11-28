-- =============================================================================
-- CareerPilot AI - Mock Interview & MCQ Assessment Schema
-- Run this in your Supabase SQL Editor (copy and paste the SQL content below)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.mcq_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    job_role TEXT NOT NULL,
    topic TEXT,
    difficulty TEXT NOT NULL DEFAULT 'intermediate',
    mode TEXT NOT NULL DEFAULT 'exam',
    total_questions INTEGER NOT NULL DEFAULT 0,
    correct_answers INTEGER NOT NULL DEFAULT 0,
    score_percentage NUMERIC(5, 2) NOT NULL DEFAULT 0.0,
    time_spent_seconds INTEGER NOT NULL DEFAULT 0,
    submitted_answers JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
);

-- Indexes for lightning fast lookups
CREATE INDEX IF NOT EXISTS idx_mcq_attempts_user_id ON public.mcq_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_mcq_attempts_created_at ON public.mcq_attempts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mcq_attempts_job_role ON public.mcq_attempts(job_role);

-- Enable Row Level Security (RLS)
ALTER TABLE public.mcq_attempts ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if re-running
DROP POLICY IF EXISTS "Users can view their own MCQ attempts" ON public.mcq_attempts;
DROP POLICY IF EXISTS "Users can insert their own MCQ attempts" ON public.mcq_attempts;
DROP POLICY IF EXISTS "Users can update their own MCQ attempts" ON public.mcq_attempts;

-- RLS Policies
CREATE POLICY "Users can view their own MCQ attempts"
    ON public.mcq_attempts
    FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own MCQ attempts"
    ON public.mcq_attempts
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own MCQ attempts"
    ON public.mcq_attempts
    FOR UPDATE
    USING (auth.uid() = user_id);
