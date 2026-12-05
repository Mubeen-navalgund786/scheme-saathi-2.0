import { supabase, isSupabaseConfigured } from './supabase';
import { CitizenService } from '../types';

/**
 * Raw row shape returned from the Supabase `public.citizen_services` table.
 */
export interface CitizenServiceRow {
  id: string; // uuid
  slug: string;
  title: string;
  short_name?: string | null;
  department: string;
  service_category: string;
  level: string; // 'central' | 'state'
  state?: string | null;
  description: string;
  eligibility?: string | null;
  required_documents?: string[] | null;
  application_steps?: string | null;
  turnaround_days?: number | null;
  service_fee?: string | null;
  official_url: string;
  tracking_url?: string | null;
  offline_centers?: string | null;
  aliases?: string[] | null;
  is_verified: boolean;
  is_published: boolean;
  last_verified_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

/**
 * Verified static fallback citizen services dataset.
 * Covers primary citizen services including central identity, tax, passport,
 * as well as state-specific Karnataka certificates and civil supplies.
 * Used when Supabase returns 0 published rows (e.g. unverified drafts) or when offline.
 */
export const FALLBACK_CITIZEN_SERVICES: CitizenService[] = [
  {
    id: 'aadhaar-update',
    slug: 'aadhaar-update',
    title: 'Aadhaar Card Address & Biometric Update',
    shortName: 'Aadhaar Update',
    department: 'Unique Identification Authority of India (UIDAI)',
    serviceCategory: 'Identity',
    level: 'central',
    state: null,
    description: 'Official UIDAI citizen service to update demographic details (address, mobile, email) online or biometric details (photo, fingerprint, iris) at Aadhaar Seva Kendras.',
    eligibility: 'All resident Indian citizens possessing an existing 12-digit Aadhaar number.',
    requiredDocuments: [
      'Proof of Identity (POI) (Passport, PAN Card, Voter ID, Driving License)',
      'Proof of Address (POA) (Electricity bill, Bank passbook, Rent agreement, Water bill)',
      'Active mobile number linked to Aadhaar for OTP verification'
    ],
    applicationSteps: [
      '1. Visit the official MyAadhaar portal at https://myaadhaar.uidai.gov.in',
      '2. Click "Login" with your 12-digit Aadhaar number and captcha, authenticate with OTP.',
      '3. Select "Address Update" and choose "Update Aadhaar Online".',
      '4. Enter the new residential address and upload self-attested valid proof document.',
      '5. Pay the online fee of ₹50 via UPI, net banking, or debit/credit card.',
      '6. Download the acknowledgment slip containing the 14-digit Service Request Number (SRN) to track status.'
    ],
    turnaroundDays: 15,
    serviceFee: '₹50 for online address update; ₹100 for biometric updates at Seva Kendras; Free for mandatory child biometric updates (ages 5 & 15).',
    officialUrl: 'https://myaadhaar.uidai.gov.in',
    trackingUrl: 'https://myaadhaar.uidai.gov.in/check-aadhaar-status',
    offlineCenters: 'Aadhaar Seva Kendra, designated Post Offices, public sector banks, and Bangalore One / Karnataka One centers.',
    aliases: [
      'aadhaar',
      'aadhar',
      'aadhaar card',
      'aadhar card',
      'update aadhaar',
      'aadhaar address',
      'uidai',
      'myaadhaar',
      'ಆಧಾರ್',
      'ಆಧಾರ್ ಕಾರ್ಡ್',
      'आधार',
      'आधार कार्ड',
      'ஆதார்',
      'ఆధార్',
      'آدھار'
    ],
    isVerified: true,
    isPublished: true,
  },
  {
    id: 'pan-card',
    slug: 'pan-card',
    title: 'Permanent Account Number (PAN Card Application & Correction)',
    shortName: 'PAN Card',
    department: 'Income Tax Department, Ministry of Finance',
    serviceCategory: 'Taxation',
    level: 'central',
    state: null,
    description: 'Statutory 10-digit alphanumeric tax identifier required for tax filing, opening bank accounts, investments, and high-value financial transactions in India.',
    eligibility: 'All Indian citizens, non-residents (NRIs), minors (through parents/guardians), and corporate/business entities.',
    requiredDocuments: [
      'Proof of Identity (Aadhaar, Passport, Voter ID, Driving License)',
      'Proof of Address (Aadhaar, Electricity bill, Bank passbook, Passport)',
      'Proof of Date of Birth (Aadhaar, Birth Certificate, Matriculation marksheet)',
      'Passport-sized photographs (not needed if applying via paperless Aadhaar e-KYC)'
    ],
    applicationSteps: [
      '1. Visit the official Protean NSDL e-Gov portal (https://www.onlineservices.nsdl.com) or UTIITSL portal (https://www.pan.utiitsl.com).',
      '2. Select Application Type: "New PAN - Indian Citizen (Form 49A)" or "Changes/Correction in PAN Data".',
      '3. Enter applicant category (Individual), personal details, date of birth, email, and mobile number.',
      '4. Submit token number and choose submission mode: "Submit digitally through e-KYC & e-Sign (Paperless)".',
      '5. Enter father name, address, and source of income.',
      '6. Pay statutory fee (₹107 for physical delivery in India or ₹72 for e-PAN only) via UPI/net banking.',
      '7. Download acknowledgment receipt containing the 15-digit Acknowledgment Number.'
    ],
    turnaroundDays: 15,
    serviceFee: '₹107 (including taxes) for physical card delivery within India; ₹72 for e-PAN only; ₹1,017 for dispatch outside India.',
    officialUrl: 'https://www.onlineservices.nsdl.com/paam/endUserRegisterContact.html',
    trackingUrl: 'https://tin.tin.nsdl.com/pantan/StatusTrack.html',
    offlineCenters: 'TIN-Facilitation Centers (TIN-FC), PAN centers managed by Protean NSDL and UTIITSL across India.',
    aliases: [
      'pan',
      'pan card',
      'apply pan',
      'pan correction',
      'new pan card',
      'pan card documents',
      'utiitsl',
      'nsdl pan',
      'ಪ್ಯಾನ್ ಕಾರ್ಡ್',
      'ಪ್ಯಾನ್',
      'पैन कार्ड',
      'पैन',
      'பான் கார்டு',
      'پین کارڈ'
    ],
    isVerified: true,
    isPublished: true,
  },
  {
    id: 'karnataka-income-caste-certificate',
    slug: 'karnataka-income-caste-certificate',
    title: 'Income and Caste Certificate (Karnataka Nadakacheri)',
    shortName: 'Income & Caste Certificate',
    department: 'Revenue Department, Government of Karnataka',
    serviceCategory: 'Revenue & Certificates',
    level: 'state',
    state: 'Karnataka',
    description: 'State revenue service for Karnataka residents to obtain official Income, Caste, and Domicile/Residence certificates via Nadakacheri (Atalji Janasnehi Kendra).',
    eligibility: 'Permanent residents of Karnataka seeking proof of family annual income or caste category (SC/ST/OBC/Cat-1/2A/2B/3A/3B) for academic admissions, government jobs, or welfare subsidies.',
    requiredDocuments: [
      'Aadhaar Card of applicant and parent/guardian',
      'Ration Card / BPL Card',
      'Salary Slip / Form 16 / Agricultural land revenue receipt (RTC)',
      'Self-declaration affidavit confirming family income and caste'
    ],
    applicationSteps: [
      '1. Visit the official Karnataka Nadakacheri portal at https://nadakacheri.karnataka.gov.in',
      '2. Click on "Online Application" and select "Apply Online".',
      '3. Enter your active 10-digit mobile number and click "Proceed".',
      '4. Click "New Request" and choose "Caste Certificate" or "Income Certificate".',
      '5. Select user type, district, taluk, hobli, and village, then fill applicant details and Aadhaar number.',
      '6. Upload required identity and income proofs.',
      '7. Pay the statutory service fee of ₹40 online and save the GSC acknowledgment number.'
    ],
    turnaroundDays: 21,
    serviceFee: '₹40 per certificate online or at Nadakacheri / Bangalore One counters.',
    officialUrl: 'https://nadakacheri.karnataka.gov.in',
    trackingUrl: 'https://nadakacheri.karnataka.gov.in/ajsk/ApplicationStatus.aspx',
    offlineCenters: 'Nadakacheri / Atalji Janasnehi Kendra, Bangalore One, Karnataka One, and Grama One counters.',
    aliases: [
      'income certificate',
      'caste certificate',
      'nadakacheri',
      'karnataka income certificate',
      'karnataka caste certificate',
      'ajsk',
      'income proof',
      'caste proof',
      'ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ',
      'ಜಾತಿ ಪ್ರಮಾಣಪತ್ರ',
      'ನಾಡಕಚೇರಿ',
      'ನಾಡ ಕಚೇರಿ',
      'आय प्रमाण पत्र',
      'जाति प्रमाण पत्र'
    ],
    isVerified: true,
    isPublished: true,
  },
  {
    id: 'karnataka-ration-card',
    slug: 'karnataka-ration-card',
    title: 'Ration Card Services (Karnataka Ahara)',
    shortName: 'Ration Card',
    department: 'Food, Civil Supplies & Consumer Affairs Department, Govt of Karnataka',
    serviceCategory: 'Civil Supplies & Ration',
    level: 'state',
    state: 'Karnataka',
    description: 'Public distribution system service for Karnataka families to apply for new BPL/AAY/APL ration cards, add family members, or update card details via Ahara portal.',
    eligibility: 'Permanent resident families of Karnataka with valid Aadhaar numbers for all family members.',
    requiredDocuments: [
      'Aadhaar Card for all family members',
      'Electricity bill / Water bill / House property tax receipt',
      'Income Certificate issued by Tehsildar/Nadakacheri (for BPL applicants)',
      'Mobile number linked to Aadhaar for OTP verification'
    ],
    applicationSteps: [
      '1. Visit the official Karnataka Food & Civil Supplies portal at https://ahara.kar.nic.in',
      '2. Navigate to "E-Services" > "e-Ration Card" > "New Ration Card".',
      '3. Select language and choose card type (Priority Household / BPL or Non-Priority / APL).',
      '4. Enter Aadhaar number of applicant and authenticate with OTP.',
      '5. Enter residential address, district, taluk, and select fair price shop (FPS).',
      '6. Add family members with respective Aadhaar numbers and biometric/OTP authentication.',
      '7. Submit application and note the Acknowledgement Number for status tracking.'
    ],
    turnaroundDays: 30,
    serviceFee: 'Free for online application; nominal printing and service charge of ₹50 at Bangalore One / Grama One for card distribution.',
    officialUrl: 'https://ahara.kar.nic.in',
    trackingUrl: 'https://ahara.kar.nic.in/status',
    offlineCenters: 'Bangalore One, Karnataka One, Grama One, and Taluk Food Sheristedar offices.',
    aliases: [
      'ration card',
      'bpl card',
      'apl card',
      'ahara',
      'karnataka ration card',
      'ration card apply',
      'add name to ration card',
      'ಪಡಿತರ ಚೀಟಿ',
      'ರೇಷನ್ ಕಾರ್ಡ್',
      'ಆಹಾರ',
      'राशन कार्ड',
      'بی پی ایل راشن کارڈ'
    ],
    isVerified: true,
    isPublished: true,
  },
  {
    id: 'passport-seva',
    slug: 'passport-seva',
    title: 'Passport Application and Renewal (Passport Seva)',
    shortName: 'Passport Seva',
    department: 'Consular, Passport & Visa (CPV) Division, Ministry of External Affairs',
    serviceCategory: 'Passport & Travel',
    level: 'central',
    state: null,
    description: 'Official digital platform by the Ministry of External Affairs for issuance of fresh Indian passports, re-issue/renewal, police clearance certificates (PCC), and tatkaal passports.',
    eligibility: 'All Indian citizens by birth or naturalization.',
    requiredDocuments: [
      'Proof of Date of Birth (Birth Certificate, Aadhaar Card, School Leaving Certificate)',
      'Proof of Present Address (Aadhaar Card, Water bill, Electricity bill, Bank passbook, Rent agreement)',
      'Previous expired/expiring passport booklet (for re-issue/renewal)',
      'Non-ECR proof (Matriculation/10th passing certificate or higher degree)'
    ],
    applicationSteps: [
      '1. Register on the official Passport Seva portal at https://www.passportindia.gov.in',
      '2. Log in with user ID and password.',
      '3. Click on "Apply for Fresh Passport / Re-issue of Passport".',
      '4. Fill in applicant personal details, family details, present and permanent addresses, and emergency contacts.',
      '5. Submit the application form online.',
      '6. Click "Pay and Schedule Appointment" to book a biometric verification slot at your nearest Passport Seva Kendra (PSK) or Post Office PSK (POPSK).',
      '7. Pay the fee online via SBI net banking, credit/debit card, or UPI.',
      '8. Print the application receipt containing the Application Reference Number (ARN) and visit the PSK on the scheduled appointment date with original documents.'
    ],
    turnaroundDays: 30,
    serviceFee: '₹1,500 for normal fresh/re-issue passport (36 pages, 10-year validity); ₹2,000 for 60-page booklet; Additional ₹2,000 for Tatkaal service.',
    officialUrl: 'https://www.passportindia.gov.in',
    trackingUrl: 'https://www.passportindia.gov.in/AppOnlineProject/statusTracker/trackStatusInpNew',
    offlineCenters: 'Passport Seva Kendra (PSK), Post Office Passport Seva Kendra (POPSK), Regional Passport Offices (RPO).',
    aliases: [
      'passport',
      'passport seva',
      'apply passport',
      'passport renewal',
      'indian passport',
      'tatkaal passport',
      'ಪಾಸ್‌ಪೋರ್ಟ್',
      'ಪಾಸ್ಪೋರ್ಟ್',
      'पासपोर्ट',
      'पासपोर्ट सेवा',
      'பாஸ்போர்ட்',
      'پاسپورٹ'
    ],
    isVerified: true,
    isPublished: true,
  },
  {
    id: 'voter-id-epic',
    slug: 'voter-id-epic',
    title: 'Voter ID Registration and Correction (ECI Voters Service Portal)',
    shortName: 'Voter ID',
    department: 'Election Commission of India (ECI)',
    serviceCategory: 'Electoral',
    level: 'central',
    state: null,
    description: 'Constitutional electoral service by the Election Commission of India for new voter registration (Form 6), shifting of residence/correction of entries (Form 8), and digital EPIC card download.',
    eligibility: 'Indian citizens who have attained or will attain 18 years of age on the qualifying dates (1st Jan, 1st April, 1st July, 1st Oct).',
    requiredDocuments: [
      'Proof of Age/DOB (Birth certificate, Aadhaar card, PAN card, Driving license, 10th marksheet)',
      'Proof of Ordinary Residence (Water/Electricity/Gas bill, Aadhaar, Bank passbook, Passport)',
      'Recent passport-sized color photograph (4.5cm x 3.5cm)'
    ],
    applicationSteps: [
      '1. Visit the official Voters Service Portal at https://voters.eci.gov.in',
      '2. Sign up with mobile number and email, then log in.',
      '3. Click on "Fill Form 6" for New Voter Registration (or Form 8 for shifting/correction).',
      '4. Select your State, District, and Assembly Constituency.',
      '5. Fill in personal details, relative details, contact info, and upload photograph and proof documents.',
      '6. Submit the declaration.',
      '7. Note the generated Reference Number to track application status under "Track Application Status".'
    ],
    turnaroundDays: 30,
    serviceFee: 'Free of cost for online voter registration and digital e-EPIC download.',
    officialUrl: 'https://voters.eci.gov.in',
    trackingUrl: 'https://voters.eci.gov.in/track-application-status',
    offlineCenters: 'Booth Level Officer (BLO), Electoral Registration Officer (ERO) / Tehsildar office, Voter Facilitation Centers.',
    aliases: [
      'voter id',
      'voter card',
      'epic',
      'voters portal',
      'apply voter id',
      'election card',
      'nvsp',
      'ವೋಟರ್ ಐಡಿ',
      'ಮತದಾರರ ಗುರುತಿನ ಚೀಟಿ',
      'ಮತದಾನ',
      'वोटर कार्ड',
      'मतदाता पहचान पत्र',
      'வாக்காளர் அட்டை',
      'ووٹر کارڈ'
    ],
    isVerified: true,
    isPublished: true,
  }
];

/**
 * Maps a database row from `public.citizen_services` into the application's `CitizenService` interface.
 */
export function mapRowToCitizenService(row: CitizenServiceRow): CitizenService {
  const fallback = FALLBACK_CITIZEN_SERVICES.find(
    (f) => f.slug.toLowerCase() === row.slug.toLowerCase()
  );

  const parsedSteps = row.application_steps
    ? row.application_steps
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
    : fallback?.applicationSteps;

  const aliases = Array.isArray(row.aliases) && row.aliases.length > 0
    ? row.aliases
    : (fallback?.aliases || [row.slug, row.short_name || '', row.title].filter(Boolean));

  return {
    id: row.slug,
    dbId: row.id,
    slug: row.slug,
    title: row.title,
    shortName: row.short_name || fallback?.shortName || undefined,
    department: row.department,
    serviceCategory: row.service_category || fallback?.serviceCategory || 'Other',
    level: row.level === 'state' ? 'state' : 'central',
    state: row.state || fallback?.state || null,
    description: row.description,
    eligibility: row.eligibility || fallback?.eligibility || null,
    requiredDocuments: Array.isArray(row.required_documents) && row.required_documents.length > 0
      ? row.required_documents
      : (fallback?.requiredDocuments || []),
    applicationSteps: parsedSteps,
    turnaroundDays: row.turnaround_days ?? fallback?.turnaroundDays ?? null,
    serviceFee: row.service_fee || fallback?.serviceFee || null,
    officialUrl: row.official_url,
    trackingUrl: row.tracking_url || fallback?.trackingUrl || null,
    offlineCenters: row.offline_centers || fallback?.offlineCenters || null,
    aliases,
    isVerified: row.is_verified,
    isPublished: row.is_published,
    lastVerifiedAt: row.last_verified_at || null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

/**
 * Retrieves verified and published citizen services from the Supabase `public.citizen_services` table.
 * Strictly respects the RLS policy: `is_verified = true AND is_published = true`.
 * Orders records alphabetically by title.
 */
export async function fetchPublishedCitizenServices(): Promise<{
  services: CitizenService[];
  error: string | null;
  fromSupabase: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return {
      services: [],
      error: 'Supabase is not configured; using offline fallback.',
      fromSupabase: false,
    };
  }

  try {
    const { data, error } = await supabase
      .from('citizen_services')
      .select('*')
      .eq('is_verified', true)
      .eq('is_published', true)
      .order('title', { ascending: true });

    if (error) {
      console.warn('[CitizenServicesService] Error fetching published citizen services from Supabase:', error.message);
      return {
        services: [],
        error: error.message,
        fromSupabase: false,
      };
    }

    if (data && data.length > 0) {
      const mapped = (data as CitizenServiceRow[]).map(mapRowToCitizenService);
      return {
        services: mapped,
        error: null,
        fromSupabase: true,
      };
    }

    // 0 verified/published records found in DB
    return {
      services: [],
      error: null,
      fromSupabase: false,
    };
  } catch (err: any) {
    console.warn('[CitizenServicesService] Unexpected error connecting to Supabase citizen_services:', err);
    return {
      services: [],
      error: err?.message || 'Unexpected connection error',
      fromSupabase: false,
    };
  }
}

/**
 * Resolves the effective list of citizen services for the application.
 * If Supabase returns published services, they are used.
 * If Supabase returns 0 published records or is unreachable, uses FALLBACK_CITIZEN_SERVICES.
 */
export function getEffectiveCitizenServices(dbServices: CitizenService[]): CitizenService[] {
  if (dbServices && dbServices.length > 0) {
    return dbServices;
  }
  return FALLBACK_CITIZEN_SERVICES;
}

/**
 * Normalizes text for keyword matching.
 */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Searches for a matching citizen service given a user query, optional user state preference,
 * and available citizen services.
 */
export function findCitizenServiceInText(
  query: string,
  services: CitizenService[] = FALLBACK_CITIZEN_SERVICES,
  userState?: string
): CitizenService | null {
  const norm = normalize(query);
  if (!norm) return null;

  // 1. Direct match on slug
  for (const s of services) {
    if (norm === s.slug || norm.includes(s.slug)) {
      return s;
    }
  }

  // 2. Score services based on aliases, title, shortName, department
  const scoredServices: Array<{ service: CitizenService; score: number }> = [];

  for (const s of services) {
    let bestScore = 0;

    // Title match
    const normTitle = normalize(s.title);
    if (norm.includes(normTitle)) {
      bestScore = Math.max(bestScore, normTitle.length + 30);
    }

    // Short name match
    if (s.shortName) {
      const normShort = normalize(s.shortName);
      if (norm.includes(normShort)) {
        bestScore = Math.max(bestScore, normShort.length + 25);
      }
    }

    // Aliases match (using whole-word boundary matching on normalized query)
    if (s.aliases) {
      for (const alias of s.aliases) {
        const normAlias = normalize(alias);
        if (!normAlias) continue;
        const aliasWords = normAlias.split(' ');
        const matchesWholeWord =
          norm === normAlias ||
          norm.startsWith(normAlias + ' ') ||
          norm.endsWith(' ' + normAlias) ||
          norm.includes(' ' + normAlias + ' ');

        if (matchesWholeWord) {
          bestScore = Math.max(bestScore, normAlias.length + 20);
        }
      }
    }

    // Department match
    const normDept = normalize(s.department);
    if (norm.includes(normDept)) {
      bestScore = Math.max(bestScore, normDept.length + 10);
    }

    // State preference bonus: if query matches service and service matches user state
    if (bestScore > 0 && s.level === 'state' && userState) {
      if (s.state && normalize(s.state) === normalize(userState)) {
        bestScore += 15;
      }
    }

    if (bestScore > 0) {
      scoredServices.push({ service: s, score: bestScore });
    }
  }

  if (scoredServices.length > 0) {
    scoredServices.sort((a, b) => b.score - a.score);
    return scoredServices[0].service;
  }

  return null;
}

/**
 * Resolves the currently active citizen service from recent conversation history.
 */
export function resolveActiveServiceFromHistory(
  history?: any[],
  services: CitizenService[] = FALLBACK_CITIZEN_SERVICES
): CitizenService | null {
  if (!history || history.length === 0) return null;

  for (let i = history.length - 1; i >= 0; i--) {
    const msg = history[i];

    if (msg.targetServiceId) {
      const found = services.find((s) => s.id === msg.targetServiceId || s.slug === msg.targetServiceId);
      if (found) return found;
    }

    if (msg.services && msg.services.length > 0) {
      const found = services.find((s) => s.id === msg.services[0].id || s.slug === msg.services[0].slug);
      if (found) return found;
    }

    if (msg.serviceIds && msg.serviceIds.length > 0) {
      const found = services.find((s) => s.id === msg.serviceIds[0] || s.slug === msg.serviceIds[0]);
      if (found) return found;
    }

    // Only check raw message text for user turns to prevent bot template responses
    // from re-triggering citizen service contexts
    if (msg.role === 'user') {
      const textService = findCitizenServiceInText(msg.text, services);
      if (textService) {
        return textService;
      }
    }
  }

  return null;
}
