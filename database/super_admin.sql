-- Super admin: only one account may add or remove admins.
-- The role is bound to the auth user id (not just the email) so re-registering
-- the same address can never take it over. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.app_super_admin (
    auth_user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.app_super_admin ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_super_admin FROM anon, authenticated;

-- Seed the super admin from the existing confirmed account.
INSERT INTO public.app_super_admin (auth_user_id, email)
SELECT u.id, u.email
FROM auth.users u
WHERE lower(u.email) = 'arithut.ddow@bumail.net'
  AND u.email_confirmed_at IS NOT NULL
ON CONFLICT (auth_user_id) DO NOTHING;

-- The super admin is always an admin too.
INSERT INTO public.admin (auth_user_id, admin_name, email)
SELECT s.auth_user_id, COALESCE(u.raw_user_meta_data ->> 'name', split_part(s.email, '@', 1)), s.email
FROM public.app_super_admin s
JOIN auth.users u ON u.id = s.auth_user_id
WHERE NOT EXISTS (SELECT 1 FROM public.admin a WHERE a.auth_user_id = s.auth_user_id)
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.app_super_admin s
        WHERE s.auth_user_id = (SELECT auth.uid())
    );
$$;
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;

-- Admins can still read the admin list; only the super admin can change it.
DROP POLICY IF EXISTS admin_admin_all ON public.admin;
DROP POLICY IF EXISTS admin_super_manage ON public.admin;
CREATE POLICY admin_super_manage ON public.admin
    FOR ALL TO authenticated
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- Users who have signed in at least once, for the "add admin" picker.
CREATE OR REPLACE FUNCTION public.admin_list_users(p_search TEXT DEFAULT NULL)
RETURNS TABLE (
    auth_user_id UUID,
    email TEXT,
    display_name TEXT,
    last_sign_in_at TIMESTAMPTZ,
    is_admin BOOLEAN,
    is_super_admin BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION 'เฉพาะ Super Admin เท่านั้นที่จัดการผู้ดูแลระบบได้' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY
    SELECT
        u.id,
        u.email::TEXT,
        COALESCE(u.raw_user_meta_data ->> 'name', split_part(u.email, '@', 1))::TEXT,
        u.last_sign_in_at,
        EXISTS (SELECT 1 FROM public.admin a WHERE a.auth_user_id = u.id),
        EXISTS (SELECT 1 FROM public.app_super_admin s WHERE s.auth_user_id = u.id)
    FROM auth.users u
    WHERE u.last_sign_in_at IS NOT NULL
      AND u.email IS NOT NULL
      AND (p_search IS NULL OR p_search = '' OR u.email ILIKE '%' || p_search || '%')
    ORDER BY u.last_sign_in_at DESC
    LIMIT 200;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_grant(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_email TEXT;
    v_name TEXT;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION 'เฉพาะ Super Admin เท่านั้นที่เพิ่มผู้ดูแลระบบได้' USING ERRCODE = '42501';
    END IF;
    SELECT u.email, COALESCE(u.raw_user_meta_data ->> 'name', split_part(u.email, '@', 1))
    INTO v_email, v_name
    FROM auth.users u
    WHERE u.id = p_user_id AND u.last_sign_in_at IS NOT NULL;
    IF v_email IS NULL THEN
        RAISE EXCEPTION 'ไม่พบผู้ใช้นี้ หรือผู้ใช้ยังไม่เคยเข้าสู่ระบบ';
    END IF;
    IF EXISTS (SELECT 1 FROM public.admin a WHERE a.auth_user_id = p_user_id) THEN
        RETURN;
    END IF;
    -- Re-link an old admin row with the same email instead of colliding on the unique email.
    UPDATE public.admin SET auth_user_id = p_user_id
    WHERE lower(email) = lower(v_email) AND auth_user_id IS NULL;
    IF NOT FOUND THEN
        INSERT INTO public.admin (auth_user_id, admin_name, email)
        VALUES (p_user_id, LEFT(v_name, 100), CASE
            WHEN EXISTS (SELECT 1 FROM public.admin a WHERE lower(a.email) = lower(v_email)) THEN NULL
            ELSE v_email END);
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_revoke(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION 'เฉพาะ Super Admin เท่านั้นที่ถอดสิทธิ์ผู้ดูแลระบบได้' USING ERRCODE = '42501';
    END IF;
    IF EXISTS (SELECT 1 FROM public.app_super_admin s WHERE s.auth_user_id = p_user_id) THEN
        RAISE EXCEPTION 'ไม่สามารถถอดสิทธิ์ Super Admin ได้';
    END IF;
    -- Unlink rather than delete so meals/suppliers created by this admin keep their history.
    UPDATE public.admin SET auth_user_id = NULL WHERE auth_user_id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_users(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_grant(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_revoke(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_grant(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_revoke(UUID) TO authenticated;
