-- ============================================================
-- STUDY ORGANIZER - THEME SYSTEM SCHEMA MIGRATION
-- Run this script in your Supabase SQL Editor
-- ============================================================

ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS content_style TEXT DEFAULT 'glass',
  ADD COLUMN IF NOT EXISTS background_opacity NUMERIC DEFAULT 1.0;
