import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  ShoppingBag,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  Coins,
  Utensils,
  Shirt,
  PackageCheck,
  ExternalLink,
  Flag,
  Globe,
  AlertTriangle,
} from 'lucide-react';
import {
  hashIdentifier,
  maskIdentifier,
  type IdType,
} from '../lib/identifier';
import {
  lookupSellerReportsByHash,
  crossReferenceEcommerceCompanyReports,
  saveCheckSummary,
  CATEGORY_LABELS_BN,
  type PublicReportDoc,
} from '../lib/db';
import { runCheck, type CheckResult } from '../lib/ai';
import {
  evaluateEcommerceDeliveryRisk,
  type EcommerceDeliveryReport,
  type EcommerceProductCategory,
} from '../utils/scamEngine';
import { ResultCard } from './ResultCard';
import { useSubscription } from '../lib/SubscriptionContext';

interface SellerScreenProps {
  currentUserId?: string | null;
  onNavigateHash: (hash: string) => void;
}

const ID_CHIPS: { type: IdType; label: string; placeholder: string }[] = [
  { type: 'phone', label: 'ফোন নম্বর', placeholder: 'যেমন: 01711998877' },
  {
    type: 'facebook_page',
    label: 'ফেসবুক পেজ লিংক',
    placeholder: 'যেমন: facebook.com/gadget-flash-bd',
  },
  {
    type: 'wallet',
    label: 'ওয়ালেট অ্যাড্রেস',
    placeholder: 'যেমন: TQrY8899ScamWalletTRX991122',
  },
  { type: 'url', label: 'ওয়েবসাইট', placeholder: 'যেমন: https://shop-offer-bd.xyz' },
];

const PRODUCT_CATEGORIES: Array<{
  id: EcommerceProductCategory;
  labelBn: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'clothing', labelBn: 'পোশাক ও ফ্যাশন', icon: Shirt },
  { id: 'food', labelBn: 'খাদ্যদ্রব্য ও অর্গানিক ফুড', icon: Utensils },
  { id: 'electronics', labelBn: 'ইলেকট্রনিক্স ও গ্যাজেট', icon: ShoppingBag },
  { id: 'general', labelBn: 'সাধারণ অনলাইন পণ্য', icon: PackageCheck },
];

const toBengaliDigits = (val: string | number): string =>
  String(val).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

export const SellerScreen: React.FC<SellerScreenProps> = ({
  currentUserId,
  onNavigateHash,
}) => {
  const { guardAction } = useSubscription();
  // M3-A: Online Product, Food & Clothing Delivery & Company Report Verification
  const [productCategory, setProductCategory] = useState<EcommerceProductCategory>('clothing');
  const [companyName, setCompanyName] = useState('');
  const [contactOrUrl, setContactOrUrl] = useState('');
  const [demandsAdvancePayment, setDemandsAdvancePayment] = useState(false);
  const [allowsOpenBoxInspection, setAllowsOpenBoxInspection] = useState(true);
  const [hasDbidOrTradeLicense, setHasDbidOrTradeLicense] = useState(false);
  const [hasFoodSafetyOrBsti, setHasFoodSafetyOrBsti] = useState(false);
  const [hasClearReturnPolicy, setHasClearReturnPolicy] = useState(true);
  const [unrealisticDiscount, setUnrealisticDiscount] = useState(false);

  const [ecomLoading, setEcomLoading] = useState(false);
  const [ecomError, setEcomError] = useState<string | null>(null);
  const [ecomReport, setEcomReport] = useState<{
    analysis: EcommerceDeliveryReport;
    matchedReports: PublicReportDoc[];
    domainCheck: { hasDomain: boolean; domain: string; resolved: boolean | null; hasHttps: boolean | null };
  } | null>(null);

  // M3-B: Direct SHA-256 Identifier Lookup
  const [selectedType, setSelectedType] = useState<IdType>('phone');
  const [rawIdentifier, setRawIdentifier] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<{
    count: number;
    latest: PublicReportDoc[];
    masked: string;
  } | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // M3-C: Optional AI seller offer check
  const [offerDescription, setOfferDescription] = useState('');
  const [offerLoading, setOfferLoading] = useState(false);
  const [offerResult, setOfferResult] = useState<CheckResult | null>(null);
  const [offerError, setOfferError] = useState<string | null>(null);

  const handleRunEcommerceCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setEcomError('অনুগ্রহ করে অনলাইন শপ, পেজ বা কোম্পানির নাম লিখুন।');
      return;
    }
    const allowed = await guardAction('seller_check');
    if (!allowed) return;
    setEcomLoading(true);
    setEcomError(null);
    try {
      const cleanContact = contactOrUrl.trim();
      let contactHash: string | null = null;
      if (cleanContact) {
        const digitsOnly = cleanContact.replace(/\D/g, '');
        const inferredType: IdType = /facebook\.com|fb\.com/i.test(cleanContact)
          ? 'facebook_page'
          : /^https?:\/\//i.test(cleanContact) || /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(cleanContact)
            ? 'url'
            : (digitsOnly.length === 11 && digitsOnly.startsWith('01')) ||
                (digitsOnly.length === 13 && digitsOnly.startsWith('8801'))
              ? 'phone'
              : 'other';
        contactHash = await hashIdentifier(inferredType, cleanContact);
      }

      const [dbMatches, domainRes] = await Promise.all([
        crossReferenceEcommerceCompanyReports({
          companyName,
          contactHash,
        }),
        cleanContact
          ? fetch('/api/verify-shop', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ urlOrDomain: cleanContact }),
            })
              .then((r) => (r.ok ? r.json() : { hasDomain: false, domain: '', resolved: null, hasHttps: null }))
              .catch(() => ({ hasDomain: false, domain: '', resolved: null, hasHttps: null }))
          : Promise.resolve({ hasDomain: false, domain: '', resolved: null, hasHttps: null }),
      ]);

      const analysis = evaluateEcommerceDeliveryRisk({
        companyName,
        contactOrUrl: cleanContact,
        productCategory,
        demandsAdvancePayment,
        allowsOpenBoxInspection,
        hasDbidOrTradeLicense,
        hasFoodSafetyOrBsti,
        hasClearReturnPolicy,
        unrealisticDiscount,
        matchedReportsCount: dbMatches.matchedCount,
        liveWebsiteResolved: domainRes.hasDomain ? domainRes.resolved : null,
        liveWebsiteHasHttps: domainRes.hasDomain ? domainRes.hasHttps : null,
      });

      setEcomReport({
        analysis,
        matchedReports: dbMatches.matchedReports,
        domainCheck: domainRes,
      });
      await saveCheckSummary(currentUserId, 'seller', analysis.verdict, analysis.riskScore);
    } catch {
      setEcomError('কোম্পানি ও ডেলিভারি ঝুঁকি যাচাই করতে সাময়িক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setEcomLoading(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawIdentifier.trim()) return;
    const allowed = await guardAction('seller_check');
    if (!allowed) return;
    setLookupLoading(true);
    setLookupError(null);
    try {
      const hash = await hashIdentifier(selectedType, rawIdentifier);
      const masked = maskIdentifier(selectedType, rawIdentifier);
      const res = await lookupSellerReportsByHash(hash);
      setLookupResult({
        count: res.count,
        latest: res.latest,
        masked,
      });
    } catch {
      setLookupError('ডাটাবেস অনুসন্ধান করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleOfferCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerDescription.trim()) return;
    const allowed = await guardAction('seller_check');
    if (!allowed) return;
    setOfferLoading(true);
    setOfferError(null);
    try {
      const res = await runCheck('seller', offerDescription);
      setOfferResult(res);
      await saveCheckSummary(currentUserId, 'seller', res.verdict, res.risk_score);
    } catch (err: unknown) {
      const code = (err as Error)?.message || '';
      setOfferError(
        code === 'rate_limited'
          ? 'অনেকবার চেক করেছেন, কিছুক্ষণ পরে চেষ্টা করুন'
          : 'অফারটি যাচাই করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
    } finally {
      setOfferLoading(false);
    }
  };

  const activeChip = ID_CHIPS.find((c) => c.type === selectedType) || ID_CHIPS[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-6"
    >
      {/* NEW: Online Product, Food & Clothing Delivery & Company Report Checker */}
      <div
        data-testid="ecom-delivery-checker"
        className="card-soft p-5 sm:p-7 space-y-5 border border-blue-500/30"
      >
        <div className="space-y-1.5 border-b border-[#E6E8EC] pb-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5B7CFA]">
            <PackageCheck className="w-4 h-4" />
            <span>অনলাইন শপিং, খাদ্যদ্রব্য ও পোশাক ডেলিভারি ও কোম্পানি রিপোর্ট যাচাই</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1B2430]">
            পণ্য, খাদ্যদ্রব্য বা পোশাক অর্ডারের আগে কোম্পানি ও ডেলিভারি নিরাপত্তা যাচাই করুন
          </h1>
          <p className="text-xs sm:text-sm text-[#667085]">
            কোম্পানি বা ফেসবুক পেজের নাম, নম্বর বা ওয়েবসাইট দিলে লাইভ কমিউনিটি রিপোর্ট ডাটাবেজ, ওয়েবসাইট DNS এবং ডেলিভারি শর্ত বিশ্লেষণ করে রিয়েল-টাইম ফলাফল দেখানো হবে।
          </p>
        </div>

        {/* Product Category Selector */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#1B2430]">
            কোন ধরনের পণ্য কিনতে যাচ্ছেন?
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PRODUCT_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = productCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`ecom-cat-${cat.id}`}
                  onClick={() => setProductCategory(cat.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    active
                      ? 'bg-[#5B7CFA] text-white border-[#5B7CFA]'
                      : 'bg-[#FFFFFF] text-[#1B2430] border-[#E6E8EC] hover:border-[#5B7CFA]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{cat.labelBn}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleRunEcommerceCheck} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ecom-company-input" className="block text-xs font-semibold text-[#1B2430] mb-1.5">
                কোম্পানি, ব্র্যান্ড বা ফেসবুক পেজের নাম *
              </label>
              <input
                id="ecom-company-input"
                data-testid="input-ecom-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="যেমন: অর্গানিক ফুড বিডি বা ফ্যাশন হাউস..."
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430] focus:outline-none focus:ring-2 focus:ring-[#5B7CFA]"
              />
            </div>

            <div>
              <label htmlFor="ecom-contact-input" className="block text-xs font-semibold text-[#1B2430] mb-1.5">
                ফোন/বিকাশ নম্বর, ফেসবুক পেজ বা ওয়েবসাইট লিংক (ঐচ্ছিক)
              </label>
              <input
                id="ecom-contact-input"
                data-testid="input-ecom-contact"
                type="text"
                value={contactOrUrl}
                onChange={(e) => setContactOrUrl(e.target.value)}
                placeholder="যেমন: 017XXXXXXXX অথবা https://example-shop.com"
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430] focus:outline-none focus:ring-2 focus:ring-[#5B7CFA]"
              />
            </div>
          </div>

          {/* Delivery & Safety Terms Checkboxes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFFFFF] border border-[#E6E8EC] cursor-pointer">
              <input
                type="checkbox"
                data-testid="chk-ecom-advance"
                checked={demandsAdvancePayment}
                onChange={(e) => setDemandsAdvancePayment(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#5B7CFA] rounded shrink-0"
              />
              <span className="text-xs text-[#1B2430]">
                ডেলিভারির আগেই অগ্রিম ডেলিভারি চার্জ বা সম্পূর্ণ টাকা বিকাশ/নগদে চাচ্ছে
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFFFFF] border border-[#E6E8EC] cursor-pointer">
              <input
                type="checkbox"
                checked={allowsOpenBoxInspection}
                onChange={(e) => setAllowsOpenBoxInspection(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#5B7CFA] rounded shrink-0"
              />
              <span className="text-xs text-[#1B2430]">
                ডেলিভারিম্যানের সামনে পার্সেল খুলে দেখে টাকা দেওয়ার (Open-Box COD) সুযোগ দিচ্ছে
              </span>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFFFFF] border border-[#E6E8EC] cursor-pointer">
              <input
                type="checkbox"
                checked={hasDbidOrTradeLicense}
                onChange={(e) => setHasDbidOrTradeLicense(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#5B7CFA] rounded shrink-0"
              />
              <span className="text-xs text-[#1B2430]">
                সরকারি DBID (Digital Business ID) বা বৈধ ট্রেড লাইসেন্স নম্বর প্রদর্শিত আছে
              </span>
            </label>

            {productCategory === 'food' ? (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFFFFF] border border-[#E6E8EC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasFoodSafetyOrBsti}
                  onChange={(e) => setHasFoodSafetyOrBsti(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#5B7CFA] rounded shrink-0"
                />
                <span className="text-xs text-[#1B2430]">
                  খাদ্যপণ্যে BSTI / নিরাপদ খাদ্য কর্তৃপক্ষ (BFSA) অনুমোদন ও মেয়াদ উল্লেখ আছে
                </span>
              </label>
            ) : (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFFFFF] border border-[#E6E8EC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasClearReturnPolicy}
                  onChange={(e) => setHasClearReturnPolicy(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#5B7CFA] rounded shrink-0"
                />
                <span className="text-xs text-[#1B2430]">
                  ত্রুটিপূর্ণ বা ভুল সাইজ/পণ্য হলে স্পষ্ট রিটার্ন ও রিফান্ড নীতিমালা আছে
                </span>
              </label>
            )}

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFFFFF] border border-[#E6E8EC] cursor-pointer sm:col-span-2">
              <input
                type="checkbox"
                checked={unrealisticDiscount}
                onChange={(e) => setUnrealisticDiscount(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#5B7CFA] rounded shrink-0"
              />
              <span className="text-xs text-[#1B2430]">
                বাজারমূল্যের তুলনায় অস্বাভাবিক ৫০%–৮০% ছাড় বা "আজই শেষ" অফার দেখাচ্ছে
              </span>
            </label>
          </div>

          {ecomError && (
            <p className="text-xs font-semibold text-[#B42318]">{ecomError}</p>
          )}

          <button
            type="submit"
            disabled={ecomLoading}
            data-testid="btn-run-ecom-check"
            className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] disabled:bg-[#E6E8EC] disabled:text-[#667085] disabled:cursor-not-allowed text-white text-sm font-semibold active:scale-[0.98] transition-all inline-flex items-center gap-2 cursor-pointer"
          >
            {ecomLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>কোম্পানি ও ডেলিভারি ঝুঁকি যাচাই হচ্ছে...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>কোম্পানি রিপোর্ট ও ডেলিভারি ঝুঁকি যাচাই করুন</span>
              </>
            )}
          </button>
        </form>

        {/* E-Commerce Real-Time Result */}
        {ecomReport && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            data-testid="ecom-delivery-result"
            className="space-y-4 pt-2"
          >
            <div
              className={`p-5 rounded-2xl border space-y-3 ${
                ecomReport.analysis.verdict === 'scam'
                  ? 'bg-[#FDECEC] border-[#F9CECE]'
                  : ecomReport.analysis.verdict === 'suspicious'
                    ? 'bg-[#FFF4E5] border-[#FCD9B6]'
                    : 'bg-[#E8F7EE] border-[#BDE5CE]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-[#667085] block">
                    {ecomReport.analysis.deliveryReliabilityBn}
                  </span>
                  <h3
                    className={`text-lg font-bold ${
                      ecomReport.analysis.verdict === 'scam'
                        ? 'text-[#B42318]'
                        : ecomReport.analysis.verdict === 'suspicious'
                          ? 'text-[#B54708]'
                          : 'text-[#067647]'
                    }`}
                  >
                    {ecomReport.analysis.verdictBadgeBn}
                  </h3>
                </div>
                <div className="px-4 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E8EC] text-center">
                  <span className="text-[11px] text-[#667085] block">ঝুঁকি স্কোর</span>
                  <span className="text-xl font-bold font-mono text-[#1B2430]">
                    {toBengaliDigits(ecomReport.analysis.riskScore10)}/১০
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FFFFFF] border border-[#E6E8EC] space-y-2">
                <p className="text-xs font-bold text-[#1B2430]">
                  {ecomReport.analysis.companyReportSummaryBn}
                </p>
                {ecomReport.matchedReports.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {ecomReport.matchedReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="p-2.5 rounded-lg bg-[#FDECEC]/60 border border-[#F9CECE] text-xs space-y-0.5"
                      >
                        <div className="flex justify-between text-[11px] font-semibold text-[#B42318]">
                          <span>{CATEGORY_LABELS_BN[rep.category]}</span>
                          <span>{rep.identifierDisplay}</span>
                        </div>
                        <p className="text-[#1B2430]">{rep.description}</p>
                      </div>
                    ))}
                  </div>
                )}

                {ecomReport.domainCheck.hasDomain && (
                  <p className="text-xs text-[#475467] flex items-center gap-1.5 pt-1">
                    <Globe className="w-3.5 h-3.5 text-[#5B7CFA] shrink-0" />
                    <span>
                      লাইভ ওয়েবসাইট ডোমেইন ({ecomReport.domainCheck.domain}):{' '}
                      <strong>
                        {ecomReport.domainCheck.resolved
                          ? ecomReport.domainCheck.hasHttps
                            ? 'সক্রিয় ও HTTPS সুরক্ষিত'
                            : 'DNS সক্রিয় কিন্তু HTTPS নেই'
                          : 'সক্রিয় ওয়েব সার্ভার পাওয়া যায়নি'}
                      </strong>
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {ecomReport.analysis.redFlagsBn.length > 0 && (
                <div className="p-4 rounded-xl bg-[#FDECEC]/60 border border-[#F9CECE] space-y-2">
                  <h4 className="text-xs font-bold text-[#B42318] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>ডেলিভারি ও কোম্পানির ঝুঁকি সংকেত</span>
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#B42318] list-disc pl-4">
                    {ecomReport.analysis.redFlagsBn.map((flag, i) => (
                      <li key={i}>{flag}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#E8F7EE]/60 border border-[#BDE5CE] space-y-2">
                <h4 className="text-xs font-bold text-[#067647] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>অর্ডার করার আগে আপনার করণীয়</span>
                </h4>
                <ul className="space-y-1.5 text-xs text-[#1B2430] list-disc pl-4">
                  {ecomReport.analysis.doNowBn.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap gap-2">
                {ecomReport.analysis.officialPortals.map((p) => (
                  <a
                    key={p.code}
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#E6E8EC] hover:border-[#5B7CFA] text-xs font-semibold text-[#5B7CFA] inline-flex items-center gap-1"
                  >
                    <span>{p.nameBn}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onNavigateHash('#/report/new')}
                className="min-h-[40px] px-4 py-1.5 rounded-xl border border-[#F9CECE] bg-[#FDECEC] hover:opacity-90 text-xs font-semibold text-[#B42318] inline-flex items-center gap-1.5 cursor-pointer transition-opacity"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>এই কোম্পানির বিরুদ্ধে রিপোর্ট করুন</span>
              </button>
            </div>
          </motion.div>
        )}
      </div>

      {/* Identifier Lookup Card */}
      <div className="card-soft p-5 sm:p-7 space-y-5">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#EEF2FF] text-[#5B7CFA] text-xs font-semibold">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>সেলার নম্বর, ফেসবুক পেজ ও ওয়ালেট সরাসরি খুঁজুন</span>
          </span>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#1B2430] pt-1">
            অর্ডার বা পেমেন্টের আগে শনাক্তকারী খুঁজুন
          </h2>
          <p className="text-sm text-[#667085]">
            ফোন নম্বর, ফেসবুক পেজ, ওয়ালেট বা ওয়েবসাইটের বিরুদ্ধে পূর্ববর্তী কোনো প্রকাশিত অভিযোগ আছে কি না তা গোপনীয়তা বজায় রেখে (SHA-256 হ্যাশ) যাচাই করুন।
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {ID_CHIPS.map((chip) => {
            const active = selectedType === chip.type;
            return (
              <button
                key={chip.type}
                type="button"
                onClick={() => {
                  setSelectedType(chip.type);
                  setLookupResult(null);
                }}
                className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#5B7CFA] text-white shadow-xs'
                    : 'bg-[#F6F7F9] text-[#667085] border border-[#E6E8EC] hover:text-[#1B2430]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={rawIdentifier}
            onChange={(e) => setRawIdentifier(e.target.value)}
            placeholder={activeChip.placeholder}
            aria-label={activeChip.label}
            className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430] focus:outline-none focus:ring-2 focus:ring-[#5B7CFA]"
          />
          <button
            type="submit"
            disabled={lookupLoading || !rawIdentifier.trim()}
            className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] disabled:bg-[#E6E8EC] disabled:text-[#667085] text-white text-sm font-semibold active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {lookupLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>অভিযোগ খুঁজুন</span>
          </button>
        </form>

        {lookupError && (
          <p className="text-xs font-medium text-[#B42318]">{lookupError}</p>
        )}

        {lookupResult && (
          <div
            className={`p-4 rounded-xl border space-y-3 ${
              lookupResult.count > 0
                ? 'bg-[#FFF4E5] border-[#FCD9B6]'
                : 'bg-[#E8F7EE] border-[#BDE5CE]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {lookupResult.count > 0 ? (
                  <ShieldAlert className="w-5 h-5 text-[#B54708] shrink-0" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-[#067647] shrink-0" />
                )}
                <p
                  className={`text-sm font-semibold ${
                    lookupResult.count > 0 ? 'text-[#B54708]' : 'text-[#067647]'
                  }`}
                >
                  এই শনাক্তকারীর বিরুদ্ধে {lookupResult.count} টি প্রকাশিত অভিযোগ আছে
                </p>
              </div>
              <span className="text-xs font-mono text-[#667085]">{lookupResult.masked}</span>
            </div>

            {lookupResult.count === 0 ? (
              <p className="text-xs text-[#475467]">
                আমাদের ডাটাবেসে এখনো কোনো প্রকাশিত অভিযোগ পাওয়া যায়নি। তবু অগ্রিম টাকা না পাঠিয়ে ক্যাশ অন ডেলিভারি (COD) ব্যবহার করুন।
              </p>
            ) : (
              <div className="space-y-2 pt-2 border-t border-[#FCD9B6]">
                <p className="text-xs font-semibold text-[#B54708]">
                  সর্বশেষ প্রকাশিত অভিযোগসমূহ (অভিযোগ, প্রমাণিত অপরাধ নয়):
                </p>
                {lookupResult.latest.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-[#FFFFFF] border border-[#E6E8EC] space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs text-[#667085]">
                      <span className="font-semibold text-[#1B2430]">
                        {CATEGORY_LABELS_BN[item.category]}
                      </span>
                      <span>অভিযোগ</span>
                    </div>
                    <p className="text-xs text-[#1B2430] leading-relaxed">{item.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Optional AI Seller Offer Check */}
      <div className="card-soft p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-[#1B2430]">
            অনলাইন শপ বা বিক্রেতার অফার যাচাই করুন (AI বিশ্লেষণ)
          </h2>
          <p className="text-xs text-[#667085] mt-0.5">
            বিক্রেতা কী শর্তে পণ্য, পোশাক, খাদ্য বা ডলার দিতে চাচ্ছে তা লিখুন — আমরা অফারের ঝুঁকি (১–১০) ও বাংলা ব্যাখ্যা দেখাব।
          </p>
        </div>

        <form onSubmit={handleOfferCheck} className="space-y-3">
          <textarea
            rows={3}
            value={offerDescription}
            onChange={(e) => setOfferDescription(e.target.value)}
            placeholder="যেমন: পেজটি অর্ধেক দামে পোশাক/খাদ্যপণ্য দিচ্ছে কিন্তু কুরিয়ার চার্জ ও ৫০% টাকা আগে বিকাশে পাঠাতে বলছে, পার্সেল খুলে দেখার সুযোগ নেই..."
            className="w-full p-3.5 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm text-[#1B2430]"
          />
          {offerError && <p className="text-xs text-[#B42318]">{offerError}</p>}
          <button
            type="submit"
            disabled={offerLoading || !offerDescription.trim()}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#5B7CFA] hover:bg-[#4A6AE8] disabled:bg-[#E6E8EC] disabled:text-[#667085] text-white text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all cursor-pointer"
          >
            {offerLoading ? 'অফার যাচাই হচ্ছে...' : 'অফারটি যাচাই করুন'}
          </button>
        </form>
      </div>

      {offerResult && (
        <ResultCard
          result={offerResult}
          onReset={() => setOfferResult(null)}
          onReportNavigate={() => onNavigateHash('#/report/new')}
        />
      )}

      {/* USDT / Dollar Safe-Trading Guide Card */}
      <div className="card-soft p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Coins className="w-5 h-5 text-[#2BB5A0]" />
          <h2 className="text-base font-semibold text-[#1B2430]">
            USDT / ডলার ও ডিজিটাল অ্যাসেট লেনদেনে ৩টি নিরাপত্তা নিয়ম
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#1B2430]">
          <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-1">
            <p className="font-semibold text-[#5B7CFA]">১. ছোট অ্যামাউন্টে শুরু</p>
            <p className="text-[#667085]">
              বড় অঙ্কের লেনদেনে যাওয়ার আগে অতি ক্ষুদ্র অ্যামাউন্টে বিশ্বস্ততা পরীক্ষা করুন।
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-1">
            <p className="font-semibold text-[#5B7CFA]">২. মধ্যস্থতাকারী প্ল্যাটফর্ম</p>
            <p className="text-[#667085]">
              ফেসবুক বা টেলিগ্রাম ইনবক্সে সরাসরি ডিল না করে স্বীকৃত এসক্রো (Escrow) ব্যবহার করুন।
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#E6E8EC] space-y-1">
            <p className="font-semibold text-[#5B7CFA]">৩. আগে টাকা না পাঠানো</p>
            <p className="text-[#667085]">
              অপরিচিত ব্যক্তিকে কখনোই অগ্রিম বিকাশ/নগদ পাঠাবেন না বা ভুয়া SMS দেখে অ্যাসেট ছাড়বেন না।
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
