import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Building2,
  Calculator, Calendar, MapPin, RotateCw,
  TrendingUp
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import HeroSkylineBackdrop from '../components/HeroSkylineBackdrop';
import HeroMalaysiaMap from '../components/HeroMalaysiaMap';
import HousingComparison from '../components/HousingComparison';

/* ----------------------------------------------------------------
   Smooth rAF count-up hook (respects prefers-reduced-motion)
---------------------------------------------------------------- */
function useCountUp(target, duration = 900) {
  const numericTarget = Number(target) || 0;
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (numericTarget <= 0) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId;
    if (prefersReduced) {
      rafId = requestAnimationFrame(() => setDisplayValue(numericTarget));
      return () => cancelAnimationFrame(rafId);
    }

    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.max(0, Math.min(1, (now - startTime) / duration));
      // Ease-out cubic for snappy yet gentle settling
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.max(0, Math.round(numericTarget * eased)));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [numericTarget, duration]);

  return numericTarget <= 0 ? 0 : displayValue;
}

/* ----------------------------------------------------------------
   Reusable skeleton block — soft shimmering placeholder
---------------------------------------------------------------- */
function Skeleton({ className = '' }) {
  return (
    <div className={`relative overflow-hidden rounded-md bg-slate-200/70 dark:bg-raised ${className}`}>
      <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/70 dark:via-ink/10 to-transparent animate-[shimmer_1.6s_infinite]" />
    </div>
  );
}

/* ----------------------------------------------------------------
   Property-type image mapping & resilient fallback segments
---------------------------------------------------------------- */
const FALLBACK_SEGMENTS = [
  {
    type: 'Sewa Rumah Kondominium',
    count: 212515,
    share_pct: 41.1,
    median_rent: 2300,
    median_bedrooms: 3,
    median_bathrooms: 2,
    median_size: 1050,
  },
  {
    type: 'Sewa Rumah Pangsapuri Khidmat',
    count: 198698,
    share_pct: 38.4,
    median_rent: 2300,
    median_bedrooms: 2,
    median_bathrooms: 2,
    median_size: 850,
  },
  {
    type: 'Sewa Rumah Pangsapuri',
    count: 50496,
    share_pct: 9.8,
    median_rent: 1350,
    median_bedrooms: 3,
    median_bathrooms: 2,
    median_size: 850,
  },
  {
    type: 'Sewa Rumah Teres Dua Tingkat',
    count: 32836,
    share_pct: 6.3,
    median_rent: 2100,
    median_bedrooms: 4,
    median_bathrooms: 3,
    median_size: 1650,
  },
  {
    type: 'Sewa Rumah Pangsa',
    count: 5460,
    share_pct: 1.1,
    median_rent: 800,
    median_bedrooms: 3,
    median_bathrooms: 1,
    median_size: 650,
  },
  {
    type: 'Sewa Rumah Bandar',
    count: 2375,
    share_pct: 0.5,
    median_rent: 1600,
    median_bedrooms: 3,
    median_bathrooms: 2,
    median_size: 1200,
  },
];

const AI_PREVIEW_SAMPLES = [
  'Petaling • 3 Bilik → RM 1,850',
  'Timur Laut • 2 Bilik → RM 1,650',
  'Johor Bahru • 3 Bilik → RM 1,750',
];

const TICKER_MONTH_FORMAT = new Intl.DateTimeFormat('ms-MY', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const TICKER_PERCENT_FORMAT = new Intl.NumberFormat('ms-MY', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatTickerMonth(month) {
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return '';
  return TICKER_MONTH_FORMAT.format(new Date(`${month}-01T00:00:00Z`));
}

function TickerMovement({ percent }) {
  const displayPercent = percent === null ? '' : `${TICKER_PERCENT_FORMAT.format(Math.abs(percent))}%`;
  let label = 'Perubahan median sewa bulanan tidak tersedia';
  let symbol = '—';
  let color = 'text-muted';

  if (percent > 0) {
    label = `Median sewa bulanan naik ${displayPercent}`;
    symbol = `▲ +${displayPercent}`;
    color = 'text-rose-700 dark:text-rose-300';
  } else if (percent < 0) {
    label = `Median sewa bulanan turun ${displayPercent}`;
    symbol = `▼ −${displayPercent}`;
    color = 'text-emerald-700 dark:text-emerald-300';
  } else if (percent === 0) {
    label = 'Median sewa bulanan tidak berubah';
    symbol = `= ${displayPercent}`;
    color = 'text-copy';
  }

  return (
    <span className={`font-semibold tabular-nums ${color}`} title={label}>
      <span aria-hidden="true">{symbol}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

function Home() {
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    medianRent: 0,
    totalListings: 0,
    totalStates: 0,
    totalDistricts: 0,
  });
  const [heatmapDistricts, setHeatmapDistricts] = useState([]);
  const [heatmapHotspots, setHeatmapHotspots] = useState([]);
  const [comparisonPeriod, setComparisonPeriod] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statsError, setStatsError] = useState(false);
  const [dateRange, setDateRange] = useState('');
  const [segmentsData, setSegmentsData] = useState({ totalListings: 0, segments: [] });
  const [segmentsLoading, setSegmentsLoading] = useState(true);
  const [segmentsFallback, setSegmentsFallback] = useState(false);
  const [syncedDistrict, setSyncedDistrict] = useState(null);
  const [spotlightHub, setSpotlightHub] = useState(null);
  const [aiPreviewIdx, setAiPreviewIdx] = useState(0);

  const loadSegments = useCallback(() => {
    return apiFetch('/home-segments')
      .then((data) => {
        if (Array.isArray(data?.segments) && data.segments.length > 0) {
          setSegmentsData({
            totalListings: Number(data.total_listings || 0),
            segments: data.segments,
          });
          setSegmentsFallback(false);
        } else {
          setSegmentsData({ totalListings: 0, segments: FALLBACK_SEGMENTS });
          setSegmentsFallback(true);
        }
      })
      .catch((err) => {
        console.warn('Home segments unavailable, using reference breakdown:', err);
        setSegmentsData({ totalListings: 0, segments: FALLBACK_SEGMENTS });
        setSegmentsFallback(true);
      })
      .finally(() => setSegmentsLoading(false));
  }, []);

  const fetchHomeData = useCallback(() => {
    apiFetch('/stats')
      .then((data) =>
        setStats({
          medianRent: data.median_rent || 0,
          totalListings: data.total_listings || 0,
          totalStates: data.total_states || 0,
          totalDistricts: data.total_districts || 0,
        })
      )
      .catch((err) => {
        console.warn('Stats unavailable:', err);
        setStatsError(true);
      })
      .finally(() => setLoading(false));

    apiFetch('/portal-metadata')
      .then((data) => {
        const r = data?.date_range;
        if (r && r !== 'Date Not Available') setDateRange(r);
      })
      .catch((err) => console.warn('Failed to load portal metadata:', err));

    apiFetch('/heatmap-stats')
      .then((data) => {
        if (Array.isArray(data?.districts)) {
          setHeatmapDistricts(data.districts);
        }
        if (Array.isArray(data?.hotspots)) {
          setHeatmapHotspots(data.hotspots);
        }
        setComparisonPeriod(data?.comparison_period ?? null);
      })
      .catch((err) => console.warn('Hero map stats unavailable:', err));

    loadSegments();
  }, [loadSegments]);

  const handleRetryStats = () => {
    setLoading(true);
    setStatsError(false);
    setSegmentsLoading(true);
    setSegmentsFallback(false);
    fetchHomeData();
  };

  useEffect(() => {
    fetchHomeData();
  }, [fetchHomeData]);

  useEffect(() => {
    const timer = setInterval(() => {
      setAiPreviewIdx((prev) => (prev + 1) % AI_PREVIEW_SAMPLES.length);
    }, 3600);
    return () => clearInterval(timer);
  }, []);

  const formatNumber = (num) => {
    if (num === undefined || num === null) return '0';
    return Number(num).toLocaleString();
  };

  const districtCount = stats.totalDistricts || heatmapDistricts.length;

  // Animated count-up values
  const animMedianRent = useCountUp(stats.medianRent, 900);
  const animTotalListings = useCountUp(stats.totalListings, 1100);
  const animTotalStates = useCountUp(stats.totalStates, 750);
  const animDistrictCount = useCountUp(districtCount, 900);

  const guidedDirectory = useMemo(
    () => [
      {
        num: '01',
        title: 'Teroka Pasaran',
        to: '/explorer',
        desc: 'Carian mengikut negeri, daerah, dan jenis kediaman dengan kluster peta serta analisis pasaran AI.',
      },
      {
        num: '02',
        title: 'Gambaran Kebangsaan',
        to: '/overview',
        desc: 'Papan pemuka kemampuan perumahan negara serta taburan kadar sewa merentas negeri dan daerah.',
      },
      {
        num: '03',
        title: 'Peramal AI',
        to: '/forecasting',
        desc: 'Simulasi dan bandingkan anggaran sewa bulanan berdasarkan ciri fizikal, lokasi, dan kemudahan.',
      },
      {
        num: '04',
        title: 'Penjelajah Data',
        to: '/dataviewer',
        desc: 'Tapis, isih, dan eksport rekod penyenaraian rumah sewa terperinci ke dalam format CSV.',
      },
    ],
    []
  );

  const comparisonMonth = formatTickerMonth(comparisonPeriod?.month);
  const previousMonth = formatTickerMonth(comparisonPeriod?.previous_month);
  const hasComparisonPeriod = Boolean(comparisonMonth && previousMonth);

  // Keep the most active districts ranked by overall listing count.
  const topDistrictTicker = useMemo(() => {
    return [...heatmapDistricts]
      .filter((d) => Number(d.median_price || 0) > 0)
      .sort((a, b) => Number(b.listing_count || 0) - Number(a.listing_count || 0))
      .slice(0, 10)
      .map((d) => {
        const price = Number(d.median_price || 0);
        const income = Number(d.median_income || 0);
        const ratio = income > 0 ? (price / income) * 100 : 0;
        return {
          name: d.name,
          state: d.parent_state || d.state || '',
          price,
          ratio,
          momPct: hasComparisonPeriod && Number.isFinite(d.mom_pct) ? d.mom_pct : null,
        };
      });
  }, [hasComparisonPeriod, heatmapDistricts]);

  const handleTickerClick = (item) => {
    const params = new URLSearchParams({
      state: item.state,
      district: item.name,
    });
    navigate(`/explorer?${params.toString()}`);
  };

  return (
    <div className="flex-1 relative overflow-hidden flex flex-col">
      <section className="relative min-h-[calc(100vh-5rem)] flex flex-col justify-between overflow-hidden">
        <HeroSkylineBackdrop activePrice={syncedDistrict?.price || spotlightHub?.stat?.price || stats.medianRent} />

        <div className="relative z-10 flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-7 lg:pt-8 lg:pb-8 flex flex-col gap-6 justify-between">

          {/* Main Hero Workspace */}
          <div className="flex-1 flex flex-col justify-start lg:pt-2">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-10 items-center">

              {/* Left Open Stack (Hero Title + National Median Affordability + KPIs + Quick Links) */}
              <div className="lg:col-span-5 xl:col-span-4 flex flex-col divide-y divide-slate-900/10 dark:divide-line">

                {/* Hero Title + National Median Affordability Block */}
                <div
                  className="pb-4 flex flex-col gap-3.5 animate-fade-up"
                  style={{ animationDelay: '60ms' }}
                >
                  <h1 className="text-2xl sm:text-3xl lg:text-[2.15rem] font-extrabold text-ink tracking-tight leading-[1.12]">
                    <span className="block">Menelusuri</span>
                    <span className="block text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 dark:from-indigo-300 to-blue-500 dark:to-blue-300">
                      Corak dan Taburan
                    </span>
                    <span className="block text-transparent bg-clip-text bg-gradient-to-r from-blue-600 dark:from-blue-300 via-sky-600 dark:via-sky-300 to-teal-500 dark:to-teal-300">
                      Harga Sewa Rumah
                    </span>
                  </h1>
                </div>

                {/* 2-Column KPI Row */}
                <div
                  className="py-4 grid grid-cols-2 gap-6 animate-fade-up"
                  style={{ animationDelay: '190ms' }}
                >
                  {/* Sewa Median */}
                  <div className="text-left">
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-copy uppercase tracking-wider">
                        <TrendingUp size={13} className="text-indigo-600 dark:text-brand" />
                        Sewa Median
                      </span>
                      {statsError && (
                        <button
                          type="button"
                          onClick={handleRetryStats}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 dark:text-brand hover:underline"
                        >
                          <RotateCw size={10} /> Cuba lagi
                        </button>
                      )}
                    </div>
                    {loading ? (
                      <Skeleton className="h-7 w-28 my-1" />
                    ) : (
                      <p className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight leading-none tabular-nums">
                        {statsError ? '—' : `RM ${formatNumber(animMedianRent)}`}
                      </p>
                    )}
                    <div className="mt-1.5">
                      {dateRange ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-brand">
                          <Calendar size={11} /> {dateRange}
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted font-medium">Penengah kebangsaan</span>
                      )}
                    </div>
                  </div>

                  {/* Penyenaraian -> /dataviewer */}
                  <button
                    type="button"
                    onClick={() => navigate('/dataviewer')}
                    className="text-left group cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-copy uppercase tracking-wider">
                        <Building2 size={13} className="text-teal-600 dark:text-teal-300" />
                        Iklan Sah
                      </span>
                      <ArrowUpRight
                        size={14}
                        className="text-slate-400 dark:text-muted group-hover:text-teal-600 dark:group-hover:text-teal-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200"
                      />
                    </div>
                    {loading ? (
                      <Skeleton className="h-7 w-24 my-1" />
                    ) : (
                      <p className="text-xl sm:text-2xl font-extrabold text-ink group-hover:text-teal-700 dark:group-hover:text-teal-300 tracking-tight leading-none tabular-nums transition-colors">
                        {statsError ? '—' : formatNumber(animTotalListings)}
                      </p>
                    )}
                    <p className="text-[11px] text-muted group-hover:text-teal-700 dark:group-hover:text-teal-300 font-medium mt-1.5 transition-colors">
                      Janaan Data →
                    </p>
                  </button>
                </div>

                {/* Bottom Quick-Link Row */}
                <div
                  className="pt-4 grid grid-cols-2 gap-6 animate-fade-up"
                  style={{ animationDelay: '270ms' }}
                >
                  <button
                    type="button"
                    onClick={() => navigate('/overview')}
                    className="text-left group cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-copy uppercase tracking-wider">
                        <MapPin size={13} className="text-indigo-600 dark:text-brand" />
                        Liputan
                      </span>
                      <ArrowUpRight
                        size={14}
                        className="text-slate-400 dark:text-muted group-hover:text-indigo-600 dark:group-hover:text-brand group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200"
                      />
                    </div>
                    {loading ? (
                      <Skeleton className="h-6 w-28 my-1" />
                    ) : (
                      <p className="text-base sm:text-lg font-extrabold text-ink group-hover:text-indigo-700 dark:group-hover:text-brand leading-tight tabular-nums transition-colors">
                        {statsError ? '—' : `${formatNumber(animTotalStates)} Negeri • ${formatNumber(animDistrictCount)} Daerah`}
                      </p>
                    )}
                    <p className="text-[11px] text-muted group-hover:text-indigo-700 dark:group-hover:text-brand font-medium mt-1 transition-colors">
                      Analisis Kemampuan →
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/forecasting')}
                    className="text-left group cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-copy uppercase tracking-wider">
                        <Calculator size={13} className="text-purple-600 dark:text-purple-300" />
                        Ramalan AI
                      </span>
                      <ArrowUpRight
                        size={14}
                        className="text-slate-400 dark:text-muted group-hover:text-purple-600 dark:group-hover:text-purple-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200"
                      />
                    </div>
                    <p className="text-base sm:text-lg font-extrabold text-ink group-hover:text-purple-700 dark:group-hover:text-purple-300 leading-tight transition-colors">
                      Anggar Sewa Rumah
                    </p>
                    <p
                      key={aiPreviewIdx}
                      className="text-[11px] text-purple-600 dark:text-purple-300 font-semibold mt-1 tabular-nums animate-in fade-in duration-300"
                    >
                      {AI_PREVIEW_SAMPLES[aiPreviewIdx]}
                    </p>
                  </button>
                </div>
              </div>

              {/* Right Showcase: Borderless Floating Malaysia Choropleth */}
              <div
                className="lg:col-span-7 xl:col-span-8 flex flex-col justify-center animate-fade-up"
                style={{ animationDelay: '140ms' }}
              >
                <HeroMalaysiaMap
                  districtsData={heatmapDistricts}
                  hotspotsData={heatmapHotspots}
                  defaultMode="affordability"
                  externalHighlight={syncedDistrict}
                  onSpotlightChange={setSpotlightHub}
                />
              </div>

            </div>
          </div>

          {/* 3. Live Borderless District Rent Ticker (pause on hover) */}
          {topDistrictTicker.length > 0 && (
            <div
              className="pt-3 border-t border-slate-900/10 dark:border-line flex flex-col gap-2 overflow-hidden animate-fade-up sm:flex-row sm:items-center sm:gap-4"
              style={{ animationDelay: '340ms' }}
              role="group"
              aria-labelledby="district-ticker-heading"
              aria-describedby={hasComparisonPeriod ? 'district-ticker-comparison' : undefined}
            >
              <div className="shrink-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted" id="district-ticker-heading">Daerah Aktif</span>
                  {comparisonPeriod?.preview === true && (
                    <span className="text-[10px] font-semibold text-amber-800 dark:text-amber-300">Contoh Perubahan Sewa</span>
                  )}
                </div>
                {hasComparisonPeriod && (
                  <p className="text-[10px] leading-tight text-muted" id="district-ticker-comparison">
                    Median sewa bulanan: {comparisonMonth} berbanding {previousMonth}
                    <span className="sr-only">. Nilai RM ialah median keseluruhan.</span>
                  </p>
                )}
              </div>

              <div
                className="relative min-w-0 flex-1 overflow-hidden motion-reduce:overflow-x-auto"
                style={{
                  maskImage: 'linear-gradient(to right, transparent, black 4%, black 96%, transparent)',
                  WebkitMaskImage: 'linear-gradient(to right, transparent, black 4%, black 96%, transparent)',
                }}
              >
                <div className="flex w-max items-center animate-marquee hover-pause focus-within:[animation-play-state:paused]">
                  {[0, 1].map((dupIdx) => (
                    <div key={dupIdx} className={`flex shrink-0 items-center ${dupIdx === 1 ? 'motion-reduce:hidden' : ''}`}>
                      {topDistrictTicker.map((item) => (
                        <button
                          key={`${dupIdx}-${item.state}-${item.name}`}
                          type="button"
                          onMouseEnter={() => setSyncedDistrict(item)}
                          onMouseLeave={() => setSyncedDistrict(null)}
                          onFocus={() => setSyncedDistrict(item)}
                          onBlur={() => setSyncedDistrict(null)}
                          onClick={() => handleTickerClick(item)}
                          className="inline-flex items-center gap-2 pr-6 text-xs text-copy hover:text-indigo-700 dark:hover:text-brand transition-colors cursor-pointer whitespace-nowrap group"
                        >
                          <span className="font-semibold group-hover:underline">{item.name}</span>
                          <span className="font-extrabold text-ink group-hover:text-indigo-700 dark:group-hover:text-brand tabular-nums" title="Median sewa keseluruhan">
                            RM {formatNumber(item.price)}
                          </span>
                          <TickerMovement percent={item.momPct} />
                          <span aria-hidden="true" className="text-slate-300 dark:text-muted pl-3">•</span>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>
      </section>

      {/* Below-the-fold Borderless Editorial Sections */}
      <div className="relative border-t border-slate-900/10 dark:border-line bg-gradient-to-b from-white dark:from-panel via-[#fcfcfd] dark:via-page to-[#f8fafc] dark:to-page">
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8">

          <HousingComparison
            segments={segmentsData.segments}
            loading={segmentsLoading}
            fallback={segmentsFallback}
            nationalRent={stats.medianRent}
          />

          {/* Section 02 — Mula di Sini (4-Row Numbered Guided Directory) */}
          <section aria-labelledby="section-directory-heading" className="py-12 lg:py-16 border-t border-slate-900/10 dark:border-line space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="space-y-1">
                <span className="inline-block text-[11px] font-mono font-bold tracking-widest uppercase text-indigo-500 dark:text-brand">
                  02 · Direktori Modul
                </span>
                <h2
                  id="section-directory-heading"
                  className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight"
                >
                  Mula di Sini
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-copy">
                Pilih modul analitik mengikut keperluan semakan harga sewa dan kemampuan.
              </p>
            </div>

            <div className="divide-y divide-slate-900/10 dark:divide-line border-t border-b border-slate-900/10 dark:border-line">
              {guidedDirectory.map((item) => (
                <Link
                  key={item.num}
                  to={item.to}
                  className="group py-4 sm:py-5 px-2 -mx-2 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-indigo-50/45 dark:hover:bg-brand-soft transition-colors"
                >
                  <div className="flex items-baseline sm:items-center gap-4 sm:gap-8 min-w-0">
                    <span className="text-xs sm:text-sm font-mono font-bold text-indigo-500 dark:text-brand shrink-0 tabular-nums">
                      {item.num}
                    </span>
                    <div className="flex flex-col lg:flex-row lg:items-baseline lg:gap-6 min-w-0">
                      <span className="text-base sm:text-lg font-bold text-ink group-hover:text-indigo-700 dark:group-hover:text-brand transition-colors shrink-0 lg:w-52">
                        {item.title}
                      </span>
                      <span className="text-xs sm:text-sm text-copy leading-relaxed">
                        {item.desc}
                      </span>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted group-hover:text-indigo-700 dark:group-hover:text-brand shrink-0 self-end sm:self-center transition-colors">
                    <span>Buka</span>
                    <ArrowUpRight
                      size={16}
                      className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </span>
                </Link>
              ))}
            </div>
          </section>

        </div>
      </div>
    </div>
  );
}

export default Home;
