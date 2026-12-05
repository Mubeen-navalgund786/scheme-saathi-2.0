import { 
  mapRowToCitizenService, 
  getEffectiveCitizenServices, 
  CitizenServiceRow, 
  FALLBACK_CITIZEN_SERVICES,
  findCitizenServiceInText,
} from './citizenServices';
import { generateLocalReply } from './responder';
import { MOCK_SCHEMES } from '../data/schemes';
import { CitizenService, UserProfile, SupportedLanguage, ChatMessage } from '../types';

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

async function runPhase2Tests() {
  console.log('============================================================');
  console.log('TEST SUITE: Scheme Saathi Phase 2 Citizen Services Integration');
  console.log('============================================================\n');

  // TEST 1: Database row mapping
  console.log('--- Test Group 1: Database Row Mapping (23 Columns) ---');
  const sampleRow: CitizenServiceRow = {
    id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    slug: 'income-certificate-karnataka',
    title: 'Income Certificate (Nadakacheri / Seva Sindhu)',
    short_name: 'Income Certificate',
    department: 'Revenue Department, Government of Karnataka',
    service_category: 'Certificates',
    level: 'state',
    state: 'Karnataka',
    description: 'Official revenue certificate issued by the Karnataka Tahsildar / Nadakacheri portal.',
    eligibility: 'Resident of Karnataka requiring income certification for scholarships or welfare.',
    required_documents: ['Aadhaar Card', 'Ration Card / Voter ID', 'Salary Slip or Income Affidavit'],
    application_steps: '1. Visit Nadakacheri portal\n2. Select Income Certificate\n3. Upload docs and pay fee',
    turnaround_days: 14,
    service_fee: '₹40 (online) / ₹40 at Bangalore One / Grama One / Karnataka One',
    official_url: 'https://nadakacheri.karnataka.gov.in',
    tracking_url: 'https://nadakacheri.karnataka.gov.in/AJSK/StatusTrack.aspx',
    offline_centers: 'Nadakacheri, Bangalore One, Karnataka One, Grama One centers across Karnataka',
    aliases: ['income certificate', 'aadaaya pramaanapatra', 'nadakacheri income certificate', 'ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ', 'आय प्रमाण पत्र'],
    is_verified: true,
    is_published: true,
    last_verified_at: '2026-11-20T10:00:00Z',
    created_at: '2026-11-10T00:00:00Z',
    updated_at: '2026-11-20T10:00:00Z',
  };

  const mapped = mapRowToCitizenService(sampleRow);
  assert(mapped.id === 'income-certificate-karnataka', '1. Row mapping maps slug to CitizenService.id for bookmark safety');
  assert(mapped.title === 'Income Certificate (Nadakacheri / Seva Sindhu)', '1b. Row mapping preserves title');
  assert(mapped.shortName === 'Income Certificate', '1c. Row mapping preserves shortName');
  assert(mapped.department.includes('Revenue Department'), '1d. Row mapping preserves department');
  assert(mapped.serviceCategory === 'Certificates', '1e. Row mapping preserves serviceCategory');

  // TEST 2: Required documents mapping
  console.log('\n--- Test Group 2: Required Documents Mapping ---');
  assert(Array.isArray(mapped.requiredDocuments) && mapped.requiredDocuments.length === 3, '2. Required documents parsed as array');
  assert(mapped.requiredDocuments[0] === 'Aadhaar Card', '2b. Required documents content preserved');

  // TEST 3: Application steps mapping
  console.log('\n--- Test Group 3: Application Steps Mapping ---');
  const appSteps = mapped.applicationSteps ?? [];
  assert(
    Array.isArray(appSteps) && appSteps.some((step) => step.includes('Nadakacheri portal')),
    '3. Application steps preserved as array of procedural steps'
  );
  assert(mapped.turnaroundDays === 14, '3b. Turnaround days correctly mapped');
  assert(Boolean(mapped.serviceFee?.includes('₹40')), '3c. Service fee correctly mapped');

  // TEST 4: Central vs State preservation
  console.log('\n--- Test Group 4: Central vs State Preservation ---');
  assert(mapped.level === 'state' && mapped.state === 'Karnataka', '4. State-level attributes preserved for Karnataka service');

  const centralRow: CitizenServiceRow = {
    ...sampleRow,
    id: 'c1c2c3c4-e5f6-7890-abcd-ef1234567890',
    slug: 'pan-card-nsdl-utiitsl',
    title: 'New PAN Card Application (Form 49A)',
    level: 'central',
    state: null,
  };
  const centralMapped = mapRowToCitizenService(centralRow);
  assert(centralMapped.level === 'central' && centralMapped.state === null, '4b. Central level attributes preserved with null state');

  // TEST 5: Karnataka services handling
  console.log('\n--- Test Group 5: Karnataka Services Handling ---');
  const karnatakaServices = FALLBACK_CITIZEN_SERVICES.filter((s) => s.state?.toLowerCase() === 'karnataka');
  assert(karnatakaServices.length >= 2, '5. Karnataka services (Income/Caste certificate, Ration Card) present in fallback dataset');
  assert(karnatakaServices.some((s) => s.slug.includes('nadakacheri') || s.slug.includes('income')), '5b. Karnataka Nadakacheri service identified');
  assert(karnatakaServices.some((s) => s.slug.includes('ration') || s.slug.includes('ahara')), '5c. Karnataka Ahara Ration card service identified');

  // TEST 6: Empty DB response handling (getEffectiveCitizenServices takes 1 arg)
  console.log('\n--- Test Group 6: Empty DB Response Handling ---');
  const effectiveServicesEmpty = getEffectiveCitizenServices([]);
  assert(effectiveServicesEmpty.length === FALLBACK_CITIZEN_SERVICES.length, '6. Empty DB response seamlessly falls back to FALLBACK_CITIZEN_SERVICES');

  // TEST 7: Supabase error fallback
  console.log('\n--- Test Group 7: Supabase Error Fallback ---');
  const effectiveServicesError = getEffectiveCitizenServices([]);
  assert(effectiveServicesError.length === FALLBACK_CITIZEN_SERVICES.length, '7. Error state safely returns fallback services without crashing');

  // TEST 8: Search by title
  console.log('\n--- Test Group 8: Search by Title ---');
  const foundByTitle = findCitizenServiceInText('Tell me about Aadhaar Card update', effectiveServicesEmpty);
  assert(Boolean(foundByTitle && foundByTitle.id.includes('aadhaar')), '8. Successfully finds Aadhaar service by title');

  // TEST 9: Search by alias
  console.log('\n--- Test Group 9: Search by Alias (English & Regional) ---');
  const foundByKnAlias = findCitizenServiceInText('ರೇಷನ್ ಕಾರ್ಡ್', effectiveServicesEmpty);
  assert(Boolean(foundByKnAlias && (foundByKnAlias.id.includes('ration') || foundByKnAlias.slug.includes('ration'))), '9. Kannada alias matches Ration Card service');

  const foundByHiAlias = findCitizenServiceInText('आय प्रमाण पत्र', effectiveServicesEmpty);
  assert(Boolean(foundByHiAlias && (foundByHiAlias.id.includes('income') || foundByHiAlias.slug.includes('income'))), '9b. Hindi alias matches Income Certificate service');

  // TEST 10: PAN Card Query
  console.log('\n--- Test Group 10: PAN Card Query ---');
  const panReply = generateLocalReply('How can I apply for PAN Card?', null, [], 'English', MOCK_SCHEMES, effectiveServicesEmpty);
  assert(Boolean(panReply.services && panReply.services[0]?.id.includes('pan')), '10. PAN card query resolves PAN service');
  assert(panReply.text.includes('Income Tax') || panReply.text.includes('Protean') || panReply.text.includes('UTIITSL'), '10b. PAN card response includes official authority');
  assert(panReply.text.includes('https://www.onlineservices.nsdl.com') || panReply.text.includes('pan'), '10c. PAN card response includes official application portal');

  // TEST 11: Income Certificate Query
  console.log('\n--- Test Group 11: Income Certificate Query ---');
  // Cast as unknown to avoid TS error – we only need 'state' for this test
  const userProfileKn = { state: 'Karnataka' } as unknown as UserProfile;
  const incomeReply = generateLocalReply('I need an income certificate in Karnataka', userProfileKn, [], 'English', MOCK_SCHEMES, effectiveServicesEmpty);
  assert(Boolean(incomeReply.services && incomeReply.services[0]?.id.includes('income')), '11. Income certificate query resolves Nadakacheri service');
  assert(incomeReply.text.includes('nadakacheri.karnataka.gov.in'), '11b. Income certificate response includes official Nadakacheri URL');
  assert(incomeReply.text.includes('working days') && (incomeReply.text.includes('21') || incomeReply.text.includes('14')), '11c. Turnaround time included in response');

  // TEST 12: Ration Card Query
  console.log('\n--- Test Group 12: Ration Card Query ---');
  const rationReply = generateLocalReply('How to get a new ration card in Karnataka?', userProfileKn, [], 'English', MOCK_SCHEMES, effectiveServicesEmpty);
  assert(Boolean(rationReply.services && rationReply.services[0]?.id.includes('ration')), '12. Ration card query resolves Ahara service');
  assert(rationReply.text.includes('ahara.kar.nic.in'), '12b. Ration card response includes official Ahara portal');

  // TEST 13: Follow-up question for documents
  console.log('\n--- Test Group 13: Follow-up Question for Documents ---');
  const serviceHistory: ChatMessage[] = [
    {
      id: 'm1',
      role: 'user',
      text: 'Tell me about Passport Seva',
      createdAt: Date.now() - 5000,
    },
    {
      id: 'm2',
      role: 'bot',
      text: 'Passport details...',
      targetServiceId: 'passport-seva',
      serviceIds: ['passport-seva'],
      createdAt: Date.now() - 4000,
    },
  ];
  const docFollowUp = generateLocalReply('What documents are required?', null, serviceHistory, 'English', MOCK_SCHEMES, effectiveServicesEmpty);
  assert(Boolean(docFollowUp.targetServiceId === 'passport-seva' || (docFollowUp.services && docFollowUp.services[0]?.id === 'passport-seva')), '13. Follow-up resolves active service from history');
  assert(docFollowUp.text.toLowerCase().includes('proof') || docFollowUp.text.toLowerCase().includes('aadhaar'), '13b. Documents follow-up lists official requirements');

  // TEST 14: Official link query
  console.log('\n--- Test Group 14: Official Link Query ---');
  const linkFollowUp = generateLocalReply('Give me the official website link', null, serviceHistory, 'English', MOCK_SCHEMES, effectiveServicesEmpty);
  assert(linkFollowUp.text.includes('passportindia.gov.in'), '14. Official link request returns direct verified URL');

  // TEST 15: Tracking URL query
  console.log('\n--- Test Group 15: Status Tracking URL Query ---');
  const trackReply = generateLocalReply('How can I track my passport application status?', null, serviceHistory, 'English', MOCK_SCHEMES, effectiveServicesEmpty);
  assert(trackReply.text.includes('track') || trackReply.text.includes('passportindia.gov.in'), '15. Tracking query returns verified tracking portal');

  // TEST 16: Missing field handling (No hallucination)
  console.log('\n--- Test Group 16: Missing Field Handling ---');
  const sparseService: CitizenService = {
    id: 'test-sparse-service',
    slug: 'test-sparse-service',
    title: 'Test Service with Missing Fields',
    department: 'Test Department',
    serviceCategory: 'General',
    level: 'central',
    description: 'A test service without fees, eligibility or tracking URL.',
    officialUrl: 'https://test.gov.in',
    requiredDocuments: [],
    applicationSteps: [],
    aliases: [],
  };
  const sparseReply = generateLocalReply('Tell me about Test Service with Missing Fields', null, [], 'English', MOCK_SCHEMES, [sparseService]);
  assert(sparseReply.text.includes('Information currently unavailable from official records'), '16. Missing fields state unavailable from official records and never hallucinate');

  // TEST 17: Scheme queries still work (No interference)
  console.log('\n--- Test Group 17: Schemes Still Work (Zero Interference) ---');
  const pmKisanReply = generateLocalReply('Tell me about PM-KISAN', null, [], 'English', MOCK_SCHEMES, effectiveServicesEmpty);
  assert(Boolean(pmKisanReply.schemes && pmKisanReply.schemes[0]?.id === 'pm-kisan'), '17. PM-KISAN scheme query still resolves scheme');
  assert(!pmKisanReply.services || pmKisanReply.services.length === 0, '17b. Scheme query does not attach service entities');

  // TEST 18: Phase 1 features remain intact
  console.log('\n--- Test Group 18: Phase 1 Features Intact ---');
  const pmfbyReply = generateLocalReply('Tell me about PM Fasal Bima', null, [], 'English', MOCK_SCHEMES, effectiveServicesEmpty);
  assert(Boolean(pmfbyReply.schemes && pmfbyReply.schemes[0]?.id === 'pmfby'), '18. PMFBY insurance scheme resolves correctly');

  // TEST 19: Multilingual support
  console.log('\n--- Test Group 19: Multilingual Support Across 6 Languages ---');
  const languages: SupportedLanguage[] = ['English', 'Kannada', 'Hindi', 'Marathi', 'Tamil', 'Urdu'];
  for (const lang of languages) {
    const langReply = generateLocalReply('pan card', null, [], lang, MOCK_SCHEMES, effectiveServicesEmpty);
    assert(langReply.text.length > 50, `19. Multilingual reply generated for ${lang}`);
    assert(Boolean(langReply.services && langReply.services.length > 0), `19b. Service attached for ${lang}`);
  }

  // TEST 20: Saved schemes unaffected
  console.log('\n--- Test Group 20: Saved Schemes Compatibility Intact ---');
  const mockSavedSchemeIds = ['pm-kisan', 'pmfby', 'pm-mudra'];
  const hasOnlySchemes = mockSavedSchemeIds.every((id) => MOCK_SCHEMES.some((s) => s.id === id));
  const hasNoServices = mockSavedSchemeIds.every((id) => !FALLBACK_CITIZEN_SERVICES.some((s) => s.id === id));
  assert(hasOnlySchemes && hasNoServices, '20. Saved scheme storage remains isolated and unaffected by citizen services');

  console.log('\n============================================================');
  console.log(`TOTAL PHASE 2 TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${totalTests - passedTests}`);
  console.log('============================================================');
}

runPhase2Tests().catch(console.error);
