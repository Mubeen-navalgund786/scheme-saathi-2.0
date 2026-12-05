import { mapRowToScheme, fetchPublishedSchemes, getEffectiveSchemes, SchemeRow } from './schemes';
import { MOCK_SCHEMES } from '../data/schemes';
import { generateLocalReply, findSchemeInText, formatGreetingResponse, getLocalizedMessageText } from './responder';
import { evaluateEligibility } from './eligibility';
import { Scheme, UserProfile, SupportedLanguage, ChatMessage } from '../types';

let totalTests = 0;
let passedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`[PASS] ${testName}`);
  } else {
    console.error(`[FAIL] ${testName} - ${detail || 'Condition not met'}`);
  }
}

async function runTests() {
  console.log('============================================================');
  console.log('TEST SUITE: Scheme Saathi Phase 1 Database & App Integration');
  console.log('============================================================\n');

  // TEST 1: Database row mapping
  console.log('--- Test Group 1: SchemeRow to Scheme Mapping ---');
  const sampleRow: SchemeRow = {
    id: '12345678-1234-1234-1234-1234567890ab',
    slug: 'pm-kisan',
    name: 'PM-KISAN Samman Nidhi',
    short_name: 'PM-KISAN',
    category: 'Farmers',
    level: 'central',
    state: null,
    purpose: 'Income support for landholding farmers',
    benefits: '₹6,000 per year in 3 instalments',
    eligibility: 'Landholding farmer family with cultivable land',
    documents: ['Aadhaar Card', 'Land Record', 'Bank Passbook'],
    application_steps: '1. Visit portal\n2. Fill Aadhaar\n3. Submit form',
    official_url: 'https://pmkisan.gov.in',
    source_url: 'https://pmkisan.gov.in',
    is_verified: true,
    is_published: true,
    last_verified_at: '2026-11-20T10:00:00Z',
    created_at: '2026-11-05T00:00:00Z',
  };

  const mapped = mapRowToScheme(sampleRow);
  assert(mapped.id === 'pm-kisan', 'Row mapping maps slug to Scheme.id for bookmark compatibility');
  assert(mapped.name === 'PM-KISAN Samman Nidhi', 'Row mapping preserves scheme name');
  assert(mapped.shortName === 'PM-KISAN', 'Row mapping maps short_name to shortName');
  assert(mapped.category === 'Farmers', 'Row mapping maps category');
  assert(mapped.level === 'central', 'Row mapping maps level');
  assert(mapped.benefit === '₹6,000 per year in 3 instalments', 'Row mapping maps benefits to benefit');
  assert(mapped.documents.length === 3, 'Row mapping preserves documents array');
  assert(Array.isArray(mapped.applicationSteps) && mapped.applicationSteps.length === 3, 'Row mapping parses application_steps into array');
  assert(mapped.officialUrl === 'https://pmkisan.gov.in', 'Row mapping preserves officialUrl');
  assert(mapped.source === 'pmkisan.gov.in', 'Row mapping extracts clean source domain');
  assert(mapped.lastUpdated === '2026-11-20', 'Row mapping formats date from last_verified_at');
  assert(Array.isArray(mapped.aliases) && mapped.aliases.length > 0, 'Row mapping preserves search aliases');

  // TEST 2: Fallback behavior when 0 published rows exist
  console.log('\n--- Test Group 2: Supabase Retrieval & Fallback ---');
  const fetchResult = await fetchPublishedSchemes();
  console.log(`Supabase fetch status: returned ${fetchResult.schemes.length} verified/published records`);
  const effectiveSchemes = getEffectiveSchemes(fetchResult.schemes);
  assert(effectiveSchemes.length === 11, 'getEffectiveSchemes falls back to 11 verified schemes when Supabase returns 0 published records');

  // TEST 3: Library search & category filtering
  console.log('\n--- Test Group 3: Library Filtering on Active Schemes ---');
  const farmerSchemes = effectiveSchemes.filter((s) => s.category === 'Farmers');
  assert(farmerSchemes.length >= 3, 'Farmers category filter matches PM-KISAN, PMFBY, KCC, PM-KMY');

  const query = 'crop insurance';
  const searchResults = effectiveSchemes.filter(
    (s) => s.name.toLowerCase().includes(query) || s.benefit.toLowerCase().includes(query) || (s.aliases || []).some((a) => a.toLowerCase().includes(query))
  );
  assert(searchResults.some((s) => s.id === 'pmfby'), 'Library search by benefit/alias finds PM Fasal Bima Yojana');

  // TEST 4: Chatbot lookup with dynamic schemes
  console.log('\n--- Test Group 4: Chatbot Scheme Lookup ---');
  const mockUser: UserProfile = {
    name: 'Suresh Kumar',
    state: 'Karnataka',
    language: 'English',
    categories: ['Farmer'],
    occupation: 'Farmer',
    ownsLand: true,
    age: 38,
    incomeRange: '1 to 3 lakh',
    notifyInApp: true,
    notifyEmail: false,
    signedIn: true,
    registered: true,
  };

  const reply1 = generateLocalReply('Tell me about PM-KISAN', mockUser, [], 'English', effectiveSchemes);
  assert(Boolean(reply1.schemes && reply1.schemes[0]?.id === 'pm-kisan'), 'Chatbot returns PM-KISAN with dynamic schemes passed');
  assert(reply1.text.includes('6,000') || reply1.text.includes('PM-KISAN'), 'Chatbot response contains PM-KISAN details');

  // TEST 5: Chatbot eligibility evaluation
  console.log('\n--- Test Group 5: Eligibility Evaluation ---');
  const evalResult = evaluateEligibility(
    {
      age: 38,
      state: 'Karnataka',
      occupation: 'Farmer',
      incomeRange: '1 to 3 lakh',
      ownsAgriculturalLand: true,
      categories: ['Farmer'],
    },
    effectiveSchemes
  );
  const pmKisanEval = evalResult.find((r) => r.scheme.id === 'pm-kisan');
  assert(pmKisanEval?.status === 'Likely eligible', 'Farmer with land is Likely eligible for PM-KISAN');

  // TEST 6: Chatbot follow-up questions
  console.log('\n--- Test Group 6: Follow-up Conversation Context ---');
  const history: ChatMessage[] = [
    {
      id: 'm1',
      role: 'user',
      text: 'Tell me about PM-KISAN',
      createdAt: Date.now() - 5000,
    },
    {
      id: 'm2',
      role: 'bot',
      text: reply1.text,
      targetSchemeId: 'pm-kisan',
      schemeIds: ['pm-kisan'],
      schemes: reply1.schemes,
      createdAt: Date.now() - 4000,
    },
  ];

  const followUpReply = generateLocalReply('What documents are required for this scheme?', mockUser, history, 'English', effectiveSchemes);
  assert(Boolean(followUpReply.targetSchemeId === 'pm-kisan' || (followUpReply.schemes && followUpReply.schemes[0]?.id === 'pm-kisan')), 'Follow-up resolves active scheme from history');
  assert(followUpReply.text.toLowerCase().includes('aadhaar') || followUpReply.text.includes('Land Records'), 'Follow-up lists required documents');

  // TEST 7: Multilingual responses
  console.log('\n--- Test Group 7: Multilingual Responses ---');
  const languages: SupportedLanguage[] = ['English', 'Kannada', 'Hindi', 'Marathi', 'Tamil', 'Urdu'];
  for (const lang of languages) {
    const langReply = generateLocalReply('pm kisan', mockUser, [], lang, effectiveSchemes);
    assert(langReply.text.length > 50 && (langReply.schemes?.length ?? 0) > 0, `Multilingual responder generates reply for ${lang}`);
  }

  // TEST 8: Saved schemes compatibility
  console.log('\n--- Test Group 8: Saved Schemes Compatibility ---');
  const savedIds = ['pm-kisan', 'ayushman-bharat'];
  const savedSchemes = effectiveSchemes.filter((s) => savedIds.includes(s.id));
  assert(savedSchemes.length === 2, 'Saved scheme IDs map 1:1 to scheme slugs');
  assert(savedSchemes.some((s) => s.id === 'pm-kisan') && savedSchemes.some((s) => s.id === 'ayushman-bharat'), 'Saved schemes match correct records');

  // TEST 9: Current/Latest Announcement Routing vs Static Scheme Responses
  console.log('\n--- Test Group 9: Current Announcement Bypass Routing ---');
  const aiEscalationQueries: Array<{ query: string; lang: SupportedLanguage }> = [
    { query: 'What is the latest PM-KISAN instalment announcement?', lang: 'English' },
    { query: 'Has the next PM-KISAN instalment been released?', lang: 'English' },
    { query: 'When will the next PM-KISAN payment come?', lang: 'English' },
    { query: 'What are the latest updates about PM-KISAN?', lang: 'English' },
    { query: 'Latest government announcement about farmer schemes', lang: 'English' },
    { query: 'Recent scheme notifications', lang: 'English' },
    { query: 'Current updates about government benefits', lang: 'English' },
    { query: 'ಪಿಎಂ-ಕಿಸಾನ್ ಮುಂದಿನ ಕಂತು ಇತ್ತೀಚಿನ ಪ್ರಕಟಣೆ ಏನು?', lang: 'Kannada' },
    { query: 'पीएम-किसान की अगली किस्त की नवीनतम घोषणा क्या है?', lang: 'Hindi' },
    { query: 'पीएम-किसान पुढील हप्ता ताज्या घोषणा काय आहे?', lang: 'Marathi' },
    { query: 'பிஎம் கிசான் அடுத்த தவணை சமீபத்திய அறிவிப்பு என்ன?', lang: 'Tamil' },
    { query: 'پی ایم کسان اگلی قسط کا تازہ ترین اعلان کیا ہے؟', lang: 'Urdu' },
  ];

  for (const { query, lang } of aiEscalationQueries) {
    const res = generateLocalReply(query, mockUser, [], lang, effectiveSchemes);
    assert(res.intent === 'FALLBACK', `Current-info query routes to FALLBACK (AI): "${query}"`);
  }

  const localStaticQueries = [
    { query: 'What is PM-KISAN?', hist: [] as ChatMessage[] },
    { query: 'Explain PM-KISAN benefits.', hist: [] as ChatMessage[] },
    { query: 'How much money do farmers get under PM-KISAN?', hist: [] as ChatMessage[] },
    { query: 'What are the eligibility criteria?', hist: history },
    { query: 'What documents are required?', hist: history },
  ];

  for (const { query, hist } of localStaticQueries) {
    const res = generateLocalReply(query, mockUser, hist, 'English', effectiveSchemes);
    assert(res.intent !== 'FALLBACK' && res.targetSchemeId === 'pm-kisan', `Static PM-KISAN query stays local: "${query}"`);
  }

  console.log('\n============================================================');
  console.log(`TOTAL TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${totalTests - passedTests}`);
  console.log('============================================================');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runTests();
