import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractForensicEntitiesFromText,
  evaluateSenderAuthenticity,
  buildUrlXRayEntry,
  synthesizeMessageXRayReport,
} from './messageXRayEngine';

test('extractForensicEntitiesFromText accurately extracts 01736-915054, ৳2,000.00, and bare shortlink ln.run/AYQud', () => {
  const entities = extractForensicEntitiesFromText(
    'Your account credited ৳2,000.00!\nWithdraw now: ln.run/AYQud',
    '01736-915054'
  );
  assert.deepEqual(entities.phones, ['01736915054']);
  assert.ok(entities.urls.includes('ln.run/AYQud'));
  assert.ok(entities.amounts.some((a) => a.includes('2,000')));
  assert.equal(entities.senderCandidate, '01736-915054');
});

test('evaluateSenderAuthenticity flags personal Grameenphone SIM sending account-credit SMS as high_risk', () => {
  const sender = evaluateSenderAuthenticity(
    '01736-915054',
    'Your account credited ৳2,000.00! Withdraw now: ln.run/AYQud'
  );
  assert.equal(sender.senderType, 'personal_bd_mobile');
  assert.equal(sender.isOfficialChannel, false);
  assert.equal(sender.normalizedPhone, '01736915054');
  assert.equal(sender.verdictLevel, 'high_risk');
  assert.match(sender.operatorBn, /গ্রামীণফোন/);
});

test('buildUrlXRayEntry marks ln.run/AYQud in credit/withdraw SMS as shortener and DO NOT CLICK', () => {
  const urlEntry = buildUrlXRayEntry({
    rawUrl: 'ln.run/AYQud',
    finalUrl: 'https://jeet-bonus-bd.xyz/withdraw',
    redirectChain: ['https://ln.run/AYQud', 'https://jeet-bonus-bd.xyz/withdraw'],
    dnsResolved: true,
    hasHttps: true,
    httpStatus: 200,
    pageTitle: 'Claim 2000 BDT Bonus Withdraw',
    isApkDownload: false,
    messageContextText: 'Your account credited ৳2,000.00! Withdraw now: ln.run/AYQud',
  });
  assert.equal(urlEntry.isShortener, true);
  assert.equal(urlEntry.clickSafety, 'do_not_click');
  assert.equal(urlEntry.verdict, 'scam');
  assert.ok(urlEntry.riskScore >= 85);
  assert.equal(urlEntry.finalHostname, 'jeet-bonus-bd.xyz');
});

test('synthesizeMessageXRayReport produces high-accuracy scam verdict for real screenshot payload', () => {
  const urlEntry = buildUrlXRayEntry({
    rawUrl: 'ln.run/AYQud',
    finalUrl: 'https://ln.run/AYQud',
    redirectChain: ['https://ln.run/AYQud'],
    dnsResolved: true,
    hasHttps: true,
    httpStatus: 200,
    pageTitle: null,
    isApkDownload: false,
    messageContextText: 'Your account credited ৳2,000.00! Withdraw now: ln.run/AYQud',
  });

  const report = synthesizeMessageXRayReport({
    detectedChannelBn: 'Android Messages (SMS নোটিফিকেশন)',
    timestampText: '3 minutes ago',
    extractedText: 'Your account credited ৳2,000.00! Withdraw now: ln.run/AYQud',
    senderRaw: '01736-915054',
    urlReports: [urlEntry],
    amounts: ['৳2,000.00'],
    communityReportCount: 0,
  });

  assert.equal(report.overallVerdict, 'scam');
  assert.equal(report.clickAdviceVerdict, 'do_not_click');
  assert.ok(report.overallRiskScore >= 85);
  assert.equal(report.offerReport.isAuthenticOffer, false);
  assert.equal(report.senderReport.isOfficialChannel, false);
});
