import { createBrowserClient } from '@supabase/ssr';

export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    '';

  return { url, key };
}

export function isSupabaseConfigured() {
  const { url, key } = getSupabaseEnv();
  return (
    Boolean(url) &&
    Boolean(key) &&
    !url.includes('your-supabase-project') &&
    !key.includes('your-supabase-anon-key')
  );
}

export function createClient() {
  const { url, key } = getSupabaseEnv();
  const safeUrl = url || 'https://placeholder.supabase.co';
  const safeKey = key || 'placeholder-key';
  return createBrowserClient(safeUrl, safeKey);
}
