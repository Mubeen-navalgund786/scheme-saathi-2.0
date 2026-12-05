import { supabase, isSupabaseConfigured } from './supabase';
import { Scheme, SchemeCategory } from '../types';
import { MOCK_SCHEMES } from '../data/schemes';

/**
 * Raw row shape returned from the Supabase `public.schemes` table.
 */
export interface SchemeRow {
  id: string; // uuid
  slug: string;
  name: string;
  short_name?: string | null;
  category: string;
  level: string;
  state?: string | null;
  purpose?: string | null;
  benefits?: string | null;
  eligibility?: string | null;
  documents?: string[] | null;
  application_steps?: string | null;
  official_url?: string | null;
  source_url?: string | null;
  is_verified: boolean;
  is_published: boolean;
  last_verified_at?: string | null;
  created_at?: string | null;
}

/**
 * Maps a database row from `public.schemes` into the application's `Scheme` interface.
 * Preserves cross-lingual matching aliases and helper metadata from MOCK_SCHEMES when available.
 */
export function mapRowToScheme(row: SchemeRow): Scheme {
  // Check if we have rich client-side aliases or helper details for this slug
  const mockMatch = MOCK_SCHEMES.find(
    (m) => m.id.toLowerCase() === row.slug.toLowerCase()
  );

  // Parse application steps from text block into array if formatted as lines
  const parsedSteps = row.application_steps
    ? row.application_steps
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
    : undefined;

  // Extract source domain name cleanly
  let sourceDomain = 'gov.in';
  if (row.source_url) {
    try {
      sourceDomain = new URL(row.source_url).hostname.replace(/^www\./, '');
    } catch {
      sourceDomain = row.source_url;
    }
  } else if (row.official_url) {
    try {
      sourceDomain = new URL(row.official_url).hostname.replace(/^www\./, '');
    } catch {
      sourceDomain = row.official_url;
    }
  }

  // Format last updated date
  let formattedDate = '2026-11-05';
  if (row.last_verified_at) {
    formattedDate = row.last_verified_at.split('T')[0];
  } else if (row.created_at) {
    formattedDate = row.created_at.split('T')[0];
  }

  // Fallback aliases combining slug, short name, and full name
  const fallbackAliases = Array.from(
    new Set([
      row.slug.toLowerCase(),
      row.slug.replace(/-/g, ' ').toLowerCase(),
      row.slug.replace(/-/g, '').toLowerCase(),
      (row.short_name || '').toLowerCase(),
      row.name.toLowerCase(),
    ].filter(Boolean))
  );

  return {
    id: row.slug, // Map slug to id for 100% bookmark and URL compatibility
    name: row.name,
    shortName: row.short_name || undefined,
    category: (row.category as SchemeCategory) || 'Other',
    level: (row.level === 'state' ? 'state' : 'central'),
    benefit: row.benefits || '',
    financialDetails: row.benefits || mockMatch?.financialDetails,
    purpose: row.purpose || mockMatch?.purpose,
    summary: row.purpose || mockMatch?.summary,
    beneficiaries: mockMatch?.beneficiaries,
    howItWorks: mockMatch?.howItWorks,
    eligibility: row.eligibility || '',
    eligibilityCriteria: mockMatch?.eligibilityCriteria,
    ineligibilityReasons: mockMatch?.ineligibilityReasons,
    documents: Array.isArray(row.documents) ? row.documents : (mockMatch?.documents || []),
    applicationSteps: parsedSteps && parsedSteps.length > 0 ? parsedSteps : mockMatch?.applicationSteps,
    offlineApplication: mockMatch?.offlineApplication,
    officialUrl: row.official_url || mockMatch?.officialUrl || '',
    source: sourceDomain,
    lastUpdated: formattedDate,
    aliases: mockMatch?.aliases || fallbackAliases,
  };
}

/**
 * Retrieves verified and published schemes from the Supabase `public.schemes` table.
 * Strictly respects the RLS policy: `is_verified = true AND is_published = true`.
 * Returns an empty array if Supabase is unconfigured, offline, or returns 0 verified rows.
 */
export async function fetchPublishedSchemes(): Promise<{
  schemes: Scheme[];
  error: string | null;
  fromSupabase: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return {
      schemes: [],
      error: 'Supabase is not configured; using offline fallback.',
      fromSupabase: false,
    };
  }

  try {
    const { data, error } = await supabase
      .from('schemes')
      .select('*')
      .eq('is_verified', true)
      .eq('is_published', true)
      .order('name', { ascending: true });

    if (error) {
      console.warn('[SchemesService] Error fetching published schemes from Supabase:', error.message);
      return {
        schemes: [],
        error: error.message,
        fromSupabase: false,
      };
    }

    if (data && data.length > 0) {
      const mapped = (data as SchemeRow[]).map(mapRowToScheme);
      return {
        schemes: mapped,
        error: null,
        fromSupabase: true,
      };
    }

    // 0 verified/published records found in DB
    return {
      schemes: [],
      error: null,
      fromSupabase: false,
    };
  } catch (err: any) {
    console.warn('[SchemesService] Unexpected error connecting to Supabase schemes:', err);
    return {
      schemes: [],
      error: err?.message || 'Unexpected connection error',
      fromSupabase: false,
    };
  }
}

/**
 * Resolves the effective list of schemes for the application.
 * If Supabase returns published schemes, they are used.
 * If Supabase returns 0 published records or fails, seamlessly falls back to MOCK_SCHEMES.
 */
export function getEffectiveSchemes(dbSchemes: Scheme[]): Scheme[] {
  if (dbSchemes && dbSchemes.length > 0) {
    return dbSchemes;
  }
  return MOCK_SCHEMES;
}
