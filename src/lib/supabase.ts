import { createClient, SupabaseClient } from '@supabase/supabase-js';

const getEnv = (key: string): string => {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
    return import.meta.env[key];
  }
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key] as string;
  }
  return '';
};

const supabaseUrl = 
  getEnv('VITE_SUPABASE_URL') || 
  getEnv('NEXT_PUBLIC_SUPABASE_URL') || 
  '';

const supabaseAnonKey = 
  getEnv('VITE_SUPABASE_PUBLISHABLE_KEY') || 
  getEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') || 
  getEnv('VITE_SUPABASE_ANON_KEY') || 
  '';

/**
 * Checks if both Supabase URL and Publishable/Anon Key are present in environment variables.
 */
export const isSupabaseConfigured = (): boolean => {
  return Boolean(
    supabaseUrl &&
    supabaseAnonKey &&
    supabaseAnonKey !== 'YOUR_ACTUAL_PUBLISHABLE_KEY' &&
    supabaseAnonKey !== 'your-supabase-publishable-or-anon-key' &&
    supabaseUrl.startsWith('http')
  );
};

if (!isSupabaseConfigured()) {
  console.warn(
    '[Supabase] Missing or placeholder environment variables.\n' +
    'Make sure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are set in your root .env file.'
  );
}

/**
 * Shared Supabase client instance.
 * Safe for client-side usage using the project's publishable / anon key.
 */
export const supabase: SupabaseClient = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);
