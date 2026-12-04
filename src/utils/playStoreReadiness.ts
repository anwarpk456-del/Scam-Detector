export interface AssetLinksEntry {
  relation: string[];
  target: {
    namespace: 'android_app';
    package_name: string;
    sha256_cert_fingerprints: string[];
  };
}

const DEFAULT_PACKAGE_NAME = 'com.scamcheckbd.app';
const VALID_PACKAGE_REGEX = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
const VALID_SHA256_COLON_REGEX = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

export function normalizePackageName(raw?: string | null): string {
  const clean = String(raw || '').trim();
  return VALID_PACKAGE_REGEX.test(clean) ? clean : DEFAULT_PACKAGE_NAME;
}

export function parseSha256Fingerprints(raw?: string | null): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const tokens = raw
    .split(/[\s,;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const normalized: string[] = [];
  for (const token of tokens) {
    if (VALID_SHA256_COLON_REGEX.test(token)) {
      if (!normalized.includes(token)) normalized.push(token);
      continue;
    }
    // Accept raw 64-hex fingerprint without colons and normalize it
    if (/^[0-9A-F]{64}$/.test(token)) {
      const formatted = token.match(/.{2}/g)!.join(':');
      if (!normalized.includes(formatted)) normalized.push(formatted);
    }
  }
  return normalized;
}

export function buildAndroidAssetLinksJson(options?: {
  packageName?: string | null;
  sha256FingerprintsRaw?: string | null;
}): AssetLinksEntry[] {
  const packageName = normalizePackageName(options?.packageName);
  const fingerprints = parseSha256Fingerprints(options?.sha256FingerprintsRaw);

  return [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: packageName,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ];
}

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderPublicPrivacyPolicyHtml(options?: {
  appOrigin?: string;
  contactEmail?: string;
}): string {
  const safeOrigin = escapeHtml(options?.appOrigin || 'https://scamcheck.app');
  const safeEmail = escapeHtml(options?.contactEmail || 'support@scamcheckbd.app');

  return `<!doctype html>
<html lang="bn">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>গোপনীয়তা নীতি (Privacy Policy) — স্ক্যাম চেক (Scam Check)</title>
    <style>
      :root { color-scheme: dark light; }
      body {
        margin: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hind Siliguri", sans-serif;
        background: #060A13;
        color: #E2E8F0;
        line-height: 1.7;
      }
      .wrap {
        max-width: 820px;
        margin: 0 auto;
        padding: 32px 20px 64px;
      }
      .badge {
        display: inline-block;
        padding: 4px 12px;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.14);
        border: 1px solid rgba(16, 185, 129, 0.35);
        color: #34D399;
        font-size: 12px;
        font-weight: 700;
      }
      h1 { font-size: 28px; color: #FFFFFF; margin: 14px 0 6px; }
      h2 { font-size: 18px; color: #F8FAFC; margin: 28px 0 10px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 6px; }
      .card {
        background: rgba(15, 23, 42, 0.85);
        border: 1px solid rgba(255, 255, 255, 0.09);
        border-radius: 16px;
        padding: 20px 22px;
        margin-top: 16px;
      }
      ul { padding-left: 20px; margin: 8px 0; }
      li { margin-bottom: 6px; }
      a { color: #38BDF8; text-decoration: none; }
      a:hover { text-decoration: underline; }
      .muted { color: #94A3B8; font-size: 13px; }
      .back {
        display: inline-block;
        margin-top: 24px;
        padding: 10px 18px;
        border-radius: 10px;
        background: #10B981;
        color: #022C22;
        font-weight: 700;
        font-size: 14px;
      }
    </style>
  </head>
  <body>
    <main class="wrap">
      <span class="badge">Scam Check — Official Privacy Policy &amp; Data Safety</span>
      <h1>গোপনীয়তা নীতি (Privacy Policy)</h1>
      <p class="muted">অ্যাপের নাম: স্ক্যাম চেক (Scam Check — Live Shield 2.0) · ওয়েবসাইট: ${safeOrigin}</p>

      <div class="card">
        <h2>১. আমরা কী তথ্য সংগ্রহ করি (Data We Collect)</h2>
        <ul>
          <li><strong>অ্যাকাউন্ট তথ্য:</strong> সাইন-আপ ও লগইনের জন্য আপনার নাম, ইমেইল ঠিকানা, ১১ ডিজিটের মোবাইল নম্বর এবং এনক্রিপ্টেড (salted scrypt hash) পাসওয়ার্ড অথবা Google Sign-In প্রোফাইল।</li>
          <li><strong>স্বেচ্ছায় জমা দেওয়া কমিউনিটি রিপোর্ট:</strong> আপনি যখন কোনো সন্দেহজনক নম্বর বা লিংক রিপোর্ট করেন, তখন গোপনীয়তা রক্ষার্থে সেটি SHA-256 হ্যাশ ও মাস্কড ফরম্যাটে সংরক্ষণ করা হয়।</li>
          <li><strong>সাবস্ক্রিপশন ও পেমেন্ট রেফারেন্স:</strong> প্রো/প্রিমিয়াম প্ল্যান সক্রিয় করার জন্য প্রদত্ত পেমেন্ট মাধ্যম ও Transaction ID (TrxID)। আমরা কখনোই আপনার বিকাশ/নগদ PIN বা OTP সংগ্রহ করি না।</li>
        </ul>
      </div>

      <div class="card">
        <h2>২. আমরা যা সংরক্ষণ করি না (What We Never Store)</h2>
        <ul>
          <li>আপনার যাচাইকৃত ব্যক্তিগত SMS, স্ক্রিনশট বা চুক্তির ছবি আমরা স্থায়ী ডাটাবেসে সংরক্ষণ করি না—তাৎক্ষণিক বিশ্লেষণের পর মেমরি থেকে মুছে ফেলা হয়।</li>
          <li>আমরা কখনোই আপনার ফোনের কনট্যাক্ট লিস্ট, ব্যক্তিগত গ্যালারি বা ব্যাংক/মোবাইল ব্যাংকিং PIN/OTP গোপনে অ্যাক্সেস করি না।</li>
          <li>কোনো ব্যবহারকারীর তথ্য তৃতীয় পক্ষের বিজ্ঞাপনদাতাদের কাছে বিক্রি বা ভাগাভাগি করা হয় না।</li>
        </ul>
      </div>

      <div class="card">
        <h2>৩. ক্যামেরা, ছবি ও AI বিশ্লেষণ (Screenshots &amp; AI Processing)</h2>
        <p>
          ব্যবহারকারী নিজে স্বেচ্ছায় কোনো সন্দেহজনক মেসেজের স্ক্রিনশট আপলোড করলে শুধুমাত্র প্রতারণা ও ফিশিং লিংক শনাক্ত করার উদ্দেশ্যে তা নিরাপদ HTTPS চ্যানেলে বিশ্লেষণ করা হয়।
        </p>
      </div>

      <div class="card">
        <h2>৪. অ্যাকাউন্ট ও ডেটা মুছে ফেলা (Account &amp; Data Deletion)</h2>
        <p>
          যেকোনো ব্যবহারকারী নিজের অ্যাকাউন্ট ও সংশ্লিষ্ট তথ্য স্থায়ীভাবে মুছে ফেলতে চাইলে অ্যাপের প্রোফাইল থেকে অথবা আপনার রেজিস্টার্ড ইমেইল থেকে <strong>${safeEmail}</strong> ঠিকানায় "Account Deletion Request" লিখে ইমেইল পাঠালে ৭ কর্মদিবসের মধ্যে সমস্ত অ্যাকাউন্ট তথ্য স্থায়ীভাবে মুছে ফেলা হবে।
        </p>
      </div>

      <div class="card">
        <h2>5. English Summary (For Google Play Console Verification)</h2>
        <p>
          <strong>Scam Check (স্ক্যাম চেক)</strong> collects only essential authentication details (name, email, phone number, hashed password or Google Sign-In), user-submitted masked community scam reports, and subscription transaction references. Uploaded screenshots and pasted suspicious texts are processed strictly in transit for real-time scam and phishing detection and are never stored permanently or sold to third parties. All traffic is encrypted via HTTPS. Users may request permanent account and data deletion at any time by contacting <strong>${safeEmail}</strong>.
        </p>
      </div>

      <a class="back" href="/">← স্ক্যাম চেক অ্যাপে ফিরে যান</a>
    </main>
  </body>
</html>`;
}
