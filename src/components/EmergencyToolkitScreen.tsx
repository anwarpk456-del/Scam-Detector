import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  PhoneCall,
  Radar,
  Copy,
  Check,
  Printer,
  ShieldAlert,
  ArrowRight,
  AlertOctagon,
  ExternalLink,
} from 'lucide-react';
import {
  generatePoliceGdDraft,
  LIVE_SCAM_RADAR_ALERTS,
  type PoliceGdDraftInput,
} from '../utils/scamEngine';
import {
  subscribeLivePublicReports,
  CATEGORY_LABELS_BN,
  type PublicReportDoc,
} from '../lib/db';
import {
  threatRadarRealtime,
  type LiveRadarEvent,
} from '../lib/realtimeClient';

interface EmergencyToolkitScreenProps {
  onNavigateHash: (hash: string) => void;
}

const SCAM_TYPE_OPTIONS = [
  'ভুয়া এনজিও (NGO) ঋণ ও অগ্রিম সঞ্চয় জামানত প্রতারণা',
  'ভুয়া ইন্স্যুরেন্স পলিসি ও বোনাস কল প্রতারণা',
  'প্রবাসী ভিসা ও রিক্রুটিং এজেন্সি (BMET) প্রতারণা',
  'বিকাশ / নগদ / রকেট ওটিপি (OTP) ও পিন প্রতারণা',
  'অনুমোদনহীন লোন অ্যাপ ও সাইবার ব্ল্যাকমেইল',
  'অনলাইন ইনভেস্টমেন্ট ও স্ট্যাম্প পেপার প্রতারণা',
  'ফেসবুক পেজ ও ই-কমার্স অগ্রিম পেমেন্ট প্রতারণা',
  'টেলিগ্রাম ভিআইপি টাস্ক ও ইউটিউব লাইক প্রতারণা',
];

const EMERGENCY_HELPLINES = [
  {
    nameBn: 'জাতীয় জরুরি সেবা (পুলিশ ও তাৎক্ষণিক সাহায্য)',
    number: '999',
    badgeBn: '২৪/৭ টোল-ফ্রি',
    descBn: 'প্রতারিত হওয়ার সাথে সাথে নিকটস্থ থানার টহল পুলিশ বা সাইবার সহায়তা পেতে কল করুন।',
    portalUrl: 'https://police.gov.bd',
  },
  {
    nameBn: 'পুলিশ সাইবার সাপোর্ট ও সাইবার ক্রাইম হেল্পডেস্ক',
    number: '01320000888',
    badgeBn: 'সাইবার পুলিশ',
    descBn: 'ভুয়া লোন অ্যাপ ব্ল্যাকমেইল, হ্যাকিং বা অনলাইন প্রতারণার স্ক্রিনশটসহ অভিযোগ জানান।',
    portalUrl: 'https://police.gov.bd',
  },
  {
    nameBn: 'বাংলাদেশ ব্যাংক গ্রাহক স্বার্থ সংরক্ষণ কেন্দ্র (CIPC)',
    number: '16236',
    badgeBn: 'ব্যাংক ও MFS',
    descBn: 'ব্যাংক, মোবাইল ব্যাংকিং বা আর্থিক প্রতিষ্ঠানের প্রতারণা ও লেনদেন স্থগিতের অভিযোগ।',
    portalUrl: 'https://bb.org.bd',
  },
  {
    nameBn: 'বীমা উন্নয়ন ও নিয়ন্ত্রণ কর্তৃপক্ষ (IDRA)',
    number: '16130',
    badgeBn: 'ইন্স্যুরেন্স যাচাই',
    descBn: 'ভুয়া ইন্স্যুরেন্স কোম্পানি, পলিসি বোনাস কল বা বীমা দাবি পরিশোধ না করলে অভিযোগ করুন।',
    portalUrl: 'https://idra.org.bd',
  },
  {
    nameBn: 'প্রবাস বন্ধু কল সেন্টার (BMET ও প্রবাসী কল্যাণ)',
    number: '16135',
    badgeBn: 'প্রবাসী ও ভিসা',
    descBn: 'ভুয়া ভিসা এজেন্সি, দালাল চক্র বা বিদেশে প্রবাসীদের জরুরি আইনি সহায়তা।',
    portalUrl: 'https://bmet.gov.bd',
  },
  {
    nameBn: 'বিকাশ / নগদ / রকেট জরুরি হেল্পলাইন',
    number: '16247 / 16167',
    badgeBn: 'মোবাইল ব্যাংকিং',
    descBn: 'ভুলবশত বা প্রতারকের নম্বরে টাকা গেলে গোল্ডেন আওয়ারের (১৫ মিনিট) মধ্যে রিপোর্ট করুন।',
    portalUrl: 'https://bkash.com',
  },
];

export const EmergencyToolkitScreen: React.FC<EmergencyToolkitScreenProps> = ({
  onNavigateHash,
}) => {
  const [activeTab, setActiveTab] = useState<'gd' | 'helpline' | 'radar'>('gd');
  const [copied, setCopied] = useState(false);
  const [liveReports, setLiveReports] = useState<PublicReportDoc[]>([]);
  const [wsEvents, setWsEvents] = useState<LiveRadarEvent[]>([]);

  useEffect(() => {
    const unsubDb = subscribeLivePublicReports(setLiveReports, undefined, 10);
    const unsubWs = threatRadarRealtime.subscribeState((st) => {
      setWsEvents(st.liveEvents);
    });
    return () => {
      unsubDb();
      unsubWs();
    };
  }, []);

  const [gdForm, setGdForm] = useState<PoliceGdDraftInput>({
    victimName: '',
    victimPhone: '',
    policeStation: '',
    district: '',
    scamTypeBn: SCAM_TYPE_OPTIONS[0],
    incidentDate: new Date().toISOString().slice(0, 10),
    scammerIdentifier: '',
    amountBdt: '',
    transactionId: '',
    extraDetails: '',
  });

  const draftText = generatePoliceGdDraft(gdForm);

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draftText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handlePrintDraft = () => {
    window.print();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
      data-testid="emergency-toolkit-screen"
    >
      {/* Top Banner */}
      <div className="card-soft p-5 sm:p-7 space-y-5">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#FDECEC] text-[#B42318] text-xs font-semibold border border-[#F9CECE]">
            <AlertOctagon className="w-3.5 h-3.5" />
            <span>জরুরি সুরক্ষা ও আইনি সহায়তা কেন্দ্র</span>
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            জিডি (GD) অটো-ড্রাফট, হেল্পলাইন ও লাইভ স্ক্যাম রাডার
          </h1>
          <p className="text-sm text-[#667085]">
            প্রতারণার শিকার হলে প্রথম ৩০ মিনিট (Golden Hour) সবচেয়ে গুরুত্বপূর্ণ। এখান থেকে ৩০ সেকেন্ডে থানার জিডি আবেদনপত্র তৈরি করুন এবং সরকারি হেল্পলাইনে যোগাযোগ করুন।
          </p>
        </div>

        {/* 3 Segmented Sub-tabs */}
        <div
          role="tablist"
          aria-label="জরুরি টুলকিট ট্যাব"
          className="grid grid-cols-3 p-1 rounded-xl surface-subtle border border-[#E6E8EC]"
        >
          {[
            { id: 'gd' as const, label: 'থানায় জিডি জেনারেটর', icon: FileText },
            { id: 'helpline' as const, label: 'জরুরি হেল্পলাইন', icon: PhoneCall },
            { id: 'radar' as const, label: 'লাইভ স্ক্যাম রাডার', icon: Radar },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#FFFFFF] text-[#1B2430] shadow-xs'
                    : 'text-[#667085] hover:text-[#1B2430]'
                }`}
              >
                <Icon className="w-4 h-4 text-[#5B7CFA] shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Police GD Auto-Draft Generator */}
      {activeTab === 'gd' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 card-soft p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#E6E8EC] pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold">
                  থানায় সাধারণ ডায়েরি (GD) তথ্য ফরম
                </h2>
                <p className="text-xs text-[#667085]">
                  আপনার তথ্য কোথাও সেভ হয় না — সরাসরি ব্রাউজারে রিয়েল-টাইমে আবেদনপত্র তৈরি হয়
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">আপনার নাম</label>
                <input
                  type="text"
                  value={gdForm.victimName}
                  onChange={(e) => setGdForm({ ...gdForm, victimName: e.target.value })}
                  placeholder="যেমন: মোঃ কামরুল হাসান"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">আপনার মোবাইল নম্বর</label>
                <input
                  type="text"
                  value={gdForm.victimPhone}
                  onChange={(e) => setGdForm({ ...gdForm, victimPhone: e.target.value })}
                  placeholder="যেমন: 017XXXXXXXX"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">থানার নাম</label>
                <input
                  type="text"
                  value={gdForm.policeStation}
                  onChange={(e) => setGdForm({ ...gdForm, policeStation: e.target.value })}
                  placeholder="যেমন: তেজগাঁও / মিরপুর"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">জেলা</label>
                <input
                  type="text"
                  value={gdForm.district}
                  onChange={(e) => setGdForm({ ...gdForm, district: e.target.value })}
                  placeholder="যেমন: ঢাকা / চট্টগ্রাম"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">প্রতারণার ধরন</label>
              <select
                value={gdForm.scamTypeBn}
                onChange={(e) => setGdForm({ ...gdForm, scamTypeBn: e.target.value })}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
              >
                {SCAM_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">ঘটনার তারিখ</label>
                <input
                  type="date"
                  value={gdForm.incidentDate}
                  onChange={(e) => setGdForm({ ...gdForm, incidentDate: e.target.value })}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">ক্ষতিগ্রস্ত টাকা (৳)</label>
                <input
                  type="text"
                  value={gdForm.amountBdt}
                  onChange={(e) => setGdForm({ ...gdForm, amountBdt: e.target.value })}
                  placeholder="যেমন: ২০,০০০"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">TrxID / রশিদ নম্বর</label>
                <input
                  type="text"
                  value={gdForm.transactionId}
                  onChange={(e) => setGdForm({ ...gdForm, transactionId: e.target.value })}
                  placeholder="যেমন: BKS98234XYZ"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                প্রতারকের নম্বর / ফেসবুক পেজ / এজেন্সির নাম
              </label>
              <input
                type="text"
                value={gdForm.scammerIdentifier}
                onChange={(e) =>
                  setGdForm({ ...gdForm, scammerIdentifier: e.target.value })
                }
                placeholder="যেমন: 01755223344 অথবা facebook.com/fake-ngo"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">ঘটনার সংক্ষিপ্ত বিবরণ</label>
              <textarea
                rows={3}
                value={gdForm.extraDetails}
                onChange={(e) => setGdForm({ ...gdForm, extraDetails: e.target.value })}
                className="w-full p-3 rounded-xl border border-[#E6E8EC] bg-[#FFFFFF] text-sm"
              />
            </div>
          </div>

          {/* Live Formatted GD Output */}
          <div className="lg:col-span-6 card-soft p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E8EC] pb-3">
                <div>
                  <h3 className="text-base font-bold">স্বয়ংক্রিয় জিডি (GD) আবেদনপত্র প্রিভিউ</h3>
                  <p className="text-xs text-[#667085]">
                    কপি করে অনলাইন জিডি (gd.police.gov.bd) অথবা থানায় প্রিন্ট করে জমা দিন
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyDraft}
                    data-testid="copy-gd-btn"
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#5B7CFA] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'কপি হয়েছে!' : 'জিডি কপি করুন'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintDraft}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg surface-subtle border border-[#E6E8EC] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>প্রিন্ট</span>
                  </button>
                </div>
              </div>

              <pre
                data-testid="gd-draft-preview"
                className="p-4 rounded-xl surface-subtle border border-[#E6E8EC] text-xs sm:text-sm whitespace-pre-wrap font-sans leading-relaxed overflow-x-auto max-h-[420px]"
              >
                {draftText}
              </pre>
            </div>

            <div className="p-3.5 rounded-xl bg-[#EEF2FF] border border-[#D8E2FF] flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#1B2430] font-medium">
                অনলাইনে জিডি করতে চান? বাংলাদেশ পুলিশের অফিসিয়াল অনলাইন জিডি পোর্টাল ব্যবহার করুন।
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateHash('#/bkash')}
                  className="text-xs font-bold text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>বিকাশ ১৬২৪৭ ও TrxID শিল্ড</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <a
                  href="https://gd.police.gov.bd"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-[#3B5BDB] inline-flex items-center gap-1 underline"
                >
                  <span>gd.police.gov.bd</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Emergency Helplines */}
      {activeTab === 'helpline' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EMERGENCY_HELPLINES.map((item) => (
            <div
              key={item.nameBn}
              className="card-soft p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#EEF2FF] text-[#3B5BDB] text-[11px] font-semibold">
                    {item.badgeBn}
                  </span>
                  <span className="text-lg font-bold font-mono tabular-nums text-[#B42318]">
                    {item.number}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#1B2430]">{item.nameBn}</h3>
                <p className="text-xs text-[#667085] leading-relaxed">{item.descBn}</p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E6E8EC]">
                <a
                  href={`tel:${item.number.split('/')[0].trim()}`}
                  className="min-h-[38px] px-4 py-2 rounded-lg bg-[#067647] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>কল করুন ({item.number.split('/')[0].trim()})</span>
                </a>
                <a
                  href={item.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3 py-2 rounded-lg surface-subtle border border-[#E6E8EC] text-xs font-semibold inline-flex items-center gap-1"
                >
                  <span>ওয়েবসাইট</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: Live Scam Radar */}
      {activeTab === 'radar' && (
        <div className="space-y-5">
          {(wsEvents.length > 0 || liveReports.length > 0) && (
            <div className="card-soft p-5 space-y-3 border border-red-500/25">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                  <span>রিয়েল-টাইম কমিউনিটি ও WebSocket সতর্কতা প্রবাহ</span>
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateHash('#/reports')}
                  className="text-xs font-bold text-blue-600 dark:text-sky-300 hover:underline cursor-pointer"
                >
                  সব রিপোর্ট দেখুন →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {wsEvents.slice(0, 4).map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-red-600 dark:text-red-300">
                        {ev.categoryBn}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                        লাইভ
                      </span>
                    </div>
                    <p className="font-bold text-slate-900 dark:text-white">{ev.titleBn}</p>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {ev.subtitleBn}
                    </p>
                  </div>
                ))}
                {liveReports.slice(0, 4).map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3.5 rounded-xl surface-subtle border border-[#E6E8EC] space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#B42318]">
                        {CATEGORY_LABELS_BN[rep.category] || rep.category}
                      </span>
                      <span className="font-mono text-[11px] text-[#667085]">
                        {rep.identifierDisplay}
                      </span>
                    </div>
                    <p className="text-[#1B2430] leading-relaxed line-clamp-2">
                      {rep.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LIVE_SCAM_RADAR_ALERTS.map((alert) => (
            <div
              key={alert.id}
              className="card-soft p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#FDECEC] text-[#B42318] text-[11px] font-bold">
                    {alert.sectorBn}
                  </span>
                  <span className="text-xs font-mono font-semibold text-[#B42318]">
                    {alert.trendPctBn}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#1B2430]">{alert.titleBn}</h3>
                <div className="p-3 rounded-lg surface-subtle border border-[#E6E8EC] space-y-1">
                  <p className="text-[11px] font-bold text-[#B54708]">প্রতারকের ফাঁদ:</p>
                  <p className="text-xs text-[#1B2430] leading-relaxed">
                    {alert.trapMechanismBn}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-[#E8F7EE]/60 border border-[#BDE5CE] space-y-1">
                  <p className="text-[11px] font-bold text-[#067647]">বাঁচার উপায় ও যাচাই:</p>
                  <p className="text-xs text-[#1B2430] leading-relaxed">
                    {alert.verifyRuleBn}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E6E8EC] flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onNavigateHash(
                      alert.modeTarget === 'message' ? '#/check' : '#/shield'
                    )
                  }
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#EEF2FF] text-[#3B5BDB] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>এই ধরনের প্রস্তাব যাচাই করুন</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          </div>
        </div>
      )}
    </motion.div>
  );
};
