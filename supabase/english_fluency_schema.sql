-- ==============================================================================
-- CareerPilot AI - EnglishFluency AI Module Database Schema Extension
-- Spoken English Learning, AI Teacher Conversations, and Speaking Assessments
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Table: english_speaking_sessions
-- Tracks full conversational and free-speaking sessions per student
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.english_speaking_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    session_id TEXT NOT NULL,
    topic TEXT DEFAULT 'General Conversation',
    difficulty TEXT DEFAULT 'intermediate',
    transcript TEXT NOT NULL,
    duration_seconds NUMERIC(6, 2) DEFAULT 0,
    word_count INT DEFAULT 0,
    wpm NUMERIC(6, 2) DEFAULT 0,
    vocabulary_diversity NUMERIC(4, 3) DEFAULT 0,
    filler_words JSONB DEFAULT '[]'::jsonb,
    grammar_findings JSONB DEFAULT '[]'::jsonb,
    strengths JSONB DEFAULT '[]'::jsonb,
    areas_for_improvement JSONB DEFAULT '[]'::jsonb,
    ai_response TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Index for speedy timeline lookups
CREATE INDEX IF NOT EXISTS idx_english_sessions_user_created 
ON public.english_speaking_sessions(user_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- Table: english_practice_records
-- Tracks structured daily speaking challenge submissions & completions
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.english_practice_records (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    exercise_id TEXT NOT NULL,
    exercise_title TEXT NOT NULL,
    category TEXT DEFAULT 'Daily Practice',
    transcript TEXT,
    wpm NUMERIC(6, 2) DEFAULT 0,
    filler_count INT DEFAULT 0,
    grammar_score NUMERIC(5, 2) DEFAULT 100,
    completed_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_english_practice_user_date 
ON public.english_practice_records(user_id, completed_at DESC);

-- ==============================================================================
-- Row-Level Security (RLS) Policies
-- Ensure student transcripts, metrics and conversations are strictly private
-- ==============================================================================
ALTER TABLE public.english_speaking_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.english_practice_records ENABLE ROW LEVEL SECURITY;

-- Sessions policies
CREATE POLICY "Users can view own english speaking sessions"
    ON public.english_speaking_sessions FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own english speaking sessions"
    ON public.english_speaking_sessions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own english speaking sessions"
    ON public.english_speaking_sessions FOR DELETE
    USING (auth.uid() = user_id);

-- Practice records policies
CREATE POLICY "Users can view own english practice records"
    ON public.english_practice_records FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own english practice records"
    ON public.english_practice_records FOR INSERT
    WITH CHECK (auth.uid() = user_id);
