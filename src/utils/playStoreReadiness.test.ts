import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAndroidAssetLinksJson,
  normalizePackageName,
  parseSha256Fingerprints,
  renderPublicPrivacyPolicyHtml,
} from './playStoreReadiness';

test('parseSha256Fingerprints normalizes colon and raw 64-hex SHA-256 values and drops invalid entries', () => {
  const validColon =
    '14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5';
  const validRaw64 = 'a'.repeat(64);
  const parsed = parseSha256Fingerprints(`${validColon.toLowerCase()}, invalid-hash, ${validRaw64}`);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0], validColon);
  assert.equal(parsed[1], Array(32).fill('AA').join(':'));
});

test('buildAndroidAssetLinksJson returns valid TWA assetlinks structure with safe fallback package name', () => {
  const payload = buildAndroidAssetLinksJson({
    packageName: 'bad package!',
    sha256FingerprintsRaw:
      '14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5',
  });
  assert.equal(payload.length, 1);
  assert.deepEqual(payload[0].relation, ['delegate_permission/common.handle_all_urls']);
  assert.equal(payload[0].target.namespace, 'android_app');
  assert.equal(payload[0].target.package_name, 'com.scamcheckbd.app');
  assert.equal(payload[0].target.sha256_cert_fingerprints.length, 1);
  assert.equal(normalizePackageName('com.custom.scamcheck'), 'com.custom.scamcheck');
});

test('renderPublicPrivacyPolicyHtml renders bilingual Play Store compliant policy and escapes untrusted input', () => {
  const html = renderPublicPrivacyPolicyHtml({
    appOrigin: 'https://example.com/<script>alert(1)</script>',
    contactEmail: 'owner@example.com',
  });
  assert.ok(html.includes('গোপনীয়তা নীতি (Privacy Policy)'));
  assert.ok(html.includes('Account &amp; Data Deletion'));
  assert.ok(html.includes('owner@example.com'));
  assert.equal(html.includes('<script>alert(1)</script>'), false);
});
