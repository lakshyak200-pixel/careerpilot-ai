-- ==============================================================================
-- CareerPilot AI - Secure Administrator Roles & Audit Logging Schema
-- Run in Supabase SQL Editor (additive only; preserves all existing tables & data)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Administrator Role Table (Server-controlled, non-editable by students)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
    granted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_users_active ON public.admin_users(user_id, is_active);

DROP TRIGGER IF EXISTS trg_admin_users_updated ON public.admin_users;
CREATE TRIGGER trg_admin_users_updated
    BEFORE UPDATE ON public.admin_users
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Narrowly scoped read policy: an authenticated user can ONLY check their own admin row.
-- No INSERT / UPDATE / DELETE policies exist for authenticated or anon roles,
-- so only service_role or Supabase SQL Editor (postgres) can grant or revoke admin access.
DROP POLICY IF EXISTS "Users can view own admin status" ON public.admin_users;
CREATE POLICY "Users can view own admin status"
    ON public.admin_users FOR SELECT
    USING (auth.uid() = user_id);

-- Helper function for RLS / SQL checks
CREATE OR REPLACE FUNCTION public.is_active_admin(uid UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.admin_users
        WHERE user_id = uid AND is_active = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ------------------------------------------------------------------------------
-- 2. Admin Audit Logs Table
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    admin_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    target_student_id UUID,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Ensure admin_user_id remains nullable so audit logs are retained if an admin account is deleted
ALTER TABLE public.admin_audit_logs
    ALTER COLUMN admin_user_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON public.admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_admin ON public.admin_audit_logs(admin_user_id, created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active admins can view audit logs" ON public.admin_audit_logs;
CREATE POLICY "Active admins can view audit logs"
    ON public.admin_audit_logs FOR SELECT
    USING (public.is_active_admin(auth.uid()));

-- ==============================================================================
-- 3. Trusted Admin Promotion Procedure (Run ONLY in Supabase SQL Editor)
-- Replace 'your-admin-email@example.com' with your registered Supabase account email.
-- Ordinary users cannot execute this because admin_users has no client INSERT/UPDATE policy.
-- ==============================================================================
-- INSERT INTO public.admin_users (user_id, role, notes, is_active)
-- SELECT id, 'super_admin', 'Initial CareerPilot AI administrator', true
-- FROM auth.users
-- WHERE lower(email) = lower('your-admin-email@example.com')
-- ON CONFLICT (user_id) DO UPDATE
-- SET role = EXCLUDED.role, is_active = true, updated_at = TIMEZONE('utc'::text, NOW());
