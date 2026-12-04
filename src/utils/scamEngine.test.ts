import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeInputWithPatterns,
  sanitizeAiVerdict,
  normalizeIdentifier,
  hashIdentifier,
  maskIdentifier,
  maskIdentifierDisplay,
  evaluateInvestmentDueDiligence,
  evaluateFbPageSignals,
  aggregateCheckRiskDistribution,
  evaluateSectorVerification,
  generatePoliceGdDraft,
  verifyNgoWithMraGuidelines,
  analyzeEmailForensics,
  toTenPointRiskScore,
  evaluateEcommerceDeliveryRisk,
  inspectTelecomNumberMetadata,
  evaluateCallerRiskSummary,
  MANDATORY_DISCLAIMER,
} from './scamEngine';

test('PRD Rule 1 & 6: sanitizeAiVerdict clamps risk_score to [5, 98], removes 100% claims, and enforces disclaimer', () => {
  const resultHigh = sanitizeAiVerdict({
    verdict: 'scam',
    risk_score: 100,
    short_summary: 'এটি ১০০% স্ক্যাম এবং এই ব্যক্তি একজন স্ক্যামার।',
  });
  assert.equal(resultHigh.risk_score, 98);
  assert.ok(!resultHigh.short_summary.includes('১০০% স্ক্যাম'));
  assert.ok(!resultHigh.short_summary.includes('এই ব্যক্তি একজন স্ক্যামার'));
  assert.equal(resultHigh.disclaimer, MANDATORY_DISCLAIMER);

  const resultLow = sanitizeAiVerdict({
    verdict: 'low_risk',
    risk_score: 0,
    short_summary: 'এটি ১০০% নিরাপদ।',
  });
  assert.equal(resultLow.risk_score, 5);
  assert.ok(!resultLow.short_summary.includes('১০০% নিরাপদ'));
});

test('PRD Rule 2: Short ambiguous input returns unclear verdict and needs_more_info', () => {
  const res = analyzeInputWithPatterns('হ্যালো');
  assert.equal(res.verdict, 'unclear');
  assert.ok(res.needs_more_info.length > 0);
});

test('M1 Pattern Engine catches bKash OTP/PIN phishing and AnyDesk scams with high risk score', () => {
  const bkashRes = analyzeInputWithPatterns(
    'আপনার বিকাশ একাউন্ট ব্লক হয়েছে। সচল করতে ওটিপি (OTP) ও পিন নম্বর দিন: http://bkash-verify.xyz'
  );
  assert.equal(bkashRes.verdict, 'scam');
  assert.ok(bkashRes.risk_score >= 75);
  assert.ok(bkashRes.matched_patterns.length >= 2);

  const anydeskRes = analyzeInputWithPatterns(
    'লোন পেতে ফোনে AnyDesk ডাউনলোড করে ৯ সংখ্যার কোড দিন এবং প্রসেসিং ফি জমা দিন।'
  );
  assert.equal(anydeskRes.verdict, 'scam');
  assert.ok(anydeskRes.risk_score >= 75);
});

test('Pattern Engine catches fake NGO microcredit, fake Insurance bonus, and fake Probashi Visa scams', () => {
  const ngoRes = analyzeInputWithPatterns(
    'এনজিও থেকে ২ লক্ষ টাকা ক্ষুদ্রঋণ পেতে এখনই বিকাশে ২০,০০০ টাকা অগ্রিম সঞ্চয় জামানত ও সদস্য ফরম ফি জমা দিন।'
  );
  assert.equal(ngoRes.verdict, 'scam');
  assert.ok(ngoRes.risk_score >= 75);

  const insRes = analyzeInputWithPatterns(
    'আপনার লাইফ ইন্স্যুরেন্স পলিসির মেয়াদপূর্তি বোনাস ও ৩ বছরে দ্বিগুণ টাকা পেতে ৪,৫০০ টাকা প্রসেসিং ফি এখনই জমা দিন।'
  );
  assert.equal(insRes.verdict, 'scam');
  assert.ok(insRes.risk_score >= 75);

  const visaRes = analyzeInputWithPatterns(
    'সৌদি ফ্রি ভিসা রেডি, বিএমইটি ছাড়া ট্যুরিস্ট ভিসায় কাজ! এখনই মেডিকেল বাবদ বিকাশে টাকা পাঠান।'
  );
  assert.equal(visaRes.verdict, 'scam');
  assert.ok(visaRes.risk_score >= 70);
});

test('Identifier normalization, SHA-256 hashing, and PII masking work accurately for BD phones, URLs, and crypto wallets', async () => {
  assert.equal(normalizeIdentifier('phone', '+880 1711-223344'), '01711223344');
  assert.equal(normalizeIdentifier('phone', '1711223344'), '01711223344');
  assert.equal(maskIdentifier('phone', '+8801711223344'), '017••••••44');
  assert.equal(
    normalizeIdentifier('facebook_page', 'https://www.facebook.com/FakeShopBD/?ref=123'),
    'facebook.com/fakeshopbd'
  );
  assert.equal(maskIdentifier('wallet', 'TQrY8899ScamWalletTRX991122'), 'TQrY•••122');
  assert.equal(maskIdentifierDisplay('+8801711223344', 'phone'), '017••••••44');

  const shaHash = await hashIdentifier('phone', '+880 1711-223344');
  assert.equal(shaHash.length, 64);
  assert.match(shaHash, /^[a-f0-9]{64}$/);
  const shaHashSame = await hashIdentifier('phone', '01711223344');
  assert.equal(shaHash, shaHashSame);
});

test('M2 Investment Due-Diligence flags guaranteed high monthly return and stamp paper claims', () => {
  const highRisk = evaluateInvestmentDueDiligence({
    promisedMonthlyReturnPct: 15,
    isGuaranteedClaim: true,
    isUrgentPressure: true,
    demandsCashOrPersonalMfs: true,
    noPrincipalReturnClause: true,
    verifiedRjsc: false,
    verifiedBsecOrBb: false,
    checkedBankStatement: false,
    calledPastInvestors: false,
  });
  assert.equal(highRisk.level, 'high');
  assert.ok(highRisk.riskScore >= 80);
  assert.ok(highRisk.warnings.length >= 4);
  assert.ok(highRisk.nextSteps.length === 4);
});

test('M3 Facebook Page signal evaluator computes Red/Yellow/Green warning levels accurately', () => {
  const redSignal = evaluateFbPageSignals({
    pageAgeMonths: 1,
    nameChangeCount: 3,
    adminsOutsideBdOrHidden: true,
    demandsFullAdvancePayment: true,
    hasMismatchReviews: true,
    reportDbMatchCount: 2,
  });
  assert.equal(redSignal.level, 'red');
  assert.ok(redSignal.score >= 75);

  const greenSignal = evaluateFbPageSignals({
    pageAgeMonths: 36,
    nameChangeCount: 0,
    adminsOutsideBdOrHidden: false,
    demandsFullAdvancePayment: false,
    hasMismatchReviews: false,
    reportDbMatchCount: 0,
  });
  assert.equal(greenSignal.level, 'green');
});

test('aggregateCheckRiskDistribution groups past check risk scores into 4 Bengali buckets accurately', () => {
  const dist = aggregateCheckRiskDistribution([
    { mode: 'message', verdict: 'low_risk', riskScore: 15 },
    { mode: 'seller', verdict: 'unclear', riskScore: 40 },
    { mode: 'investment', verdict: 'suspicious', riskScore: 68 },
    { mode: 'message', verdict: 'scam', riskScore: 92 },
    { mode: 'contract', verdict: 'scam', riskScore: 85 },
  ]);
  assert.equal(dist.totalChecks, 5);
  assert.equal(dist.avgRiskScore, 60);
  assert.equal(dist.highRiskCount, 2);
  assert.equal(dist.suspiciousCount, 1);
  assert.equal(dist.lowRiskCount, 1);
  assert.deepEqual(
    dist.buckets.map((b) => b.count),
    [1, 1, 1, 2]
  );
});

test('evaluateSectorVerification and generatePoliceGdDraft work accurately for NGO, Insurance, and GD generation', () => {
  const ngoCheck = evaluateSectorVerification(
    'ngo',
    {
      ngo_demands_advance_savings: true,
      ngo_online_only_no_branch: true,
      ngo_unrealistic_low_interest: true,
    },
    ''
  );
  assert.equal(ngoCheck.level, 'high');
  assert.ok(ngoCheck.riskScore >= 85);
  assert.equal(ngoCheck.officialPortalUrl, 'https://mra.gov.bd');

  const insCheck = evaluateSectorVerification(
    'insurance',
    {
      ins_verified_idra: true,
    },
    'IDRA-REG-101'
  );
  assert.equal(insCheck.level, 'low');

  const gdText = generatePoliceGdDraft({
    victimName: 'কামরুল হাসান',
    victimPhone: '01711000000',
    policeStation: 'তেজগাঁও',
    district: 'ঢাকা',
    scamTypeBn: 'ভুয়া এনজিও ঋণ প্রতারণা',
    incidentDate: '2026-11-01',
    scammerIdentifier: '01755223344',
    amountBdt: '২০,০০০',
    transactionId: 'BKS9988',
    extraDetails: 'বিকাশে সঞ্চয় নিয়ে ফোন বন্ধ।',
  });
  assert.ok(gdText.includes('তেজগাঁও থানা, ঢাকা'));
  assert.ok(gdText.includes('কামরুল হাসান'));
  assert.ok(gdText.includes('BKS9988'));
});

test('verifyNgoWithMraGuidelines validates MRA certificate format, detects NGO impersonation scams, and cross-references community warnings', () => {
  // 1. Valid MRA format + known NGO + no advance money or community warnings
  const validNgo = verifyNgoWithMraGuidelines({
    ngoName: 'ব্র্যাক (BRAC)',
    registrationNumber: '00002-00064-00018',
    demandsAdvanceMobileMoney: false,
    onlineOnlyNoBranch: false,
    communityWarningCount: 0,
  });
  assert.equal(validNgo.status, 'mra_compliant_verify_branch');
  assert.equal(validNgo.mraLicenseFormatValid, true);
  assert.ok(validNgo.riskScore <= 30);

  // 2. Known NGO name used by scammer demanding advance bKash savings (Impersonation Alert)
  const impersonationScam = verifyNgoWithMraGuidelines({
    ngoName: 'ASA আশা',
    registrationNumber: '00043-00238-00015',
    demandsAdvanceMobileMoney: true,
    onlineOnlyNoBranch: true,
    communityWarningCount: 2,
  });
  assert.equal(impersonationScam.status, 'impersonation_or_high_risk');
  assert.ok(impersonationScam.cloningAlertBn !== null);
  assert.ok(impersonationScam.riskScore >= 80);
  assert.equal(impersonationScam.communityWarningCount, 2);
});

test('analyzeEmailForensics evaluates Gmail corporate mismatch, platform footprint, and OAuth verified age', () => {
  // 1. Free Gmail claiming to be a registered company with trailing digits
  const suspiciousGmail = analyzeEmailForensics({
    email: 'agro.invest.ltd998822@gmail.com',
    claimsRegisteredCompany: true,
    mxRecords: ['5 gmail-smtp-in.l.google.com.'],
    hasSpf: true,
    hasDmarc: true,
    gravatarActive: false,
    githubUsername: null,
    communityReportCount: 0,
  });
  assert.equal(suspiciousGmail.isValidEmail, true);
  assert.equal(suspiciousGmail.isFreeMailProvider, true);
  assert.equal(suspiciousGmail.verdict, 'suspicious');
  assert.ok(suspiciousGmail.redFlagsBn.length >= 2);
  assert.equal(suspiciousGmail.platformChecks.length, 7);

  // 2. OAuth verified account age calculation
  const twoYearsAgoIso = new Date(Date.now() - 740 * 24 * 60 * 60 * 1000).toISOString();
  const verifiedAccount = analyzeEmailForensics({
    email: 'founder@verified-company.com.bd',
    claimsRegisteredCompany: true,
    mxRecords: ['1 aspmx.l.google.com.'],
    hasSpf: true,
    hasDmarc: true,
    hasLiveWebsiteDns: true,
    gravatarActive: true,
    githubUsername: 'verified-founder',
    communityReportCount: 0,
    verifiedCreationIso: twoYearsAgoIso,
    verifiedProviderIds: ['google.com'],
  });
  assert.equal(verifiedAccount.ageStatus, 'oauth_verified');
  assert.ok((verifiedAccount.exactAgeDays ?? 0) >= 739);
  assert.equal(verifiedAccount.verdict, 'low_risk');
  assert.equal(verifiedAccount.platformChecks.length, 8);
});

test('toTenPointRiskScore and investment contract analyzer output bounded 1-10 risk_score_10 and scrubbed Bengali justification_bn', () => {
  assert.equal(toTenPointRiskScore(0), 1);
  assert.equal(toTenPointRiskScore(98), 10);
  assert.equal(toTenPointRiskScore(50, 14), 10);
  assert.equal(toTenPointRiskScore(50, 0), 1);

  const contractRes = analyzeInputWithPatterns(
    'বিনিয়োগ চুক্তিপত্র: ৩০০ টাকার নন-জুডিশিয়াল স্ট্যাম্পে চুক্তি। মাসিক ১২% নিশ্চিত লাভ। তবে মূল টাকা ফেরত চাইতে পারবেন না এবং কোনো আদালতের আশ্রয় নেওয়া যাবে না। বিকাশে বুকিং দিন।'
  );
  assert.equal(contractRes.verdict, 'scam');
  assert.ok(contractRes.risk_score_10 >= 8 && contractRes.risk_score_10 <= 10);
  assert.ok(contractRes.justification_bn.length > 20);
  assert.ok(contractRes.matched_patterns.some((p) => p.includes('একতরফা ও ঝুঁকিপূর্ণ বিনিয়োগ চুক্তির শর্ত')));

  const scrubbed = sanitizeAiVerdict({
    verdict: 'scam',
    risk_score: 95,
    risk_score_10: 10,
    short_summary: 'অত্যন্ত ঝুঁকিপূর্ণ চুক্তি।',
    justification_bn: 'এটি ১০০% স্ক্যাম এবং এই ব্যক্তি একজন স্ক্যামার।',
  });
  assert.equal(scrubbed.risk_score_10, 10);
  assert.ok(!scrubbed.justification_bn.includes('১০০% স্ক্যাম'));
  assert.ok(!scrubbed.justification_bn.includes('একজন স্ক্যামার'));
});

test('evaluateEcommerceDeliveryRisk scores food/clothing delivery risks and live company reports accurately', () => {
  const highRiskFood = evaluateEcommerceDeliveryRisk({
    companyName: 'খাঁটি মধু ও অর্গানিক শপ',
    contactOrUrl: 'https://fake-food-bd.xyz',
    productCategory: 'food',
    demandsAdvancePayment: true,
    allowsOpenBoxInspection: false,
    hasDbidOrTradeLicense: false,
    hasFoodSafetyOrBsti: false,
    hasClearReturnPolicy: false,
    unrealisticDiscount: true,
    matchedReportsCount: 2,
    liveWebsiteResolved: false,
    liveWebsiteHasHttps: false,
  });
  assert.equal(highRiskFood.verdict, 'scam');
  assert.ok(highRiskFood.riskScore10 >= 8);
  assert.ok(highRiskFood.officialPortals.some((p) => p.code === 'BSTI'));
  assert.ok(highRiskFood.officialPortals.some((p) => p.code === 'DBID'));

  const lowRiskClothing = evaluateEcommerceDeliveryRisk({
    companyName: 'ঢাকা ফ্যাশন হাউস',
    contactOrUrl: 'https://dhakafashion.com.bd',
    productCategory: 'clothing',
    demandsAdvancePayment: false,
    allowsOpenBoxInspection: true,
    hasDbidOrTradeLicense: true,
    hasFoodSafetyOrBsti: false,
    hasClearReturnPolicy: true,
    unrealisticDiscount: false,
    matchedReportsCount: 0,
    liveWebsiteResolved: true,
    liveWebsiteHasHttps: true,
  });
  assert.equal(lowRiskClothing.verdict, 'low_risk');
  assert.ok(lowRiskClothing.riskScore10 <= 3);
});

test('analyzeEmailForensics classifies real gambling/adult exposed sites and preserves privacy boundary for backup phone', () => {
  const reportWithExposedSites = analyzeEmailForensics({
    email: 'partner.test@gmail.com',
    claimsRegisteredCompany: true,
    mxRecords: ['5 gmail-smtp-in.l.google.com.'],
    hasSpf: true,
    hasDmarc: true,
    breachLookupStatus: 'found',
    exposedSites: [
      {
        name: 'BettingCasinoLive',
        domain: 'bettingcasinolive.com',
        industry: 'Gambling',
        year: '2024',
        dataTypes: 'Email addresses;Phone numbers',
      },
      {
        name: 'Trello',
        domain: 'trello.com',
        industry: 'Tech',
        year: '2023',
        dataTypes: 'Email addresses',
      },
    ],
  });
  assert.equal(reportWithExposedSites.breachLookupStatus, 'found');
  assert.equal(reportWithExposedSites.exposedSites.length, 2);
  assert.equal(reportWithExposedSites.exposedSites[0].riskTag, 'gambling_casino');
  assert.equal(reportWithExposedSites.unethicalSiteCount, 1);
  assert.equal(reportWithExposedSites.backupPhoneStatus, 'exposed_in_breach_meta');
  assert.equal(reportWithExposedSites.verdict, 'scam');

  const cleanNotFound = analyzeEmailForensics({
    email: 'founder@company.com.bd',
    claimsRegisteredCompany: true,
    mxRecords: ['1 aspmx.l.google.com.'],
    hasSpf: true,
    hasDmarc: true,
    hasLiveWebsiteDns: true,
    breachLookupStatus: 'not_found',
    exposedSites: [],
  });
  assert.equal(cleanNotFound.exposedSites.length, 0);
  assert.equal(cleanNotFound.unethicalSiteCount, 0);
  assert.equal(cleanNotFound.backupPhoneStatus, 'private_consent_required');
});

test('inspectTelecomNumberMetadata and evaluateCallerRiskSummary handle BD operators and real caller tags without NID fabrication', () => {
  const gpMeta = inspectTelecomNumberMetadata('+8801711-223344');
  assert.equal(gpMeta.isValid, true);
  assert.equal(gpMeta.normalizedLocal, '01711223344');
  assert.ok(gpMeta.operatorBn.includes('গ্রামীণফোন'));

  const iptspMeta = inspectTelecomNumberMetadata('09612345678');
  assert.equal(iptspMeta.isValid, true);
  assert.ok(iptspMeta.operatorBn.includes('096'));

  const scamCaller = evaluateCallerRiskSummary({
    phoneMetadata: gpMeta,
    communityTag: null,
    reportCount: 3,
  });
  assert.equal(scamCaller.verdict, 'scam');
  assert.ok(scamCaller.riskScore10 >= 8);
  assert.equal(scamCaller.hasRegisteredCallerName, false);
  assert.ok(scamCaller.nidPrivacyNoticeBn.includes('BTRC'));

  const businessCaller = evaluateCallerRiskSummary({
    phoneMetadata: gpMeta,
    communityTag: {
      callerName: 'সবুজ অর্গানিক ডেলিভারি হাব',
      tagType: 'business',
      businessNote: 'DBID verified delivery desk',
    },
    reportCount: 0,
  });
  assert.equal(businessCaller.verdict, 'low_risk');
  assert.equal(businessCaller.hasRegisteredCallerName, true);
  assert.equal(businessCaller.resolvedDisplayNameBn, 'সবুজ অর্গানিক ডেলিভারি হাব');
});

test('bKash Scammer Shield analyzer, typologies, recovery plans, and complaint drafts work accurately', async () => {
  const mod = await import('./scamEngine');
  assert.ok(mod.BKASH_SCAM_TYPOLOGIES.length >= 8);
  assert.ok(mod.BKASH_OFFICIAL_CHANNELS.some((c) => c.contact.includes('16247')));
  assert.ok(mod.BKASH_RECOVERY_PLANS.some((p) => p.id === 'pin_otp_leaked'));

  // 1. Fake SMS coming from personal mobile number claiming wrong send money
  const spoofedSms = mod.analyzeBkashSmsAndSender({
    senderId: '01844556677',
    trxId: '12345',
    messageText: 'Cash In Tk 5,000.00 successful. ভাই ভুল করে আপনার নম্বরে টাকা চলে গেছে, মা হাসপাতালে অসুস্থ দ্রুত ফেরত দিন।',
  });
  assert.equal(spoofedSms.senderStatus, 'personal_spoof');
  assert.equal(spoofedSms.trxIdStatus, 'invalid_or_fake');
  assert.equal(spoofedSms.verdict, 'scam');
  assert.ok(spoofedSms.riskScore >= 85);

  // 2. Official sender but phishing/OTP demand inside message
  const otpPhish = mod.analyzeBkashSmsAndSender({
    senderId: 'bKash',
    trxId: 'BKH9A23K1M',
    messageText: 'আপনার একাউন্ট ব্লক করা হয়েছে। সচল করতে ৬ সংখ্যার OTP কোড ও PIN দিন।',
  });
  assert.equal(otpPhish.senderStatus, 'official');
  assert.equal(otpPhish.trxIdStatus, 'valid_format');
  assert.equal(otpPhish.verdict, 'scam');

  // 3. Official clean transaction SMS
  const normalSms = mod.analyzeBkashSmsAndSender({
    senderId: 'bKash',
    trxId: 'BKH9A23K1M',
    messageText: 'You have received Tk 1,500.00 from 01711223344. Fee Tk 0.00.',
  });
  assert.equal(normalSms.senderStatus, 'official');
  assert.equal(normalSms.verdict, 'low_risk');

  // 4. GD & Bank Complaint Generator
  const drafts = mod.generateBkashFraudGdAndComplaint({
    victimName: 'তানভীর আহমেদ',
    victimBkashNumber: '01711001122',
    scammerNumber: '01844556677',
    transactionId: 'BKH9A23K1M',
    amountBdt: '5000',
    incidentDate: '2026-11-14',
    scamSubtypeBn: 'ভুয়া কাস্টমার কেয়ার OTP প্রতারণা',
    bkashRefId: 'BK-REF-9911',
    policeStation: 'ধানমন্ডি',
    district: 'ঢাকা',
  });
  assert.ok(drafts.policeGdDraftBn.includes('BKH9A23K1M'));
  assert.ok(drafts.policeGdDraftBn.includes('BK-REF-9911'));
  assert.ok(drafts.bkashBankComplaintEmailBn.includes('support@bkash.com'));
  assert.ok(drafts.bkashBankComplaintEmailBn.includes('bb.cipc@bb.org.bd'));
});

test('validateAndFormatBkashQuickReport validates phone and TrxID reports accurately', async () => {
  const mod = await import('./scamEngine');

  const validPhone = mod.validateAndFormatBkashQuickReport({
    reportType: 'phone',
    identifier: '+880 1711-223344',
    secondaryRef: 'BKH9A23K1M',
    scamSubtypeBn: 'ভুয়া কাস্টমার কেয়ার (PIN/OTP চুরি)',
    amountBdt: '5000',
    description: 'এই নম্বর থেকে বিকাশ অফিসের নাম করে ফোন দিয়ে আমার ৬ সংখ্যার ওটিপি কোড চেয়েছিল।',
  });
  assert.equal(validPhone.ok, true);
  if (validPhone.ok) {
    assert.equal(validPhone.identifierType, 'phone');
    assert.equal(validPhone.normalizedIdentifier, '01711223344');
    assert.equal(validPhone.maskedDisplay, '017••••••44');
    assert.ok(validPhone.formattedDescription.includes('BKH9A23K1M'));
    assert.ok(validPhone.formattedDescription.length >= 30);
  }

  const validTrx = mod.validateAndFormatBkashQuickReport({
    reportType: 'trxid',
    identifier: 'bkh8a92k1m',
    secondaryRef: '01844556677',
    scamSubtypeBn: 'ভুয়া "ভুল করে টাকা গেছে" SMS প্রতারণা',
    description: 'এই ভুয়া ট্রানজেকশন আইডি দেখিয়ে প্রতারক বলেছে ভুল করে ৫০০০ টাকা পাঠিয়েছে এবং ফেরত চেয়েছে।',
  });
  assert.equal(validTrx.ok, true);
  if (validTrx.ok) {
    assert.equal(validTrx.identifierType, 'other');
    assert.equal(validTrx.normalizedIdentifier, 'TRX:BKH8A92K1M');
    assert.equal(validTrx.maskedDisplay, 'TrxID: BKH8•••K1M');
  }

  const badPhone = mod.validateAndFormatBkashQuickReport({
    reportType: 'phone',
    identifier: '12345',
    scamSubtypeBn: 'ভুয়া কাস্টমার কেয়ার',
    description: 'পর্যাপ্ত দীর্ঘ বিবরণ যা ৩০ অক্ষরের বেশি হবে প্রতারণার ঘটনা সম্পর্কে।',
  });
  assert.equal(badPhone.ok, false);

  const shortDesc = mod.validateAndFormatBkashQuickReport({
    reportType: 'trxid',
    identifier: 'BKH8A92K1M',
    scamSubtypeBn: 'ভুয়া SMS',
    description: 'খুব ছোট',
  });
  assert.equal(shortDesc.ok, false);
});

test('Beyond-Truecaller evaluateCallerRiskSummary distinguishes Scammer vs Spammer vs Verified Business with crowd votes', () => {
  const meta = inspectTelecomNumberMetadata('01811223344');

  // 1. Confirmed High-Risk Scammer (reports + scammer votes => AUTO_REJECT)
  const highRiskScammer = evaluateCallerRiskSummary({
    phoneMetadata: meta,
    communityTag: null,
    reportCount: 2,
    communityVotes: { scammer: 4, spammer: 1, safe: 0 },
    crowdSuggestedNameBn: 'ভুয়া বিকাশ কাস্টমার কেয়ার',
  });
  assert.equal(highRiskScammer.callerClass, 'HIGH_RISK_SCAMMER');
  assert.equal(highRiskScammer.recommendedAction, 'AUTO_REJECT');
  assert.ok(highRiskScammer.confidencePct >= 85);
  assert.ok(highRiskScammer.resolvedDisplayNameBn.includes('ভুয়া বিকাশ কাস্টমার কেয়ার'));

  // 2. Likely Spammer (spammer votes => SILENCE_AND_WARN)
  const likelySpammer = evaluateCallerRiskSummary({
    phoneMetadata: meta,
    communityTag: null,
    reportCount: 0,
    communityVotes: { scammer: 0, spammer: 3, safe: 0 },
  });
  assert.equal(likelySpammer.callerClass, 'LIKELY_SPAMMER');
  assert.equal(likelySpammer.recommendedAction, 'SILENCE_AND_WARN');
  assert.equal(likelySpammer.verdict, 'scam');

  // 3. Verified Business
  const verifiedBiz = evaluateCallerRiskSummary({
    phoneMetadata: meta,
    communityTag: { callerName: 'পাঠাও কুরিয়ার ডেস্ক', tagType: 'service' },
    reportCount: 0,
    communityVotes: { scammer: 0, spammer: 0, safe: 5 },
  });
  assert.equal(verifiedBiz.callerClass, 'VERIFIED_BUSINESS');
  assert.equal(verifiedBiz.recommendedAction, 'ALLOW_VERIFIED');
  assert.equal(verifiedBiz.verdict, 'low_risk');
});

test('SSRF guards block private/loopback/metadata hosts and analyzeSuspiciousUrl flags phishing links accurately', async () => {
  const mod = await import('./scamEngine');

  // SSRF checks
  assert.equal(mod.isBlockedSsrfHost('localhost'), true);
  assert.equal(mod.isBlockedSsrfHost('127.0.0.1'), true);
  assert.equal(mod.isBlockedSsrfHost('169.254.169.254'), true);
  assert.equal(mod.isBlockedSsrfHost('metadata.google.internal'), true);
  assert.equal(mod.isBlockedSsrfHost('10.0.0.5'), true);
  assert.equal(mod.isBlockedSsrfHost('192.168.1.10'), true);
  assert.equal(mod.isPrivateOrReservedIp('::1'), true);
  assert.equal(mod.isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(mod.isBlockedSsrfHost('bkash.com'), false);
  assert.equal(mod.isPrivateOrReservedIp('8.8.8.8'), false);

  // Phishing URL analyzer
  const fakeBkash = mod.analyzeSuspiciousUrl({
    rawUrl: 'http://bkash-eid-bonus.xyz/claim',
    hasHttps: false,
    dnsResolved: true,
  });
  assert.equal(fakeBkash.isValidUrl, true);
  assert.equal(fakeBkash.verdict, 'scam');
  assert.ok(fakeBkash.riskScore >= 80);
  assert.ok(fakeBkash.flagsBn.some((f) => f.includes('বিকাশ')));

  const officialBkash = mod.analyzeSuspiciousUrl({
    rawUrl: 'https://www.bkash.com/en/products-services',
    hasHttps: true,
    dnsResolved: true,
  });
  assert.equal(officialBkash.isValidUrl, true);
  assert.equal(officialBkash.verdict, 'low_risk');
});



