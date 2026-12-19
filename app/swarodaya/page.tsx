'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Globe,
  Loader2,
  Printer,
  Search,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react';
import {
  SWARODAYA_CATEGORIES,
  SWARODAYA_CHAPTERS,
  type SwarodayaCategoryKey,
  type SwarodayaCategoryMeta,
  type SwarodayaChapterKey,
} from '@/lib/swarodayaConstants';
import {
  NAVAGRAHA_SWARA_ROWS,
  RASHI_SWARA_ROWS,
  REVERSE_SWARA_DAYS,
  ROGA_KHETA_ROWS,
  TATTVA_GRAHA_MATRIX,
  WEEKDAY_SWARA_ROWS,
} from '@/lib/swarodayaGrahaGuide';

interface PublicSwarodayaVerse {
  id: string;
  chapter: SwarodayaChapterKey;
  shlokNumber: number;
  category: SwarodayaCategoryKey;
  headingHi?: string;
  headingEn?: string;
  reference?: string;
  originalText: string;
  meaningHi: string;
  meaningEn: string;
  doHi?: string;
  dontHi?: string;
  doEn?: string;
  dontEn?: string;
}

export default function SwarodayaPublicPage() {
  const [verses, setVerses] = useState<PublicSwarodayaVerse[]>([]);
  const [categories, setCategories] = useState<SwarodayaCategoryMeta[]>(SWARODAYA_CATEGORIES);
  const [countsByChapter, setCountsByChapter] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  const [activeChapter, setActiveChapter] = useState<SwarodayaChapterKey | 'all'>('swara');
  const [activeCategory, setActiveCategory] = useState<SwarodayaCategoryKey | 'all'>('all');
  const [lang, setLang] = useState<'hi' | 'en'>('hi');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(40);
  const [showGrahaCharts, setShowGrahaCharts] = useState(false);
  const [showPdfEmbed, setShowPdfEmbed] = useState(false);

  const openGrahaSection = (withPdfPreview = false) => {
    setActiveChapter('all');
    setActiveCategory('graha_swara');
    setShowGrahaCharts(true);
    if (withPdfPreview) setShowPdfEmbed(true);
    setTimeout(() => {
      document.getElementById('graha-swara-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/swarodaya', { cache: 'no-store' });
        const json = await res.json();
        if (!cancelled && json?.success) {
          setVerses(Array.isArray(json.verses) ? json.verses : []);
          if (Array.isArray(json.categories) && json.categories.length > 0) {
            setCategories(json.categories);
          }
          setCountsByChapter(json.countsByChapter || {});
        }
      } catch (err) {
        console.error('Failed to fetch Swarodaya:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const versesInChapter = useMemo(
    () => (activeChapter === 'all' ? verses : verses.filter((v) => v.chapter === activeChapter)),
    [verses, activeChapter]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of versesInChapter) {
      map[v.category] = (map[v.category] || 0) + 1;
    }
    return map;
  }, [versesInChapter]);

  const filteredVerses = useMemo(() => {
    return versesInChapter.filter((v) => {
      if (activeCategory !== 'all' && v.category !== activeCategory) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          v.originalText.toLowerCase().includes(q) ||
          (v.headingHi || '').toLowerCase().includes(q) ||
          (v.headingEn || '').toLowerCase().includes(q) ||
          v.meaningHi.toLowerCase().includes(q) ||
          v.meaningEn.toLowerCase().includes(q) ||
          (v.reference || '').toLowerCase().includes(q) ||
          String(v.shlokNumber).includes(q)
        );
      }
      return true;
    });
  }, [versesInChapter, activeCategory, search]);

  useEffect(() => {
    setVisibleCount(40);
  }, [activeChapter, activeCategory, search]);

  const displayedVerses = useMemo(
    () => filteredVerses.slice(0, visibleCount),
    [filteredVerses, visibleCount]
  );

  const currentChapterMeta =
    activeChapter === 'all'
      ? null
      : SWARODAYA_CHAPTERS.find((b) => b.key === activeChapter) || SWARODAYA_CHAPTERS[0];
  const currentCategoryMeta = categories.find((c) => c.key === activeCategory) || null;

  const handleCopy = (v: PublicSwarodayaVerse) => {
    const chMeta = SWARODAYA_CHAPTERS.find((b) => b.key === v.chapter);
    const heading = lang === 'hi' ? v.headingHi || v.headingEn : v.headingEn || v.headingHi;
    const meaning = lang === 'hi' ? v.meaningHi : v.meaningEn || v.meaningHi;
    const headingLine = heading ? `${heading}\n\n` : '';
    const text = `${headingLine}${v.originalText}\n\n${lang === 'hi' ? 'भावार्थ:' : 'Meaning:'} ${meaning}\n— ${chMeta?.titleEn || 'Pavana Vijaya Swarodaya'} #${v.shlokNumber} (Swar Yoga)`;
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopiedId(v.id);
        setTimeout(() => setCopiedId(null), 1800);
      })
      .catch(() => {});
  };

  return (
    <div lang={lang === 'hi' ? 'hi' : 'en'} className="min-h-screen flex flex-col bg-[#f4f8f9] text-slate-900 font-devanagari">
      <div className="print:hidden">
        <Navigation />
      </div>

      <main className="flex-1 pb-20">
        {/* Hero Header */}
        <section className="bg-gradient-to-br from-[#0f172a] via-[#0e4d52] to-[#065f46] text-white py-8 sm:py-12 px-4 shadow-md">
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-cyan-200">
                  <Wind className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'शिव-पार्वती संवाद • प्राचीन स्वर विज्ञान ग्रंथ' : 'Shiva-Parvati Samvad • Ancient Swara Yoga Text'}</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight !text-white">
                  {lang === 'hi' ? 'पवनविजय स्वरोदय (Swarodaya)' : 'Pavana Vijaya Swarodaya (पवनविजय स्वरोदय)'}
                </h1>
                <p className="text-sm sm:text-base !text-cyan-50/90 max-w-2xl leading-relaxed">
                  {lang === 'hi'
                    ? `इड़ा, पिंगला, सुषुम्ना, पंचतत्त्व, आरोग्य, काल-ज्ञान व नाड़ी-विज्ञान — 8 प्रमुख अध्यायों के संस्कृत श्लोक, विषय-हेडिंग व सरल भावार्थ।`
                    : `8 essential chapters covering Ida, Pingala, Sushumna, Pancha Tattva, Health, Time & Nadis — with Sanskrit verses, topic headings, and Hindi & English meanings.`}
                </p>
              </div>

              {/* Language Switcher + Graha PDF Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 self-start md:self-auto shrink-0 print:hidden">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="/downloads/graha-swar-yoga-guide.pdf"
                    download="Graha-Swar-Yoga-Guide.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold shadow-md transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>{lang === 'hi' ? 'ग्रह व स्वर योग PDF' : 'Graha & Swara PDF'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => openGrahaSection(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs sm:text-sm font-semibold transition cursor-pointer"
                  >
                    <Sun className="w-4 h-4 text-amber-300" />
                    <span>{lang === 'hi' ? 'नवग्रह व वार चार्ट' : 'Graha & Vara Chart'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/25 hover:bg-black/40 text-cyan-100 border border-white/20 text-xs font-medium transition cursor-pointer"
                    title={lang === 'hi' ? 'पेज प्रिंट करें या PDF सेव करें' : 'Print or Save Page as PDF'}
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 bg-black/25 backdrop-blur-md p-1.5 rounded-2xl border border-white/20 self-start sm:self-auto">
                  <Globe className="w-4 h-4 text-cyan-300 ml-2 mr-1" />
                  <button
                    type="button"
                    onClick={() => setLang('hi')}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      lang === 'hi' ? 'bg-cyan-400 text-slate-950 shadow-md' : 'text-white/85 hover:text-white'
                    }`}
                  >
                    हिन्दी
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      lang === 'en' ? 'bg-cyan-400 text-slate-950 shadow-md' : 'text-white/85 hover:text-white'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>
            </div>

            {/* Chapter Tabs (8 Chapters + All) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {SWARODAYA_CHAPTERS.map((ch) => {
                const active = activeChapter === ch.key;
                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => {
                      setActiveChapter(ch.key);
                      setActiveCategory('all');
                    }}
                    className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 border-white shadow-xl scale-[1.01]'
                        : 'bg-white/10 hover:bg-white/20 text-white border-white/20 backdrop-blur-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-bold">
                        {lang === 'hi' ? ch.titleHi : ch.titleEn}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                          active ? 'bg-teal-100 text-teal-800' : 'bg-black/25 text-cyan-200'
                        }`}
                      >
                        {countsByChapter[ch.key] || 0} {lang === 'hi' ? 'श्लोक' : 'verses'}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 leading-snug ${active ? '!text-slate-600' : '!text-cyan-50/85'}`}>
                      {lang === 'hi' ? ch.subtitleHi : ch.subtitleEn}
                    </p>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setActiveChapter('all');
                  setActiveCategory('all');
                }}
                className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                  activeChapter === 'all'
                    ? 'bg-white text-slate-900 border-white shadow-xl scale-[1.01]'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/20 backdrop-blur-xs'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold">
                    {lang === 'hi' ? 'संपूर्ण स्वरोदय ग्रंथ' : 'All 8 Chapters'}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                      activeChapter === 'all' ? 'bg-teal-100 text-teal-800' : 'bg-black/25 text-cyan-200'
                    }`}
                  >
                    {verses.length} {lang === 'hi' ? 'श्लोक' : 'verses'}
                  </span>
                </div>
                <p className={`text-xs mt-1 leading-snug ${activeChapter === 'all' ? '!text-slate-600' : '!text-cyan-50/85'}`}>
                  {lang === 'hi'
                    ? 'सभी अध्यायों के श्लोक, भावार्थ व विषय एक साथ पढ़ें व खोजें'
                    : 'Browse and search verses across all 8 Swarodaya chapters together'}
                </p>
              </button>

              {/* Featured Card inside Chapter Grid: Graha, Vara, Lagna & PDF */}
              <div
                className={`sm:col-span-2 lg:col-span-3 rounded-2xl border p-4 sm:p-5 transition ${
                  activeCategory === 'graha_swara'
                    ? 'bg-gradient-to-r from-amber-50 to-orange-50 text-slate-900 border-amber-300 shadow-xl'
                    : 'bg-gradient-to-r from-amber-500/20 via-teal-900/50 to-emerald-900/60 text-white border-amber-300/60 shadow-lg'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-bold">
                        <Sun className="w-3.5 h-3.5" />
                        {lang === 'hi' ? 'विशेष खंड • पुस्तक पृष्ठ ६९ व PDF' : 'Featured Guide • Book Pg 69 & PDF'}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                          activeCategory === 'graha_swara'
                            ? 'bg-amber-200 text-amber-950'
                            : 'bg-black/30 text-amber-200'
                        }`}
                      >
                        {verses.filter((v) => v.category === 'graha_swara').length || 21}{' '}
                        {lang === 'hi' ? 'श्लोक • ५ तालिकाएँ • ९ पृष्ठ PDF' : 'verses • 5 tables • 9-pg PDF'}
                      </span>
                    </div>
                    <h2
                      className={`text-lg sm:text-xl font-bold ${
                        activeCategory === 'graha_swara' ? '!text-slate-950' : '!text-white'
                      }`}
                    >
                      {lang === 'hi'
                        ? '९. ग्रह, वार, १२ लग्न, संक्रान्ति व रोग-दोष × स्वर योग (PDF सहित)'
                        : '9. Navagraha, Weekdays, 12 Lagnas, Sankranti & Planetary Dosha × Swara Yoga (With PDF)'}
                    </h2>
                    <p
                      className={`text-xs sm:text-sm leading-relaxed ${
                        activeCategory === 'graha_swara' ? '!text-slate-700' : '!text-amber-50/90'
                      }`}
                    >
                      {lang === 'hi'
                        ? 'पिंगला, इड़ा व सुषुम्ना नाड़ी के पाँचों तत्त्वों में सूर्य से राहु तक नवग्रह स्थिति (तत्त्वनिर्णय श्लोक ४६–४८), शुक्ल/कृष्ण पक्ष वार, १२ राशियाँ, ८-दिन विपरीत स्वर व तेज-तत्त्व ग्रह-दोष ("खेट") की सम्पूर्ण तालिका व पुस्तक-शैली PDF।'
                        : 'Complete Navagraha placements across Pingala, Ida & Sushumna Nadis & the 5 Tattvas (Tattva-Nirnaya vv. 46–48), Shukla/Krishna Paksha weekday rules, 12 Zodiac Lagnas, 8-day reverse Swara effects & Tejas Graha dosha guide + downloadable book PDF.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0 print:hidden">
                    <button
                      type="button"
                      onClick={() => openGrahaSection(false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-amber-50 text-slate-950 text-xs sm:text-sm font-bold shadow-md transition cursor-pointer"
                    >
                      <Sun className="w-4 h-4 text-amber-600" />
                      <span>{lang === 'hi' ? 'ग्रह तालिका व श्लोक खोलें' : 'Open Graha Tables & Verses'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openGrahaSection(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-amber-200" />
                      <span>{lang === 'hi' ? 'PDF यहीं पढ़ें' : 'Read PDF Here'}</span>
                    </button>
                    <a
                      href="/downloads/graha-swar-yoga-guide.pdf"
                      download="Graha-Swar-Yoga-Guide.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold shadow-md transition"
                    >
                      <Download className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'PDF डाउनलोड करें' : 'Download PDF'}</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Categories + Search + Verses */}
        <section className="max-w-6xl mx-auto px-4 mt-8 space-y-6">
          <div className="bg-white rounded-3xl border border-teal-200/80 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm sm:text-base font-semibold text-slate-800 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-600" />
                <span>
                  {lang === 'hi'
                    ? `${currentChapterMeta ? currentChapterMeta.titleHi : 'संपूर्ण पवनविजय स्वरोदय'} — ${categories.length} जीवन विषय (श्रेणियाँ)`
                    : `${currentChapterMeta ? currentChapterMeta.titleEn : 'Complete Swarodaya'} — ${categories.length} Practical Categories`}
                </span>
              </h2>

              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'hi' ? 'विषय, श्लोक, नंबर या भावार्थ खोजें...' : 'Search topic, shlok, number or meaning...'}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  activeCategory === 'all'
                    ? 'bg-[#0e4d52] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lang === 'hi' ? `सभी विषय (${versesInChapter.length})` : `All Categories (${versesInChapter.length})`}
              </button>

              {categories.map((cat) => {
                const active = activeCategory === cat.key;
                const cnt = categoryCounts[cat.key] || 0;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => {
                      if (cat.key === 'graha_swara') {
                        setActiveChapter('all');
                        setShowGrahaCharts(true);
                      }
                      setActiveCategory(cat.key);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'bg-teal-50/70 text-teal-950 border border-teal-200/70 hover:bg-teal-100'
                    }`}
                  >
                    {lang === 'hi' ? cat.titleHi : cat.titleEn} ({cnt})
                  </button>
                );
              })}
            </div>

            {currentCategoryMeta && (
              <div className="rounded-2xl bg-gradient-to-br from-teal-50 via-white to-cyan-50 border border-teal-200/80 p-4 space-y-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {lang === 'hi' ? currentCategoryMeta.titleHi : currentCategoryMeta.titleEn}
                  </h3>
                  {(lang === 'hi' ? currentCategoryMeta.descriptionHi : currentCategoryMeta.descriptionEn) && (
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                      {lang === 'hi' ? currentCategoryMeta.descriptionHi : currentCategoryMeta.descriptionEn}
                    </p>
                  )}
                </div>
                {(currentCategoryMeta.doSummaryHi || currentCategoryMeta.doSummaryEn || currentCategoryMeta.dontSummaryHi || currentCategoryMeta.dontSummaryEn) && (
                  <div className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                    {(lang === 'hi' ? currentCategoryMeta.doSummaryHi : currentCategoryMeta.doSummaryEn) && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                        <span className="font-semibold block text-emerald-800 mb-0.5">
                          {lang === 'hi' ? '✅ क्या करें (Do):' : '✅ What to Do:'}
                        </span>
                        {lang === 'hi' ? currentCategoryMeta.doSummaryHi : currentCategoryMeta.doSummaryEn}
                      </div>
                    )}
                    {(lang === 'hi' ? currentCategoryMeta.dontSummaryHi : currentCategoryMeta.dontSummaryEn) && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-950">
                        <span className="font-semibold block text-rose-800 mb-0.5">
                          {lang === 'hi' ? '❌ क्या न करें (Don’t):' : '❌ What Not to Do:'}
                        </span>
                        {lang === 'hi' ? currentCategoryMeta.dontSummaryHi : currentCategoryMeta.dontSummaryEn}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Toggle / Quick Strip for Navagraha & Vara Reference Charts */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 print:hidden">
              <button
                type="button"
                onClick={() => setShowGrahaCharts((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs sm:text-sm font-semibold transition cursor-pointer"
              >
                <Sun className="w-4 h-4 text-amber-600" />
                <span>
                  {lang === 'hi'
                    ? 'नवग्रह × नाड़ी × पंचतत्त्व, वार व लग्न महा-तालिका (पृष्ठ ६९)'
                    : 'Navagraha × Swara Nadi × Pancha Tattva, Weekday & Lagna Master Charts'}
                </span>
                {showGrahaCharts ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              <a
                href="/downloads/graha-swar-yoga-guide.pdf"
                download="Graha-Swar-Yoga-Guide.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0e4d52] hover:bg-[#064e3b] text-white text-xs sm:text-sm font-semibold shadow-xs transition"
              >
                <FileText className="w-4 h-4 text-amber-300" />
                <span>
                  {lang === 'hi'
                    ? 'ग्रह व स्वर योग सम्पूर्ण PDF डाउनलोड करें'
                    : 'Download Full Graha & Swara Guide PDF'}
                </span>
              </a>
            </div>
          </div>

          {(showGrahaCharts || activeCategory === 'graha_swara') && (
            <div id="graha-swara-section" className="bg-white rounded-3xl border border-amber-300/80 shadow-md p-5 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-100 pb-4">
                <div>
                  <span className="inline-block px-3 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold mb-1.5">
                    {lang === 'hi'
                      ? 'पवनविजय स्वरोदय (KSTS 116) • तत्त्वनिर्णय श्लोक ४६–५१ व स्वर-प्रकरण'
                      : 'Pavana Vijaya Swarodaya (KSTS 116) • Tattva-Nirnaya & Swara Prakarana'}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                    {lang === 'hi'
                      ? 'नवग्रह, वार, १२ लग्न व रोग-दोष × स्वर योग तालिका'
                      : 'Navagraha, Weekday, 12 Lagnas & Graha-Dosha × Swara Yoga Tables'}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setShowPdfEmbed((prev) => !prev)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-amber-300" />
                    <span>
                      {showPdfEmbed
                        ? lang === 'hi'
                          ? 'PDF व्यूअर बंद करें'
                          : 'Hide PDF Viewer'
                        : lang === 'hi'
                          ? 'PDF यहीं खोलें'
                          : 'Open PDF Inline'}
                    </span>
                  </button>
                  <a
                    href="/downloads/graha-swar-yoga-guide.pdf"
                    download="Graha-Swar-Yoga-Guide.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-bold shadow-sm transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>{lang === 'hi' ? 'पुस्तक-शैली PDF डाउनलोड' : 'Download Book PDF'}</span>
                  </a>
                </div>
              </div>

              {showPdfEmbed && (
                <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/40 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-amber-950 px-1">
                    <span>
                      {lang === 'hi'
                        ? 'पवनविजय स्वरोदय — ग्रह व स्वर योग PDF (9 पृष्ठ)'
                        : 'Pavana Vijaya Swarodaya — Graha & Swara Yoga PDF (9 Pages)'}
                    </span>
                    <a
                      href="/downloads/graha-swar-yoga-guide.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-800 underline"
                    >
                      {lang === 'hi' ? 'नई टैब में खोलें' : 'Open in New Tab'}
                    </a>
                  </div>
                  <iframe
                    src="/downloads/graha-swar-yoga-guide.pdf"
                    title="Graha & Swara Yoga Book PDF"
                    className="w-full h-[640px] rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              )}

              {/* 1. Tattva x Nadi x Navagraha Matrix */}
              <div className="space-y-2.5">
                <h3 className="text-sm sm:text-base font-bold text-[#0e4d52]">
                  {lang === 'hi'
                    ? '१. पञ्चतत्त्व के अनुसार पिंगला, इड़ा व सुषुम्ना में ग्रह-स्थिति (श्लोक ४६–५१)'
                    : '1. Planetary Placements by Pancha Tattva & Nadi (Ch. 2, Verses 46–51)'}
                </h3>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-[#0e4d52] text-white">
                        <th className="p-3 font-semibold">{lang === 'hi' ? 'पञ्चतत्त्व' : 'Pancha Tattva'}</th>
                        <th className="p-3 font-semibold">{lang === 'hi' ? 'पिंगला / सूर्य (दायाँ)' : 'Pingala (Right)'}</th>
                        <th className="p-3 font-semibold">{lang === 'hi' ? 'इड़ा / चन्द्र (बायाँ)' : 'Ida (Left)'}</th>
                        <th className="p-3 font-semibold">{lang === 'hi' ? 'सुषुम्ना (मध्य)' : 'Sushumna (Center)'}</th>
                        <th className="p-3 font-semibold">{lang === 'hi' ? 'फल व संकेत (श्लोक ४९–५१)' : 'Effect (vv. 49–51)'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {TATTVA_GRAHA_MATRIX.map((row) => (
                        <tr key={row.tattvaKey} className="border-t border-slate-200 odd:bg-white even:bg-slate-50/70">
                          <td className="p-3 font-semibold text-slate-900">{lang === 'hi' ? row.tattvaHi : row.tattvaEn}</td>
                          <td className="p-3 text-slate-800">{lang === 'hi' ? row.pingalaGrahaHi : row.pingalaGrahaEn}</td>
                          <td className="p-3 text-slate-800">{lang === 'hi' ? row.idaGrahaHi : row.idaGrahaEn}</td>
                          <td className="p-3 text-slate-800">{lang === 'hi' ? row.sushumnaGrahaHi : row.sushumnaGrahaEn}</td>
                          <td className="p-3 text-slate-600">{lang === 'hi' ? row.resultHi : row.resultEn}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 2. Planet-by-Planet Breakdown */}
              <div className="space-y-2.5">
                <h3 className="text-sm sm:text-base font-bold text-[#0e4d52]">
                  {lang === 'hi'
                    ? '२. नवग्रह वार (सूर्य से राहु व केतु टिप्पणी) सारणी'
                    : '2. Planet-by-Planet Swara Tattva Guide'}
                </h3>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-800 text-white">
                        <th className="p-3 font-semibold">{lang === 'hi' ? 'ग्रह' : 'Planet'}</th>
                        <th className="p-3 font-semibold">{lang === 'hi' ? 'पिंगला तत्त्व' : 'In Pingala'}</th>
                        <th className="p-3 font-semibold">{lang === 'hi' ? 'इड़ा तत्त्व' : 'In Ida'}</th>
                        <th className="p-3 font-semibold">{lang === 'hi' ? 'सुषुम्ना तत्त्व' : 'In Sushumna'}</th>
                        <th className="p-3 font-semibold">{lang === 'hi' ? 'स्वर योग में भूमिका' : 'Role in Swara Yoga'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {NAVAGRAHA_SWARA_ROWS.map((row) => (
                        <tr key={row.planetEn} className="border-t border-slate-200 odd:bg-white even:bg-slate-50/70">
                          <td className="p-3 font-semibold text-slate-900 whitespace-nowrap">{lang === 'hi' ? row.planetHi : row.planetEn}</td>
                          <td className="p-3 text-slate-700">{lang === 'hi' ? row.pingalaTattvaHi : row.pingalaTattvaEn}</td>
                          <td className="p-3 text-slate-700">{lang === 'hi' ? row.idaTattvaHi : row.idaTattvaEn}</td>
                          <td className="p-3 text-slate-700">{lang === 'hi' ? row.sushumnaTattvaHi : row.sushumnaTattvaEn}</td>
                          <td className="p-3 text-slate-600">{lang === 'hi' ? row.roleHi : row.roleEn}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 3. Weekday & Paksha + 12 Rashi Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <div className="space-y-2.5">
                  <h3 className="text-sm sm:text-base font-bold text-[#0e4d52]">
                    {lang === 'hi'
                      ? '३. वार, पक्ष व सूर्योदय-सूर्यास्त स्वर नियम'
                      : '3. Weekdays, Paksha & Daily Swara Rules'}
                  </h3>
                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-teal-900 text-white">
                          <th className="p-2.5 font-semibold">{lang === 'hi' ? 'वार / पक्ष' : 'Day / Phase'}</th>
                          <th className="p-2.5 font-semibold">{lang === 'hi' ? 'शुभ नाड़ी' : 'Favorable Swara'}</th>
                          <th className="p-2.5 font-semibold">{lang === 'hi' ? 'परिणाम' : 'Guidance'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {WEEKDAY_SWARA_ROWS.map((row) => (
                          <tr key={row.daysEn} className="border-t border-slate-200 odd:bg-white even:bg-teal-50/30">
                            <td className="p-2.5 font-semibold text-slate-900">
                              <div>{lang === 'hi' ? row.daysHi : row.daysEn}</div>
                              <div className="text-[11px] font-normal text-teal-700">{row.shlokRef}</div>
                            </td>
                            <td className="p-2.5 text-slate-800">{lang === 'hi' ? row.favorableNadiHi : row.favorableNadiEn}</td>
                            <td className="p-2.5 text-slate-600">{lang === 'hi' ? row.guidanceHi : row.guidanceEn}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2.5">
                    <h3 className="text-sm sm:text-base font-bold text-[#0e4d52]">
                      {lang === 'hi'
                        ? '४. १२ लग्न / राशियाँ व स्वर नियम (श्लोक ६७–६८)'
                        : '4. 12 Zodiac Signs (Lagna) & Swara (vv. 67–68)'}
                    </h3>
                    <div className="overflow-x-auto rounded-2xl border border-slate-200">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-teal-900 text-white">
                            <th className="p-2.5 font-semibold">{lang === 'hi' ? 'नाड़ी' : 'Nadi'}</th>
                            <th className="p-2.5 font-semibold">{lang === 'hi' ? 'शुभ राशियाँ / लग्न' : 'Auspicious Rashis'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {RASHI_SWARA_ROWS.map((row) => (
                            <tr key={row.nadiEn} className="border-t border-slate-200 odd:bg-white even:bg-slate-50/60">
                              <td className="p-2.5 font-semibold text-slate-900">
                                <div>{lang === 'hi' ? row.nadiHi : row.nadiEn}</div>
                                <div className="text-[11px] font-normal text-slate-500">{lang === 'hi' ? row.natureHi : row.natureEn}</div>
                              </td>
                              <td className="p-2.5 text-slate-700">{lang === 'hi' ? row.signsHi : row.signsEn}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm sm:text-base font-bold text-[#0e4d52]">
                      {lang === 'hi'
                        ? '५. रोग-प्रश्न में ग्रह-दोष ("तेजसी खेट") व उपाय'
                        : '5. Illness Diagnosis & Planetary Dosha (Ch. 7, v. 1)'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {ROGA_KHETA_ROWS.map((row) => (
                        <div key={row.tattvaEn} className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200">
                          <span className="font-bold text-amber-950 block">{lang === 'hi' ? row.tattvaHi : row.tattvaEn}</span>
                          <span className="text-slate-700">{lang === 'hi' ? row.causeHi : row.causeEn}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 6. 8-day Reverse Swara Effects */}
              <div className="space-y-2">
                <h3 className="text-sm sm:text-base font-bold text-rose-800">
                  {lang === 'hi'
                    ? '६. लगातार विपरीत स्वर चलने के ८ दिवसीय संकेत (श्लोक ७५–७७)'
                    : '6. Multi-Day Reverse Swara Indicators (vv. 75–77)'}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {REVERSE_SWARA_DAYS.map((d) => (
                    <div key={d.dayEn} className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200/80">
                      <span className="font-bold text-rose-900 block">{lang === 'hi' ? d.dayHi : d.dayEn}</span>
                      <span className="text-slate-700">{lang === 'hi' ? d.effectHi : d.effectEn}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-600 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-teal-700" />
              <span className="text-sm font-semibold">
                {lang === 'hi' ? 'पवनविजय स्वरोदय लोड हो रहा है...' : 'Loading Pavana Vijaya Swarodaya...'}
              </span>
            </div>
          ) : filteredVerses.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
              <p className="text-base font-semibold text-slate-700">
                {lang === 'hi'
                  ? 'इस अध्याय और विषय में अभी कोई श्लोक नहीं मिला।'
                  : 'No verses matched this chapter & category filter.'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'hi'
                  ? 'कृपया "सभी विषय" या "संपूर्ण स्वरोदय ग्रंथ" चुनकर देखें।'
                  : 'Try selecting "All Categories" or "All 8 Chapters".'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
                <span>
                  {lang === 'hi'
                    ? `दिखाए जा रहे हैं: ${displayedVerses.length} / ${filteredVerses.length} श्लोक`
                    : `Showing ${displayedVerses.length} of ${filteredVerses.length} verses`}
                </span>
                {filteredVerses.length > visibleCount && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredVerses.length)}
                    className="font-semibold text-[#0e4d52] hover:underline cursor-pointer"
                  >
                    {lang === 'hi' ? `सभी ${filteredVerses.length} श्लोक एक साथ देखें` : `Show all ${filteredVerses.length}`}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                {displayedVerses.map((v) => {
                  const catMeta = categories.find((c) => c.key === v.category);
                  const chMeta = SWARODAYA_CHAPTERS.find((b) => b.key === v.chapter);
                  const heading = lang === 'hi' ? v.headingHi || v.headingEn : v.headingEn || v.headingHi;
                  const hasEn = Boolean(v.meaningEn && v.meaningEn.trim());
                  const meaning = lang === 'hi' ? v.meaningHi : hasEn ? v.meaningEn : v.meaningHi;
                  const doText = lang === 'hi' ? v.doHi : v.doEn;
                  const dontText = lang === 'hi' ? v.dontHi : v.dontEn;

                  return (
                    <article
                      key={v.id}
                      className="bg-white rounded-3xl border border-teal-200/80 shadow-sm hover:shadow-md transition p-5 sm:p-6 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-full bg-[#0e4d52] text-white text-xs font-semibold font-devanagari">
                              {lang === 'hi' ? `${chMeta?.titleHi} #${v.shlokNumber}` : `${chMeta?.titleEn} #${v.shlokNumber}`}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-950 border border-teal-200 text-xs font-medium font-devanagari">
                              {lang === 'hi' ? catMeta?.titleHi || v.category : catMeta?.titleEn || v.category}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(v)}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition shrink-0 cursor-pointer"
                            title={lang === 'hi' ? 'कॉपी करें' : 'Copy verse'}
                          >
                            {copiedId === v.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>

                        {heading && (
                          <div className="px-3.5 py-2.5 rounded-xl bg-cyan-50/70 border border-cyan-200/70">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-teal-800 mb-0.5">
                              {lang === 'hi' ? 'इस श्लोक का विषय / संदेश' : 'Key Message / Topic'}
                            </span>
                            <h3 className="font-devanagari text-[15px] sm:text-base font-semibold text-slate-900 leading-snug">
                              {heading}
                            </h3>
                          </div>
                        )}

                        <div className="rounded-2xl bg-gradient-to-br from-teal-50/90 to-cyan-50/40 border border-teal-200/70 p-4">
                          <p
                            lang="sa"
                            className="font-devanagari text-[17px] sm:text-[18px] font-medium text-slate-900 whitespace-pre-line leading-[1.85]"
                          >
                            {v.originalText}
                          </p>
                          {v.reference && (
                            <p className="text-[11px] font-medium text-teal-700 mt-2">— {v.reference}</p>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-teal-800 font-devanagari">
                            {lang === 'hi' ? 'सरल भावार्थ' : hasEn ? 'Meaning' : 'Bhavarth (Hindi)'}
                          </h4>
                          <p className="font-devanagari text-[15px] font-normal text-slate-700 leading-[1.75]">{meaning}</p>
                        </div>
                      </div>

                      {(doText || dontText) && (
                        <div className="pt-3 border-t border-slate-100 grid gap-2 text-[13px] font-devanagari leading-relaxed">
                          {doText && (
                            <p className="text-emerald-900 bg-emerald-50/80 px-3 py-2 rounded-xl border border-emerald-200/70">
                              <span className="font-semibold">{lang === 'hi' ? '✅ करें: ' : '✅ Do: '}</span>
                              {doText}
                            </p>
                          )}
                          {dontText && (
                            <p className="text-rose-900 bg-rose-50/80 px-3 py-2 rounded-xl border border-rose-200/70">
                              <span className="font-semibold">{lang === 'hi' ? '❌ न करें: ' : '❌ Don’t: '}</span>
                              {dontText}
                            </p>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {filteredVerses.length > visibleCount && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 40)}
                    className="px-6 py-3 rounded-2xl bg-[#0e4d52] hover:bg-[#064e3b] text-white text-sm font-semibold shadow-md transition cursor-pointer"
                  >
                    {lang === 'hi'
                      ? `अगले 40 श्लोक दिखाएं (${filteredVerses.length - visibleCount} शेष)`
                      : `Load Next 40 (${filteredVerses.length - visibleCount} more)`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleCount(filteredVerses.length)}
                    className="px-5 py-3 rounded-2xl bg-teal-100 hover:bg-teal-200 text-teal-950 border border-teal-300 text-sm font-semibold transition cursor-pointer"
                  >
                    {lang === 'hi' ? `सभी ${filteredVerses.length} श्लोक खोलें` : `Show All ${filteredVerses.length}`}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <div className="print:hidden">
        <Footer />
      </div>
    </div>
  );
}
