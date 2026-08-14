-- ============================================================
-- STUDY ORGANIZER - CUSTOM AUTHENTICATION USERS & RPC HELPERS
-- Run this script in your Supabase SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public user registration" ON public.users;
CREATE POLICY "Allow public user registration"
  ON public.users
  FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public user login query" ON public.users;
CREATE POLICY "Allow public user login query"
  ON public.users
  FOR SELECT
  USING (true);

-- RPC Helper 1: Account Creation (Bypasses schema cache)
CREATE OR REPLACE FUNCTION public.create_user_account(
  p_email TEXT,
  p_password_hash TEXT,
  p_display_name TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user RECORD;
BEGIN
  IF EXISTS (SELECT 1 FROM public.users WHERE email = p_email) THEN
    RETURN jsonb_build_object('success', false, 'error', 'An account with this email address already exists.');
  END IF;

  INSERT INTO public.users (email, password_hash, display_name)
  VALUES (p_email, p_password_hash, p_display_name)
  RETURNING id, email, display_name INTO v_user;

  RETURN jsonb_build_object(
    'success', true,
    'user', jsonb_build_object(
      'id', v_user.id,
      'email', v_user.email,
      'displayName', v_user.display_name
    )
  );
END;
$$;

-- RPC Helper 2: Account Login Retrieval (Bypasses schema cache)
CREATE OR REPLACE FUNCTION public.get_user_by_email(p_email TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user RECORD;
BEGIN
  SELECT id, email, password_hash, display_name
  INTO v_user
  FROM public.users
  WHERE email = p_email;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'user', jsonb_build_object(
      'id', v_user.id,
      'email', v_user.email,
      'password_hash', v_user.password_hash,
      'display_name', v_user.display_name
    )
  );
END;
$$;
