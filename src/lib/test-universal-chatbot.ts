/**
 * Universal Chatbot Regression Test Suite – Scheme Saathi
 *
 * Covers all 12 universal scenarios across categories, states, services,
 * follow-ups, topic switching, custom formatting, obscure schemes, and 6 languages.
 *
 * Run: node .\node_modules\tsx\dist\cli.mjs .\src\lib\test-universal-chatbot.ts
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { generateLocalReply, findSchemeInText } from './responder';
import { MOCK_SCHEMES } from '../data/schemes';
import type { ChatMessage, SupportedLanguage } from '../types';

let passed = 0;
let failed = 0;
const failures: string[] = [];

function test(label: string, fn: () => void): void {
  try {
    fn();
    console.log(`[PASS] ${label}`);
    passed++;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[FAIL] ${label}\n       ${message}`);
    failed++;
    failures.push(`${label}: ${message}`);
  }
}

function assert(condition: boolean, msg: string): void {
  if (!condition) throw new Error(msg);
}

function assertEqual<T>(actual: T, expected: T, msg?: string): void {
  if (actual !== expected) {
    throw new Error(
      `${msg ?? 'assertEqual'}\n       expected: ${JSON.stringify(expected)}\n       actual  : ${JSON.stringify(actual)}`
    );
  }
}

function userMsg(text: string): ChatMessage {
  return {
    id: Math.random().toString(36).slice(2),
    role: 'user',
    text,
    createdAt: Date.now(),
    timestamp: Date.now(),
  };
}

function botMsg(text: string, overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: Math.random().toString(36).slice(2),
    role: 'bot',
    text,
    createdAt: Date.now(),
    timestamp: Date.now(),
    ...overrides,
  };
}

const pmKisan = MOCK_SCHEMES.find((s) => s.id === 'pm-kisan')!;
const sukanya = MOCK_SCHEMES.find((s) => s.id === 'sukanya-samriddhi')!;

console.log('\n--- Universal Regression Tests (12 Scenarios) ---');

// Test 1 – Multi-scheme discovery (asks for >=5 women schemes, local DB has 1 -> escalates to AI+DB+Tavily)
test('Test 1: "List at least 5 government schemes for women in India..." → FALLBACK (escalates to AI + DB + Tavily)', () => {
  const res = generateLocalReply(
    'List at least 5 government schemes for women in India, including eligibility, benefits, and official links.',
    undefined,
    [],
    'English'
  );
  assertEqual(res.intent, 'FALLBACK', 'Must escalate to AI when requested count exceeds local DB schemes');
});

// Test 2 – Category switching (previous topic: women's schemes -> farmers)
test('Test 2: Category switch from women schemes to farmers → farmer schemes, no SSY hijacking', () => {
  const womenHistory: ChatMessage[] = [
    userMsg('Tell me about Sukanya Samriddhi Yojana'),
    botMsg('Sukanya Samriddhi Yojana is a savings scheme for the girl child.', {
      targetSchemeId: sukanya.id,
      schemes: [sukanya],
      intent: 'GENERAL_INFO',
    }),
  ];
  const res = generateLocalReply(
    'What government schemes are available for farmers?',
    undefined,
    womenHistory,
    'English'
  );
  assertEqual(res.intent, 'RECOMMENDED_SCHEMES', 'Must return farmer category recommendations');
  assert(!res.text.toLowerCase().includes('sukanya'), 'Must NOT be hijacked by Sukanya Samriddhi');
  assert(
    (res.schemes ?? []).some((s) => s.category === 'Farmers'),
    'Must include Farmers schemes'
  );
});

// Test 3 – Education
test('Test 3: "List government scholarships for college students." → Students schemes or FALLBACK', () => {
  const res = generateLocalReply(
    'List government scholarships for college students.',
    undefined,
    [],
    'English'
  );
  assert(
    res.intent === 'RECOMMENDED_SCHEMES' || res.intent === 'FALLBACK',
    `Expected RECOMMENDED_SCHEMES or FALLBACK, got "${res.intent}"`
  );
  if (res.intent === 'RECOMMENDED_SCHEMES') {
    assert(
      (res.schemes ?? []).some((s) => s.category === 'Students'),
      'Must include Students scholarship schemes'
    );
  }
});

// Test 4 – Senior citizens (even with PM-KISAN in history, "benefits" must NOT hijack to PM-KISAN)
test('Test 4: "What government benefits are available for senior citizens?" (even after PM-KISAN) → Seniors, not PM-KISAN', () => {
  const pmKisanHistory: ChatMessage[] = [
    userMsg('Tell me about PM-KISAN'),
    botMsg('PM-KISAN provides ₹6,000 per year.', {
      targetSchemeId: pmKisan.id,
      schemes: [pmKisan],
      intent: 'GENERAL_INFO',
    }),
  ];
  const res = generateLocalReply(
    'What government benefits are available for senior citizens?',
    undefined,
    pmKisanHistory,
    'English'
  );
  assert(
    res.intent === 'RECOMMENDED_SCHEMES' || res.intent === 'FALLBACK',
    `Expected RECOMMENDED_SCHEMES or FALLBACK, got "${res.intent}"`
  );
  assert(res.targetSchemeId !== 'pm-kisan', 'Must NOT hijack to PM-KISAN');
  if (res.intent === 'RECOMMENDED_SCHEMES') {
    assert(!res.text.toLowerCase().includes('pm-kisan'), 'Must NOT hijack to PM-KISAN benefits');
  }
});

// Test 5 – State-specific
test('Test 5: "What government schemes and services are available in Karnataka?" → FALLBACK (DB + Tavily)', () => {
  const res = generateLocalReply(
    'What government schemes and services are available in Karnataka?',
    undefined,
    [],
    'English'
  );
  assertEqual(res.intent, 'FALLBACK', 'State-specific discovery must escalate to AI + DB + Tavily');
});

// Test 6 – Citizen service
test('Test 6: "How can I apply for an income certificate in Karnataka?" → CITIZEN_SERVICE_APPLICATION', () => {
  const res = generateLocalReply(
    'How can I apply for an income certificate in Karnataka?',
    undefined,
    [],
    'English'
  );
  assertEqual(res.intent, 'CITIZEN_SERVICE_APPLICATION', 'Must route to income certificate application');
  assert(
    res.text.toLowerCase().includes('nadakacheri') || res.text.toLowerCase().includes('seva sindhu'),
    'Must include official Karnataka portal'
  );
});

// Test 7 – Follow-up context
test('Test 7: PM-KISAN in history + "What documents are required?" → PM-KISAN DOCUMENTS', () => {
  const pmKisanHistory: ChatMessage[] = [
    userMsg('Tell me about PM-KISAN'),
    botMsg('PM-KISAN provides ₹6,000 per year.', {
      targetSchemeId: pmKisan.id,
      schemes: [pmKisan],
      intent: 'GENERAL_INFO',
    }),
  ];
  const res = generateLocalReply('What documents are required?', undefined, pmKisanHistory, 'English');
  assertEqual(res.intent, 'DOCUMENTS');
  assertEqual(res.targetSchemeId, 'pm-kisan');
});

// Test 8 – Follow-up link
test('Test 8: PM-KISAN in history + "Give me the official application link." → PM-KISAN OFFICIAL_LINK', () => {
  const pmKisanHistory: ChatMessage[] = [
    userMsg('Tell me about PM-KISAN'),
    botMsg('PM-KISAN provides ₹6,000 per year.', {
      targetSchemeId: pmKisan.id,
      schemes: [pmKisan],
      intent: 'GENERAL_INFO',
    }),
  ];
  const res = generateLocalReply('Give me the official application link.', undefined, pmKisanHistory, 'English');
  assertEqual(res.intent, 'OFFICIAL_LINK');
  assertEqual(res.targetSchemeId, 'pm-kisan');
  assert(res.text.includes('pmkisan.gov.in'), 'Must include pmkisan.gov.in');
});

// Test 9 – Topic switch
test('Test 9: PM-KISAN in history + "How can I apply for a ration card?" → Ration card, NOT PM-KISAN', () => {
  const pmKisanHistory: ChatMessage[] = [
    userMsg('Tell me about PM-KISAN'),
    botMsg('PM-KISAN provides ₹6,000 per year.', {
      targetSchemeId: pmKisan.id,
      schemes: [pmKisan],
      intent: 'GENERAL_INFO',
    }),
  ];
  const res = generateLocalReply('How can I apply for a ration card?', undefined, pmKisanHistory, 'English');
  assertEqual(res.intent, 'CITIZEN_SERVICE_APPLICATION');
  assert(!res.text.toLowerCase().includes('pm-kisan'), 'Must NOT return PM-KISAN');
  assert(res.text.toLowerCase().includes('ration'), 'Must address ration card');
});

// Test 10 – User formatting
test('Test 10: "List 5 schemes. Give only their names and benefits." → FALLBACK (AI obeys format & count)', () => {
  const res = generateLocalReply(
    'List 5 schemes. Give only their names and benefits.',
    undefined,
    [],
    'English'
  );
  assertEqual(res.intent, 'FALLBACK', 'Custom formatting + count must escalate to AI');
});

// Test 11 – Unknown or obscure scheme
test('Test 11: Obscure/unknown scheme → FALLBACK (AI + Tavily checks without fabricating)', () => {
  const res = generateLocalReply(
    'Tell me about the Mukhyamantri Matsya Sampada obscure pilot yojana 2026.',
    undefined,
    [],
    'English'
  );
  assertEqual(res.intent, 'FALLBACK', 'Unknown scheme must escalate to AI + Tavily');
});

// Test 12 – Multilingual across all 6 languages
const langCases: Array<{ lang: SupportedLanguage; query: string; expectedUrl: string }> = [
  { lang: 'English', query: 'What is PM-KISAN?', expectedUrl: 'pmkisan.gov.in' },
  { lang: 'Kannada', query: 'PM-KISAN ಬಗ್ಗೆ ತಿಳಿಸಿ', expectedUrl: 'pmkisan.gov.in' },
  { lang: 'Hindi', query: 'पीएम किसान के बारे में बताइए', expectedUrl: 'pmkisan.gov.in' },
  { lang: 'Marathi', query: 'PM-KISAN', expectedUrl: 'pmkisan.gov.in' },
  { lang: 'Tamil', query: 'PM-KISAN பற்றி கூறு', expectedUrl: 'pmkisan.gov.in' },
  { lang: 'Urdu', query: 'PM-KISAN', expectedUrl: 'pmkisan.gov.in' },
];

for (const c of langCases) {
  test(`Test 12 (${c.lang}): Retains scheme info & official URL`, () => {
    const res = generateLocalReply(c.query, undefined, [], c.lang);
    assertEqual(res.language, c.lang);
    assert(res.text.includes(c.expectedUrl), `Missing official URL ${c.expectedUrl} for ${c.lang}`);
  });
}

// ─── SSP vs NSP Scholarship & Deadline Regression Tests ────────────────────

console.log('\n--- SSP vs NSP Scholarship & Deadline Regression Tests ---');

test('SSP Test 1: "What is the last date for SSP scholarship 2026–27 in Karnataka? I am a BE engineering student." → FALLBACK (not NSP)', () => {
  const q = 'What is the last date for SSP scholarship 2026–27 in Karnataka? I am a BE engineering student.';
  const matched = findSchemeInText(q);
  assert(matched?.id !== 'national-scholarship', 'Must NOT match NSP (national-scholarship)');
  const res = generateLocalReply(q, undefined, [], 'English');
  assertEqual(res.intent, 'FALLBACK', 'Deadline query must escalate to AI + Tavily');
  assert(!res.text.includes('scholarships.gov.in'), 'Must NOT return NSP URL');
});

test('SSP Test 2: "What is the last date for NSP scholarship?" → FALLBACK + national-scholarship (not SSP)', () => {
  const q = 'What is the last date for NSP scholarship?';
  const matched = findSchemeInText(q);
  assertEqual(matched?.id, 'national-scholarship', 'Must recognize NSP, not SSP');
  const res = generateLocalReply(q, undefined, [], 'English');
  assertEqual(res.intent, 'FALLBACK', 'NSP deadline query must escalate to AI + Tavily');
  assert(!res.text.includes('ssp.karnataka.gov.in'), 'Must NOT return SSP URL');
});

test('SSP Test 3: "Is SSP scholarship deadline the same for all categories in Karnataka?" → FALLBACK (not NSP)', () => {
  const q = 'Is SSP scholarship deadline the same for all categories in Karnataka?';
  const matched = findSchemeInText(q);
  assert(matched?.id !== 'national-scholarship', 'Must NOT match NSP');
  const res = generateLocalReply(q, undefined, [], 'English');
  assertEqual(res.intent, 'FALLBACK', 'Category-specific deadline query must escalate to AI + Tavily');
});

test('SSP Test 4: "Give me the official link to apply for SSP scholarship in Karnataka." → https://ssp.karnataka.gov.in/', () => {
  const q = 'Give me the official link to apply for SSP scholarship in Karnataka.';
  const res = generateLocalReply(q, undefined, [], 'English');
  assertEqual(res.intent, 'OFFICIAL_LINK');
  assertEqual(res.targetSchemeId, 'karnataka-ssp');
  assert(res.text.includes('https://ssp.karnataka.gov.in/'), 'Must return https://ssp.karnataka.gov.in/');
  assert(!res.text.includes('scholarships.gov.in'), 'Must NOT return NSP link');
});

test('SSP Test 5: "List scholarships available for BE students" → Students discovery (not single NSP hijacking)', () => {
  const q = 'List scholarships available for BE students';
  const res = generateLocalReply(q, undefined, [], 'English');
  assert(
    res.intent === 'RECOMMENDED_SCHEMES' || res.intent === 'FALLBACK',
    `Expected RECOMMENDED_SCHEMES or FALLBACK, got "${res.intent}"`
  );
  if (res.intent === 'RECOMMENDED_SCHEMES') {
    assert((res.schemes?.length ?? 0) >= 2, 'Must list multiple student/scholarship options including SSP & NSP');
  }
});

test('SSP Test 6: Previous NSP history does NOT hijack new Karnataka SSP query', () => {
  const nsp = MOCK_SCHEMES.find((s) => s.id === 'national-scholarship')!;
  const nspHistory: ChatMessage[] = [
    userMsg('Tell me about NSP scholarship'),
    botMsg('National Scholarship Portal (https://scholarships.gov.in)...', {
      targetSchemeId: nsp.id,
      schemes: [nsp],
      intent: 'GENERAL_INFO',
    }),
  ];
  const res = generateLocalReply(
    'Give me the official link to apply for SSP scholarship in Karnataka.',
    undefined,
    nspHistory,
    'English'
  );
  assertEqual(res.targetSchemeId, 'karnataka-ssp');
  assert(res.text.includes('https://ssp.karnataka.gov.in/'), 'Must include https://ssp.karnataka.gov.in/');
  assert(!res.text.includes('scholarships.gov.in'), 'Must NOT include scholarships.gov.in');
});

test('SSP Test 7: Word-boundary guard — "passport" does NOT match "ssp"', () => {
  const matched = findSchemeInText('How do I apply for a passport?');
  assert(matched?.id !== 'karnataka-ssp', '"passport" must NOT match "ssp" alias');
});

// ─── Source Priority, Deadline & Multi-Scholarship Tests (Section 10) ──────

console.log('\n--- Source Priority, Deadline & Multi-Scholarship Regression Tests ---');

const edgeFnSource = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase/functions/scheme-assistant/index.ts'),
  'utf8'
);

test('SP Test 1: SSP 2026-27 deadline for Karnataka BE engineering student → FALLBACK + not NSP', () => {
  const q = 'What is the last date for SSP scholarship 2026–27 in Karnataka? I am a BE engineering student.';
  const res = generateLocalReply(q, undefined, [], 'English');
  assertEqual(res.intent, 'FALLBACK');
  assert(findSchemeInText(q)?.id !== 'national-scholarship', 'Must not match NSP');
});

test('SP Test 2: NSP 2026-27 deadline → FALLBACK + national-scholarship', () => {
  const q = 'What is the last date for NSP scholarship 2026–27?';
  const res = generateLocalReply(q, undefined, [], 'English');
  assertEqual(res.intent, 'FALLBACK');
  assertEqual(findSchemeInText(q)?.id, 'national-scholarship');
});

test('SP Test 3: SSP and NSP context isolation (SSP after NSP, NSP after SSP)', () => {
  const nsp = MOCK_SCHEMES.find((s) => s.id === 'national-scholarship')!;
  const nspHist: ChatMessage[] = [
    userMsg('What is NSP?'),
    botMsg('National Scholarship Portal', { targetSchemeId: nsp.id, schemes: [nsp], intent: 'GENERAL_INFO' }),
  ];
  const sspAfterNsp = generateLocalReply(
    'Give me the official link to apply for SSP scholarship in Karnataka.',
    undefined,
    nspHist,
    'English'
  );
  assertEqual(sspAfterNsp.targetSchemeId, 'karnataka-ssp');
  assert(sspAfterNsp.text.includes('https://ssp.karnataka.gov.in/'), 'SSP link must be ssp.karnataka.gov.in');

  const sspHist: ChatMessage[] = [
    userMsg('Give me the official link for SSP scholarship in Karnataka'),
    botMsg('https://ssp.karnataka.gov.in/', { targetSchemeId: 'karnataka-ssp', intent: 'OFFICIAL_LINK' }),
  ];
  const nspAfterSsp = generateLocalReply(
    'Give me the official link to apply for NSP scholarship.',
    undefined,
    sspHist,
    'English'
  );
  assertEqual(nspAfterSsp.targetSchemeId, 'national-scholarship');
  assert(nspAfterSsp.text.includes('https://scholarships.gov.in'), 'NSP link must be scholarships.gov.in');
});

test('SP Test 4: Official SSP link query returns https://ssp.karnataka.gov.in/', () => {
  const res = generateLocalReply('Give me the official link to apply for SSP scholarship in Karnataka.', undefined, [], 'English');
  assertEqual(res.intent, 'OFFICIAL_LINK');
  assert(res.text.includes('https://ssp.karnataka.gov.in/'), 'Expected ssp.karnataka.gov.in');
});

test('SP Test 5: Official NSP link query returns https://scholarships.gov.in', () => {
  const res = generateLocalReply('Give me the official link to apply for NSP scholarship.', undefined, [], 'English');
  assertEqual(res.intent, 'OFFICIAL_LINK');
  assert(res.text.includes('https://scholarships.gov.in'), 'Expected scholarships.gov.in');
});

test('SP Test 6: List 5 scholarships for BE students in Karnataka → FALLBACK (multi-scheme discovery)', () => {
  const q = 'List 5 scholarships available for BE engineering students in Karnataka. For each scheme, give the scheme name, eligibility, benefits, and official application website.';
  const res = generateLocalReply(q, undefined, [], 'English');
  assertEqual(res.intent, 'FALLBACK', 'Multi-scholarship state discovery must escalate to AI + DB + Tavily');
});

test('SP Test 7: Deadline extension & verification deadline queries escalate to FALLBACK', () => {
  assertEqual(
    generateLocalReply('Has the SSP scholarship deadline been extended for 2026-27?', undefined, [], 'English').intent,
    'FALLBACK'
  );
  assertEqual(
    generateLocalReply('What is the institute verification deadline vs student application deadline for NSP?', undefined, [], 'English').intent,
    'FALLBACK'
  );
});

test('SP Test 8: Edge Function enforces Tier 1 > Tier 2 > Tier 3 source ranking and include_domains for scholarships', () => {
  assert(edgeFnSource.includes('function classifySourceTier('), 'classifySourceTier must exist in Edge Function');
  assert(edgeFnSource.includes('shouldUseOfficialDomainsOnly('), 'shouldUseOfficialDomainsOnly must exist in Edge Function');
  assert(edgeFnSource.includes('if (a.tier !== b.tier) return a.tier - b.tier;'), 'Tier sorting must rank Tier 1 above Tier 2/3');
  assert(edgeFnSource.includes('isSourceRelevantToQuery(r, queryLower)'), 'Footer sources must filter by both tier AND relevance');
});

test('SP Test 9: Edge Function enforces freshness, no-padding, no-fabrication, and transparent uncertainty rules', () => {
  assert(edgeFnSource.includes('Scheme information found; current application availability not confirmed.'), 'Unconfirmed availability label rule must exist');
  assert(edgeFnSource.includes('OFFICIAL SOURCE WARNING: 0 relevant official'), 'Transparent uncertainty warning must exist when 0 relevant official sources');
  assert(edgeFnSource.includes('expired previous academic year'), 'Previous academic year reuse guard must exist');
  assert(edgeFnSource.includes('distinguish student application deadlines from institute and department verification deadlines'), 'Verification deadline distinction must exist');
});

test('SP Test 10: State-specific & multi-result scholarship discovery never returns a single-scheme overview', () => {
  const res = generateLocalReply('List scholarships available for BE students in Karnataka', undefined, [], 'English');
  assertEqual(res.intent, 'FALLBACK', 'Must escalate to AI + DB + Tavily instead of returning 1 static scheme');
});

console.log('\n--- Source Relevance & Verification Tests ---');

test('SV Test 1: isSourceRelevantToQuery function exists in Edge Function with SSP relevance logic', () => {
  assert(edgeFnSource.includes('function isSourceRelevantToQuery('), 'isSourceRelevantToQuery must exist in Edge Function');
  assert(edgeFnSource.includes('const isSspQuery ='), 'SSP query detection must exist inside isSourceRelevantToQuery');
  assert(edgeFnSource.includes('karnataka.*scholar'), 'SSP relevance regex must check Karnataka scholarship/welfare keywords');
});

test('SV Test 2: SSP deadline query excludes sources without SSP/Karnataka welfare keywords from citations', () => {
  assert(
    edgeFnSource.includes('const relevantOfficialResults = filterRelevantResults(\n    results,\n    userMessage\n  ).filter((r) => r.tier <= 2);'),
    'buildTavilySourcesSection must filter by both filterRelevantResults and tier <= 2'
  );
  assert(
    edgeFnSource.includes('const relevantResults = filterRelevantResults(results, userMessage);'),
    'formatSearchContextForGemini must filter results using filterRelevantResults before formatting'
  );
});

test('SV Test 3: Five scholarship request for BE engineering students in Karnataka escalates to FALLBACK', () => {
  const q = 'List 5 scholarships available for BE engineering students in Karnataka for 2026-27 with eligibility, benefits, income limit, official website, and official source verification.';
  const res = generateLocalReply(q, undefined, [], 'English');
  assertEqual(res.intent, 'FALLBACK', '5-scholarship request must escalate to AI + DB + Tavily');
});

test('SV Test 4: Explicit result-count gap disclosure rule exists in SYSTEM_PROMPT', () => {
  assert(
    edgeFnSource.includes('I could verify [M] scholarships from reliable official sources. I could not confirm a [M+1]th for 2026–27'),
    'SYSTEM_PROMPT must enforce explicit count-gap disclosure'
  );
  assert(
    edgeFnSource.includes('NEVER invent or silently omit a result to reach the requested count'),
    'SYSTEM_PROMPT must forbid inventing or silently omitting results'
  );
});

test('SV Test 5: Generic AICTE homepage filtering rule exists in SYSTEM_PROMPT and relevance validator', () => {
  assert(
    edgeFnSource.includes('NEVER attach a generic AICTE/UGC homepage as evidence for SSP deadlines'),
    'SYSTEM_PROMPT must forbid generic AICTE/UGC homepages on SSP deadlines'
  );
  assert(
    edgeFnSource.includes('A generic AICTE homepage does not confirm Pragati eligibility details'),
    'SYSTEM_PROMPT must forbid generic AICTE homepage for Pragati details'
  );
  assert(edgeFnSource.includes('/pragati/i.test(queryLower)'), 'isSourceRelevantToQuery must check Pragati specificity');
});

test('SV Test 6: Generic UGC homepage filtering rule exists in SYSTEM_PROMPT', () => {
  assert(
    edgeFnSource.includes('A generic UGC page does not confirm NSP scheme-specific deadlines'),
    'SYSTEM_PROMPT must forbid generic UGC pages for NSP deadlines'
  );
});

test('SV Test 7: Historical scholarship info must not be labeled confirmed without evidence', () => {
  assert(
    edgeFnSource.includes('only present a scheme as currently available for 2026-27 if verified from official sources'),
    'SYSTEM_PROMPT must require official verification for 2026-27 availability'
  );
  assert(
    edgeFnSource.includes('Never label information as "verified" or "last verified" unless the retrieved official source explicitly supports it'),
    'SYSTEM_PROMPT must forbid unverified labels'
  );
});

test('SV Test 8: "Not verified from retrieved official source" fallback rule exists in SYSTEM_PROMPT', () => {
  assert(
    edgeFnSource.includes('Not verified from retrieved official source'),
    'SYSTEM_PROMPT must require explicit unverified fallback per scholarship field'
  );
});

test('SV Test 9: buildTavilySourcesSection and formatSearchContextForGemini share the same relevantSearchResults', () => {
  assert(
    edgeFnSource.includes('buildTavilySourcesSection(relevantSearchResults, language, userMessage)'),
    'Call site must pass relevantSearchResults to buildTavilySourcesSection'
  );
  assert(
    edgeFnSource.includes('formatSearchContextForGemini(relevantSearchResults, userMessage)'),
    'Call site must pass relevantSearchResults to formatSearchContextForGemini'
  );
});

test('SV Test 10: SSP official link still returns https://ssp.karnataka.gov.in/ (regression guard)', () => {
  const res = generateLocalReply('Give me the official link for Karnataka SSP scholarship', undefined, [], 'English');
  assertEqual(res.intent, 'OFFICIAL_LINK');
  assertEqual(res.targetSchemeId, 'karnataka-ssp');
  assert(res.text.includes('https://ssp.karnataka.gov.in/'), 'SSP official link must remain https://ssp.karnataka.gov.in/');
});

console.log('\n--- Tavily Source Filtering Behavioral Tests ---');

import * as esbuild from 'esbuild';
import vm from 'node:vm';

function loadEdgeFilterHelpers() {
  const startIdx = edgeFnSource.indexOf('function filterRelevantResults(');
  const endIdx = edgeFnSource.indexOf('// ---------------------------------------------------------------------------\n// Supabase database retrieval helper');
  if (startIdx === -1 || endIdx === -1) {
    throw new Error('Could not locate Tavily filtering helpers in Edge Function source');
  }
  const tsSlice = `
    const MAX_SOURCES = 5;
    const LANGUAGE_SOURCES_LABEL: Record<string, string> = { English: 'Sources' };
    type SourceTier = 1 | 2 | 3;
    interface TavilyResultItem { title: string; url: string; content: string; score?: number; isOfficial: boolean; tier: SourceTier; }
    ${edgeFnSource.slice(startIdx, endIdx)}
    globalThis.__helpers = { filterRelevantResults, formatSearchContextForGemini, isSourceRelevantToQuery, buildTavilySourcesSection };
  `;
  const { code } = esbuild.transformSync(tsSlice, { loader: 'ts' });
  const sandbox: Record<string, any> = { URL, Set, RegExp, Array, Object, Math, globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  return sandbox.__helpers as {
    filterRelevantResults: (results: any[], userMessage?: string) => any[];
    formatSearchContextForGemini: (results: any[], userMessage?: string) => string;
    isSourceRelevantToQuery: (source: any, queryLower: string) => boolean;
    buildTavilySourcesSection: (results: any[], language: string, userMessage?: string) => string;
  };
}

const edgeHelpers = loadEdgeFilterHelpers();

const aicteInternshipResult = {
  title: 'AICTE Internship Enterprise Portal - Learning by Doing',
  url: 'https://internship.aicte-india.org/',
  content: 'AICTE internship portal for engineering students across India.',
  isOfficial: false,
  tier: 2 as const,
};

const aicteTeacherAwardResult = {
  title: 'AICTE Visvesvaraya Best Teacher Awards 2026',
  url: 'https://www.aicte-india.org/schemes/other-schemes/visvesvaraya-best-teacher-award',
  content: 'Teacher awards for engineering faculty in AICTE approved institutions.',
  isOfficial: false,
  tier: 2 as const,
};

const aictePragatiResult = {
  title: 'AICTE Pragati Scholarship Scheme for Girl Students Guidelines',
  url: 'https://www.aicte-india.org/schemes/students-development-schemes/Pragati/General-Instructions',
  content: 'Pragati scholarship provides Rs 50,000 per annum for girl students pursuing technical degree.',
  isOfficial: false,
  tier: 2 as const,
};

const aicteSakshamResult = {
  title: 'AICTE Saksham Scholarship Scheme for Specially Abled Students',
  url: 'https://www.aicte-india.org/schemes/students-development-schemes/Saksham/General-Instructions',
  content: 'Saksham scholarship supports differently abled students in technical degree/diploma.',
  isOfficial: false,
  tier: 2 as const,
};

const sspOfficialResult = {
  title: 'State Scholarship Portal (SSP) Karnataka - Post Matric Scholarship',
  url: 'https://ssp.karnataka.gov.in/',
  content: 'Karnataka State Scholarship Portal SSP Post Matric Scholarship for SC, ST, OBC and Minority students.',
  isOfficial: true,
  tier: 1 as const,
};

const nspOfficialResult = {
  title: 'National Scholarship Portal (NSP) - Government of India',
  url: 'https://scholarships.gov.in/',
  content: 'National Scholarship Portal NSP for Pre-Matric, Post-Matric, Central Sector, and AICTE scholarships.',
  isOfficial: true,
  tier: 1 as const,
};

const genericAicteHomepageResult = {
  title: 'All India Council for Technical Education (AICTE)',
  url: 'https://www.aicte-india.org/',
  content: 'Official website of AICTE for technical education in India, engineering students and institutions.',
  isOfficial: false,
  tier: 2 as const,
};

test('TF Test 1: AICTE internship page is rejected for scholarship query', () => {
  const q = 'list 5 scholarships available for be engineering students in karnataka';
  assertEqual(edgeHelpers.isSourceRelevantToQuery(aicteInternshipResult, q), false);
});

test('TF Test 2: AICTE teacher-award page is rejected for scholarship query', () => {
  const q = 'list 5 scholarships available for be engineering students in karnataka';
  assertEqual(edgeHelpers.isSourceRelevantToQuery(aicteTeacherAwardResult, q), false);
});

test('TF Test 3: AICTE Pragati official scholarship guideline is accepted for Pragati query', () => {
  const q = 'what are the eligibility rules for aicte pragati scholarship?';
  assertEqual(edgeHelpers.isSourceRelevantToQuery(aictePragatiResult, q), true);
});

test('TF Test 4: AICTE Saksham official scholarship guideline is accepted for Saksham query', () => {
  const q = 'what are the benefits of aicte saksham scholarship?';
  assertEqual(edgeHelpers.isSourceRelevantToQuery(aicteSakshamResult, q), true);
});

test('TF Test 5: Karnataka SSP official scholarship source is accepted for SSP query', () => {
  const q = 'what is the last date for ssp scholarship 2026-27 in karnataka?';
  assertEqual(edgeHelpers.isSourceRelevantToQuery(sspOfficialResult, q), true);
});

test('TF Test 6: NSP official scholarship source is accepted for NSP query', () => {
  const q = 'what is the last date for nsp scholarship 2026-27?';
  assertEqual(edgeHelpers.isSourceRelevantToQuery(nspOfficialResult, q), true);
});

test('TF Test 7: Generic AICTE homepage is not accepted as proof of scholarship details', () => {
  const q = 'what are the eligibility rules for aicte pragati scholarship?';
  assertEqual(edgeHelpers.isSourceRelevantToQuery(genericAicteHomepageResult, q), false);
  assertEqual(
    edgeHelpers.isSourceRelevantToQuery(genericAicteHomepageResult, 'list 5 scholarships for engineering students'),
    false
  );
});

test('TF Test 8: Irrelevant sources are not passed to Gemini in formatSearchContextForGemini', () => {
  const q = 'List 5 scholarships available for BE engineering students in Karnataka';
  const raw = [aicteInternshipResult, aicteTeacherAwardResult, genericAicteHomepageResult, sspOfficialResult, aictePragatiResult];
  const geminiCtx = edgeHelpers.formatSearchContextForGemini(raw, q);
  assert(!geminiCtx.includes('internship.aicte-india.org'), 'AICTE internship URL must not reach Gemini');
  assert(!geminiCtx.includes('visvesvaraya-best-teacher-award'), 'AICTE teacher award URL must not reach Gemini');
  assert(!geminiCtx.includes('URL: https://www.aicte-india.org/\n'), 'Generic AICTE homepage must not reach Gemini');
  assert(geminiCtx.includes('https://ssp.karnataka.gov.in/'), 'Relevant SSP URL must reach Gemini');
  assert(geminiCtx.includes('Pragati/General-Instructions'), 'Relevant Pragati URL must reach Gemini');
});

test('TF Test 9: Gemini context and final Sources section use the exact same filtered results', () => {
  const q = 'List 5 scholarships available for BE engineering students in Karnataka';
  const raw = [aicteInternshipResult, aicteTeacherAwardResult, sspOfficialResult, aictePragatiResult];
  const filtered = edgeHelpers.filterRelevantResults(raw, q);
  const geminiCtx = edgeHelpers.formatSearchContextForGemini(filtered, q);
  const sourcesSec = edgeHelpers.buildTavilySourcesSection(filtered, 'English', q);

  assertEqual(filtered.length, 2);
  assert(geminiCtx.includes('Relevant Official/Authoritative Sources Found: 2 of 2'), 'Gemini header count must match filtered count');
  assert(sourcesSec.includes('https://ssp.karnataka.gov.in/') && sourcesSec.includes('Pragati/General-Instructions'), 'Sources section must include both relevant URLs');
  assert(!sourcesSec.includes('internship.aicte-india.org') && !sourcesSec.includes('visvesvaraya-best-teacher-award'), 'Sources section must exclude irrelevant URLs');
});

test('TF Test 10: Zero relevant sources produces an honest unverified response without padding Sources', () => {
  const q = 'List 5 scholarships available for BE engineering students in Karnataka';
  const onlyIrrelevant = [aicteInternshipResult, aicteTeacherAwardResult, genericAicteHomepageResult];
  const filtered = edgeHelpers.filterRelevantResults(onlyIrrelevant, q);
  assertEqual(filtered.length, 0);
  const geminiCtx = edgeHelpers.formatSearchContextForGemini(onlyIrrelevant, q);
  const sourcesSec = edgeHelpers.buildTavilySourcesSection(onlyIrrelevant, 'English', q);
  assert(geminiCtx.includes('OFFICIAL SOURCE WARNING: 0 relevant official'), 'Must emit 0 relevant official warning');
  assert(!geminiCtx.includes('[Source 1]'), 'Must not pass any [Source N] blocks to Gemini when 0 relevant results');
  assertEqual(sourcesSec, '', 'Must not pad Sources section when 0 relevant results');
});

test('TF Test 11: Existing non-scholarship query relevance checks continue to pass', () => {
  const pmKisanResult = {
    title: 'PM-KISAN Samman Nidhi Official Portal',
    url: 'https://pmkisan.gov.in/',
    content: 'PM-KISAN provides Rs 6000 per year income support to eligible farmer families.',
    isOfficial: true,
    tier: 1 as const,
  };
  const unrelatedPassport = {
    title: 'Passport Seva Online Portal',
    url: 'https://www.passportindia.gov.in/',
    content: 'Apply for fresh passport or renewal online through Passport Seva.',
    isOfficial: true,
    tier: 1 as const,
  };
  assertEqual(edgeHelpers.isSourceRelevantToQuery(pmKisanResult, 'pm-kisan instalment release date for farmers'), true);
  assertEqual(edgeHelpers.isSourceRelevantToQuery(unrelatedPassport, 'pm-kisan instalment release date for farmers'), false);
});

console.log('\n' + '='.repeat(60));
console.log(`TOTAL UNIVERSAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
if (failures.length > 0) {
  console.log('\nFailed tests:');
  failures.forEach((f) => console.log(`  - ${f}`));
}
console.log('='.repeat(60));

if (failed > 0) {
  process.exit(1);
}
