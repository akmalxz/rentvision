import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, ArrowUp, ArrowUpRight, Building2,
  Calculator, Calendar, Mail, MapPin, Phone, RotateCw,
  ShieldCheck, TrendingUp
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import HeroSkylineBackdrop from '../components/HeroSkylineBackdrop';
import HeroMalaysiaMap from '../components/HeroMalaysiaMap';
import jataNegaraLogo from '../assets/jata-negara.png';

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
    <div className={`relative overflow-hidden rounded-md bg-slate-200/70 ${className}`}>
      <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/70 to-transparent animate-[shimmer_1.6s_infinite]" />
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

function getHouseImage(type) {
  const t = String(type || '').toLowerCase();
  if (t.includes('kondominium') || t.includes('condo')) return '/images/houses/condo.jpg';
  if (t.includes('khidmat') || t.includes('serviced') || t.includes('service')) return '/images/houses/serviced.jpg';
  if (t.includes('pangsapuri') || t.includes('apartment')) return '/images/houses/apartment.jpg';
  if (t.includes('teres') || t.includes('terrace')) return '/images/houses/terrace.jpg';
  if (t.includes('pangsa') || t.includes('flat')) return '/images/houses/flat.jpg';
  return '/images/houses/townhouse.jpg';
}

function Home() {
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    medianRent: 0,
    totalListings: 0,
    totalStates: 0,
    totalDistricts: 0,
  });
  const [heatmapLoading, setHeatmapLoading] = useState(true);
  const [heatmapDistricts, setHeatmapDistricts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statsError, setStatsError] = useState(false);
  const [dateRange, setDateRange] = useState('');
  const [segmentsData, setSegmentsData] = useState({ totalListings: 0, segments: [] });
  const [segmentsLoading, setSegmentsLoading] = useState(true);
  const [segmentsFallback, setSegmentsFallback] = useState(false);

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
      })
      .catch((err) => console.warn('Hero map stats unavailable:', err))
      .finally(() => setHeatmapLoading(false));

    loadSegments();
  }, [loadSegments]);

  const handleRetryStats = () => {
    setLoading(true);
    setHeatmapLoading(true);
    setStatsError(false);
    setSegmentsLoading(true);
    setSegmentsFallback(false);
    fetchHomeData();
  };

  useEffect(() => {
    fetchHomeData();
  }, [fetchHomeData]);

  const formatNumber = (num) => {
    if (num === undefined || num === null) return '0';
    return Number(num).toLocaleString();
  };

  // Compute districts able to afford national median rent at <= 30% of district median income
  const { incomeDistrictCount, affordableDistrictCount } = useMemo(() => {
    const withIncome = heatmapDistricts.filter((d) => Number(d.median_income || 0) > 0);
    if (stats.medianRent <= 0 || withIncome.length === 0) {
      return {
        incomeDistrictCount: withIncome.length,
        affordableDistrictCount: 0,
      };
    }
    const affCount = withIncome.filter(
      (d) => stats.medianRent <= Number(d.median_income) * 0.30
    ).length;
    return {
      incomeDistrictCount: withIncome.length,
      affordableDistrictCount: affCount,
    };
  }, [heatmapDistricts, stats.medianRent]);

  const affordablePct =
    incomeDistrictCount > 0
      ? Math.round((affordableDistrictCount / incomeDistrictCount) * 100)
      : 0;

  const minIncomeRequired = stats.medianRent > 0 ? Math.round(stats.medianRent / 0.3) : 0;
  const isAffordabilityLoading = loading || heatmapLoading;
  const districtCount = stats.totalDistricts || heatmapDistricts.length;

  // Animated count-up values
  const animAffordableCount = useCountUp(affordableDistrictCount, 950);
  const animAffordablePct = useCountUp(affordablePct, 950);
  const animMinIncome = useCountUp(minIncomeRequired, 900);
  const animMedianRent = useCountUp(stats.medianRent, 900);
  const animTotalListings = useCountUp(stats.totalListings, 1100);
  const animTotalStates = useCountUp(stats.totalStates, 750);
  const animDistrictCount = useCountUp(districtCount, 900);

  const maxSegmentRent = useMemo(() => {
    if (!segmentsData.segments.length) return 1;
    return Math.max(...segmentsData.segments.map((s) => Number(s.median_rent) || 0), 1);
  }, [segmentsData.segments]);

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

  // Top 10 most active districts for the live borderless ticker
  const topDistrictTicker = useMemo(() => {
    return [...heatmapDistricts]
      .filter((d) => Number(d.median_price || 0) > 0)
      .sort((a, b) => Number(b.listing_count || 0) - Number(a.listing_count || 0))
      .slice(0, 10)
      .map((d) => {
        const price = Number(d.median_price || 0);
        const income = Number(d.median_income || 0);
        const ratio = income > 0 ? (price / income) * 100 : 0;
        const dotColor =
          ratio <= 0
            ? 'bg-slate-400'
            : ratio <= 30
              ? 'bg-emerald-500'
              : ratio <= 40
                ? 'bg-amber-500'
                : 'bg-rose-500';
        return {
          name: d.name,
          state: d.parent_state || d.state || '',
          price,
          ratio,
          dotColor,
        };
      });
  }, [heatmapDistricts]);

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
        <HeroSkylineBackdrop />

        <div className="relative z-10 flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-6 lg:pt-10 lg:pb-8 flex flex-col gap-6 justify-between">

          {/* Top & Main Content Group */}
          <div className="flex flex-col gap-6">
            {/* 1. Compact Editorial Header */}
            <div
              className="flex flex-col lg:flex-row lg:items-end justify-between gap-2 pb-3 border-b border-slate-900/10 animate-fade-up"
              style={{ animationDelay: '0ms' }}
            >
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 bg-white/75 backdrop-blur-md border border-slate-200/80 px-3 py-0.5 rounded-full shadow-2xs">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-500" />
                  </span>
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Pengawasan Harga Rumah Sewa • NBDAC
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  Pantau Sewa &amp;{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-teal-500 to-indigo-600 animate-gradient-x">
                    Kemampuan Kediaman
                  </span>{' '}
                  Malaysia
                </h1>
              </div>

              <p className="text-xs sm:text-sm text-slate-600">
                Indeks sewa &amp; kemampuan daerah berasaskan data DOSM.
              </p>
            </div>

            {/* 2. Open Borderless Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-10 items-center">

              {/* Left Open Stack (National Median Affordability + KPIs + Quick Links) */}
              <div className="lg:col-span-5 xl:col-span-4 flex flex-col divide-y divide-slate-900/10">

                {/* National Median Affordability Block */}
                <div
                  className="pb-4 flex flex-col gap-2.5 animate-fade-up"
                  style={{ animationDelay: '100ms' }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck size={19} className="text-indigo-500 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                          Kemampuan Sewa Median Negara
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Paras ≤ 30% pendapatan daerah
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-medium text-slate-500 pl-7 sm:pl-0 sm:text-right">
                      Setakat {dateRange || 'Terkini'} · DOSM HIES
                    </span>
                  </div>

                  {isAffordabilityLoading ? (
                    <Skeleton className="h-10 w-48 my-1" />
                  ) : (
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl sm:text-4xl font-black text-indigo-700 tracking-tight leading-none tabular-nums">
                        {animAffordableCount}
                      </span>
                      <span className="text-sm font-semibold text-slate-600">
                        daripada <strong className="text-slate-900 tabular-nums">{incomeDistrictCount}</strong> daerah mampu milik
                      </span>
                    </div>
                  )}

                  {isAffordabilityLoading ? (
                    <Skeleton className="h-4 w-64" />
                  ) : (
                    <p className="text-xs text-slate-600">
                      <strong className="text-indigo-700 tabular-nums">{animAffordablePct}%</strong> daerah mampu menampung sewa median negara (
                      <strong className="text-slate-900 tabular-nums">
                        {statsError ? '—' : `RM ${formatNumber(animMedianRent)}/bln`}
                      </strong>
                      ).
                    </p>
                  )}

                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-slate-900/10 overflow-hidden">
                      <div
                        className="relative h-full rounded-full bg-gradient-to-r from-[#818cf8] via-teal-400 to-[#60a5fa] transition-all duration-1000 ease-out overflow-hidden"
                        style={{ width: `${isAffordabilityLoading ? 0 : affordablePct}%` }}
                      >
                        <span className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-bar-sheen" />
                      </div>
                    </div>
                  </div>

                  {/* Everyday Affordability Translation (30% Rent / 70% Remaining Income) */}
                  <div className="pt-2.5 border-t border-slate-900/10 space-y-1.5">
                    {isAffordabilityLoading ? (
                      <Skeleton className="h-4 w-56" />
                    ) : (
                      <p className="text-xs text-slate-700">
                        Pendapatan minimum disyorkan ≥{' '}
                        <strong className="text-slate-900 tabular-nums">
                          {statsError || minIncomeRequired <= 0
                            ? '—'
                            : `RM ${formatNumber(animMinIncome)}/bln`}
                        </strong>{' '}
                        <span className="text-slate-500">(paras 30%)</span>
                      </p>
                    )}

                    <div
                      className="h-2 w-full rounded-full overflow-hidden flex bg-slate-200/70"
                      aria-label="Nisbah peruntukan 30 peratus sewa dan 70 peratus baki pendapatan"
                    >
                      <div className="h-full w-[30%] bg-[#818cf8]" title="30% Sewa" />
                      <div
                        className="h-full w-[70%] bg-teal-200/85 border-l border-white/80"
                        title="70% Baki Pendapatan"
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-medium text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#818cf8]" />
                        30% Sewa
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-teal-300" />
                        70% Baki Pendapatan
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2-Column KPI Row */}
                <div
                  className="py-4 grid grid-cols-2 gap-6 animate-fade-up"
                  style={{ animationDelay: '190ms' }}
                >
                  {/* Sewa Median */}
                  <div className="text-left">
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        <TrendingUp size={13} className="text-indigo-600" />
                        Sewa Median
                      </span>
                      {statsError && (
                        <button
                          type="button"
                          onClick={handleRetryStats}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:underline"
                        >
                          <RotateCw size={10} /> Cuba lagi
                        </button>
                      )}
                    </div>
                    {loading ? (
                      <Skeleton className="h-7 w-28 my-1" />
                    ) : (
                      <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-none tabular-nums">
                        {statsError ? '—' : `RM ${formatNumber(animMedianRent)}`}
                      </p>
                    )}
                    <div className="mt-1.5">
                      {dateRange ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700">
                          <Calendar size={11} /> {dateRange}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500 font-medium">Penengah kebangsaan</span>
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
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        <Building2 size={13} className="text-teal-600" />
                        Iklan Sah
                      </span>
                      <ArrowUpRight
                        size={14}
                        className="text-slate-400 group-hover:text-teal-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200"
                      />
                    </div>
                    {loading ? (
                      <Skeleton className="h-7 w-24 my-1" />
                    ) : (
                      <p className="text-xl sm:text-2xl font-extrabold text-slate-900 group-hover:text-teal-700 tracking-tight leading-none tabular-nums transition-colors">
                        {statsError ? '—' : formatNumber(animTotalListings)}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500 group-hover:text-teal-700 font-medium mt-1.5 transition-colors">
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
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        <MapPin size={13} className="text-indigo-600" />
                        Liputan
                      </span>
                      <ArrowUpRight
                        size={14}
                        className="text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200"
                      />
                    </div>
                    {loading ? (
                      <Skeleton className="h-6 w-28 my-1" />
                    ) : (
                      <p className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-indigo-700 leading-tight tabular-nums transition-colors">
                        {statsError ? '—' : `${formatNumber(animTotalStates)} Negeri • ${formatNumber(animDistrictCount)} Daerah`}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500 group-hover:text-indigo-700 font-medium mt-1 transition-colors">
                      Analisis Kemampuan →
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/forecasting')}
                    className="text-left group cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        <Calculator size={13} className="text-purple-600" />
                        Ramalan AI
                      </span>
                      <ArrowUpRight
                        size={14}
                        className="text-slate-400 group-hover:text-purple-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200"
                      />
                    </div>
                    <p className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-purple-700 leading-tight transition-colors">
                      Anggar Sewa Rumah
                    </p>
                    <p className="text-[11px] text-slate-500 group-hover:text-purple-700 font-medium mt-1 transition-colors">
                      Buka Peramal →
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
                  defaultMode="affordability"
                />
              </div>

            </div>
          </div>

          {/* 3. Live Borderless District Rent Ticker (pause on hover) */}
          {topDistrictTicker.length > 0 && (
            <div
              className="pt-3 border-t border-slate-900/10 flex items-center gap-4 overflow-hidden animate-fade-up"
              style={{ animationDelay: '340ms' }}
            >
              <span className="shrink-0 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse" />
                Daerah Aktif
              </span>

              <div
                className="relative flex-1 overflow-hidden"
                style={{
                  maskImage: 'linear-gradient(to right, transparent, black 4%, black 96%, transparent)',
                  WebkitMaskImage: 'linear-gradient(to right, transparent, black 4%, black 96%, transparent)',
                }}
              >
                <div className="flex w-max items-center animate-marquee hover-pause">
                  {[0, 1].map((dupIdx) => (
                    <div key={dupIdx} className="flex items-center shrink-0">
                      {topDistrictTicker.map((item) => (
                        <button
                          key={`${dupIdx}-${item.state}-${item.name}`}
                          type="button"
                          onClick={() => handleTickerClick(item)}
                          className="inline-flex items-center gap-2 pr-6 text-xs text-slate-700 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap group"
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${item.dotColor}`} />
                          <span className="font-semibold group-hover:underline">{item.name}</span>
                          <span className="font-extrabold text-slate-900 group-hover:text-indigo-700 tabular-nums">
                            RM {formatNumber(item.price)}
                          </span>
                          <span className="text-slate-300 pl-3">•</span>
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
      <div className="relative border-t border-slate-900/10 bg-gradient-to-b from-white via-[#fcfcfd] to-[#f8fafc]">
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8">

          {/* Section 01 — Jenis Kediaman (Image-Row Comparison Table) */}
          <section aria-labelledby="section-segments-heading" className="py-12 lg:py-16 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="space-y-1">
                <span className="inline-block text-[11px] font-mono font-bold tracking-widest uppercase text-indigo-500">
                  01 · Pecahan Pasaran
                </span>
                <h2
                  id="section-segments-heading"
                  className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
                >
                  Jenis Kediaman
                </h2>
              </div>
              <div className="flex items-center gap-3">
                {segmentsFallback && (
                  <span className="text-[11px] font-medium text-slate-400">
                    Ringkasan Rujukan
                  </span>
                )}
                <p className="text-xs sm:text-sm text-slate-600">
                  Bandingkan kadar sewa median dan spesifikasi tipikal kategori hartanah utama.
                </p>
              </div>
            </div>

            {segmentsLoading ? (
              <div className="divide-y divide-slate-900/10 border-t border-b border-slate-900/10">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <div key={idx} className="py-4 flex items-center gap-4">
                    <Skeleton className="h-14 w-28 shrink-0" />
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-3 flex-1" />
                    <Skeleton className="h-5 w-24 shrink-0" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="border-t border-b border-slate-900/10">
                {/* Table Header */}
                <div className="hidden md:grid md:grid-cols-12 gap-4 py-2.5 px-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 border-b border-slate-900/10">
                  <div className="md:col-span-4 pl-2">Kategori Kediaman</div>
                  <div className="md:col-span-4">Julat Sewa Median</div>
                  <div className="md:col-span-2 text-right">Sewa / Bln</div>
                  <div className="md:col-span-2 text-right pr-2">Spesifikasi Tipikal</div>
                </div>

                {/* Image + Bar Rows */}
                <div className="divide-y divide-slate-900/[0.08]">
                  {segmentsData.segments.map((seg, idx) => {
                    const barWidth =
                      maxSegmentRent > 0
                        ? Math.max(8, Math.round((Number(seg.median_rent || 0) / maxSegmentRent) * 100))
                        : 0;
                    const barColor =
                      idx < 2
                        ? 'from-[#818cf8] to-[#60a5fa]'
                        : idx < 4
                          ? 'from-[#a5b4fc] to-[#93c5fd]'
                          : 'from-[#c7d2fe] to-[#bfdbfe]';

                    const specs = [
                      seg.median_bedrooms !== null && seg.median_bedrooms !== undefined
                        ? `${seg.median_bedrooms} Bilik`
                        : null,
                      seg.median_bathrooms !== null && seg.median_bathrooms !== undefined
                        ? `${seg.median_bathrooms} Air`
                        : null,
                      seg.median_size !== null && seg.median_size !== undefined
                        ? `${formatNumber(seg.median_size)} kp`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <Link
                        key={seg.type}
                        to={`/explorer?houseType=${encodeURIComponent(seg.type)}`}
                        className="relative grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center min-h-[82px] py-3.5 px-2 hover:bg-indigo-50/40 transition-colors group overflow-hidden"
                      >
                        {/* Left-edge faded house photograph */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-0 w-36 sm:w-48 overflow-hidden"
                        >
                          <img
                            src={getHouseImage(seg.type)}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-cover opacity-80 group-hover:opacity-95 group-hover:scale-105 transition-all duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/65 to-white" />
                        </div>

                        {/* Category & Share */}
                        <div className="relative z-10 md:col-span-4 pl-20 sm:pl-28 pr-2">
                          <p className="text-sm sm:text-[15px] font-bold text-slate-900 group-hover:text-indigo-700 transition-colors leading-snug">
                            {seg.type}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                            Bahagian: <strong className="text-slate-700">{seg.share_pct}%</strong> ·{' '}
                            {formatNumber(seg.count)} iklan
                          </p>
                        </div>

                        {/* Horizontal Pastel Progress Bar */}
                        <div className="relative z-10 md:col-span-4 pl-20 sm:pl-28 md:pl-0 flex items-center">
                          <div className="h-2.5 w-full rounded-full bg-slate-900/[0.06] overflow-hidden">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all duration-700 ease-out`}
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                        </div>

                        {/* Median Rent */}
                        <div className="relative z-10 md:col-span-2 pl-20 sm:pl-28 md:pl-0 flex md:justify-end items-baseline gap-1.5">
                          <span className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-indigo-700 tabular-nums transition-colors">
                            RM {formatNumber(seg.median_rent)}
                          </span>
                        </div>

                        {/* Typical Specs + Hover Arrow */}
                        <div className="relative z-10 md:col-span-2 pl-20 sm:pl-28 md:pl-0 md:pr-2 flex items-center md:justify-end gap-2 text-xs text-slate-500 tabular-nums">
                          <span className="truncate">{specs || 'Teroka kategori'}</span>
                          <ArrowRight
                            size={14}
                            className="shrink-0 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all"
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Section 02 — Mula di Sini (4-Row Numbered Guided Directory) */}
          <section aria-labelledby="section-directory-heading" className="py-12 lg:py-16 border-t border-slate-900/10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="space-y-1">
                <span className="inline-block text-[11px] font-mono font-bold tracking-widest uppercase text-indigo-500">
                  02 · Direktori Modul
                </span>
                <h2
                  id="section-directory-heading"
                  className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
                >
                  Mula di Sini
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Pilih modul analitik mengikut keperluan semakan harga sewa dan kemampuan.
              </p>
            </div>

            <div className="divide-y divide-slate-900/10 border-t border-b border-slate-900/10">
              {guidedDirectory.map((item) => (
                <Link
                  key={item.num}
                  to={item.to}
                  className="group py-4 sm:py-5 px-2 -mx-2 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-indigo-50/45 transition-colors"
                >
                  <div className="flex items-baseline sm:items-center gap-4 sm:gap-8 min-w-0">
                    <span className="text-xs sm:text-sm font-mono font-bold text-indigo-500 shrink-0 tabular-nums">
                      {item.num}
                    </span>
                    <div className="flex flex-col lg:flex-row lg:items-baseline lg:gap-6 min-w-0">
                      <span className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-indigo-700 transition-colors shrink-0 lg:w-52">
                        {item.title}
                      </span>
                      <span className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {item.desc}
                      </span>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 group-hover:text-indigo-700 shrink-0 self-end sm:self-center transition-colors">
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

          {/* Institutional Footer (inspired by DOSM / PantauKrisis) */}
          <footer className="pt-12 pb-6 border-t border-slate-900/10 text-slate-600">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-10">

              {/* Left Brand & NBDAC Seal */}
              <div className="lg:col-span-4 space-y-5">
                <div className="flex items-center gap-3">
                  <img
                    src={jataNegaraLogo}
                    alt="Jata Negara Malaysia"
                    className="h-10 w-auto object-contain shrink-0"
                  />
                  <div>
                    <p className="text-sm font-extrabold text-slate-900 leading-tight">
                      Kementerian Ekonomi
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      Jabatan Statistik Malaysia
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-500 leading-relaxed max-w-xs">
                  Platform pemantauan kadar sewa dan kemampuan kediaman Malaysia berasaskan data DOSM HIES &amp; NAPIC.
                </p>

                <div
                  title="National Big Data Analytics Centre (NBDAC)"
                  className="mx-auto lg:mx-0 mt-6 w-[156px] opacity-[0.26] transition-opacity duration-500 hover:opacity-80 sm:w-[176px]"
                >
                  <svg viewBox="0 0 512 512" className="nb-mark w-full h-auto" role="img" aria-label="National Big Data Analytics Centre (NBDAC)">
                    <defs>
                      <path id="nb-arc-top" d="M 50,256 a 206,206 0 1,1 412,0" />
                      <clipPath id="nb-disc"><circle cx="256" cy="256" r="256" /></clipPath>
                      <path id="nb-arc-bottom" d="M 33,256 a 223,223 0 0,0 446,0" />
                    </defs>
                    <circle cx="256" cy="256" r="256" fill="#002060" />
                    <circle cx="256" cy="255" r="242" fill="#fff" />
                    <circle cx="256" cy="255" r="236" fill="#3B9F9F" />
                    <circle cx="256" cy="261" r="199" fill="#002060" />
                    <circle className="nb-sweep" cx="256" cy="256" r="217" fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="34" strokeDasharray="170 1194" />
                    <text fill="#fff" fontSize="27" fontWeight="700" fontFamily="inherit">
                      <textPath href="#nb-arc-top" startOffset="50%" textAnchor="middle" textLength="542" lengthAdjust="spacingAndGlyphs">
                        NATIONAL BIG DATA ANALYTICS CENTRE
                      </textPath>
                    </text>
                    <text fill="#fff" fontSize="15" fontWeight="700" fontFamily="inherit">
                      <textPath href="#nb-arc-bottom" startOffset="50%" textAnchor="middle" textLength="134" lengthAdjust="spacing">
                        • SINCE 2025 •
                      </textPath>
                    </text>
                    <g stroke="#fff" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3">
                      <line className="nb-draw" pathLength="1" x1="132" y1="210" x2="132" y2="171" style={{ animationDelay: '0s' }} />
                      <line className="nb-draw" pathLength="1" x1="189" y1="210" x2="189" y2="171" style={{ animationDelay: '0.3s' }} />
                      <line className="nb-draw" pathLength="1" x1="213" y1="210" x2="213" y2="144" style={{ animationDelay: '0.6s' }} />
                      <line className="nb-draw" pathLength="1" x1="237" y1="210" x2="237" y2="84" style={{ animationDelay: '0.9s' }} />
                      <line className="nb-draw" pathLength="1" x1="259" y1="210" x2="259" y2="103" style={{ animationDelay: '1.2s' }} />
                      <line className="nb-draw" pathLength="1" x1="286" y1="210" x2="286" y2="130" style={{ animationDelay: '1.5s' }} />
                      <line className="nb-draw" pathLength="1" x1="308" y1="210" x2="308" y2="161" style={{ animationDelay: '1.8s' }} />
                      <line className="nb-draw" pathLength="1" x1="331" y1="210" x2="331" y2="176" style={{ animationDelay: '2.1s' }} />
                      <line className="nb-draw" pathLength="1" x1="131" y1="304" x2="131" y2="346" style={{ animationDelay: '0.15s' }} />
                      <line className="nb-draw" pathLength="1" x1="188" y1="304" x2="188" y2="346" style={{ animationDelay: '0.45s' }} />
                      <line className="nb-draw" pathLength="1" x1="212" y1="304" x2="212" y2="371" style={{ animationDelay: '0.75s' }} />
                      <line className="nb-draw" pathLength="1" x1="235" y1="304" x2="235" y2="431" style={{ animationDelay: '1.05s' }} />
                      <line className="nb-draw" pathLength="1" x1="258" y1="304" x2="258" y2="414" style={{ animationDelay: '1.35s' }} />
                      <line className="nb-draw" pathLength="1" x1="284" y1="304" x2="284" y2="386" style={{ animationDelay: '1.65s' }} />
                      <line className="nb-draw" pathLength="1" x1="307" y1="304" x2="307" y2="352" style={{ animationDelay: '1.95s' }} />
                      <line className="nb-draw" pathLength="1" x1="329" y1="304" x2="329" y2="340" style={{ animationDelay: '2.25s' }} />
                      <polyline className="nb-draw" pathLength="1" points="132,171 155,195 189,171" style={{ animationDelay: '0.5s' }} />
                      <polyline className="nb-draw" pathLength="1" points="331,176 384,180 401,160" style={{ animationDelay: '1.1s' }} />
                      <polyline className="nb-draw" pathLength="1" points="131,346 154,321 188,346" style={{ animationDelay: '1.7s' }} />
                      <polyline className="nb-draw" pathLength="1" points="329,340 382,335 404,354" style={{ animationDelay: '2.3s' }} />
                    </g>
                    <circle className="nb-node" cx="132" cy="171" r="10" fill="#fff" style={{ animationDelay: '0.09931s' }} />
                    <circle className="nb-node" cx="189" cy="171" r="10" fill="#fff" style={{ animationDelay: '0.571034s' }} />
                    <circle className="nb-node" cx="213" cy="144" r="10" fill="#fff" style={{ animationDelay: '0.769655s' }} />
                    <circle className="nb-node" cx="237" cy="84" r="10" fill="#fff" style={{ animationDelay: '0.968276s' }} />
                    <circle className="nb-node" cx="259" cy="103" r="10" fill="#fff" style={{ animationDelay: '1.150345s' }} />
                    <circle className="nb-node" cx="286" cy="130" r="10" fill="#fff" style={{ animationDelay: '1.373793s' }} />
                    <circle className="nb-node" cx="308" cy="161" r="10" fill="#fff" style={{ animationDelay: '1.555862s' }} />
                    <circle className="nb-node" cx="331" cy="176" r="10" fill="#fff" style={{ animationDelay: '1.746207s' }} />
                    <circle className="nb-node" cx="131" cy="346" r="10" fill="#fff" style={{ animationDelay: '0.491034s' }} />
                    <circle className="nb-node" cx="188" cy="346" r="10" fill="#fff" style={{ animationDelay: '0.962759s' }} />
                    <circle className="nb-node" cx="212" cy="371" r="10" fill="#fff" style={{ animationDelay: '1.161379s' }} />
                    <circle className="nb-node" cx="235" cy="431" r="10" fill="#fff" style={{ animationDelay: '1.351724s' }} />
                    <circle className="nb-node" cx="258" cy="414" r="10" fill="#fff" style={{ animationDelay: '1.542069s' }} />
                    <circle className="nb-node" cx="284" cy="386" r="10" fill="#fff" style={{ animationDelay: '1.757241s' }} />
                    <circle className="nb-node" cx="307" cy="352" r="10" fill="#fff" style={{ animationDelay: '1.947586s' }} />
                    <circle className="nb-node" cx="329" cy="340" r="10" fill="#fff" style={{ animationDelay: '2.129655s' }} />
                    <circle className="nb-node" cx="155" cy="195" r="10" fill="#fff" style={{ animationDelay: '0.289655s' }} />
                    <circle className="nb-node" cx="384" cy="180" r="10" fill="#fff" style={{ animationDelay: '2.184828s' }} />
                    <circle className="nb-node" cx="401" cy="160" r="10" fill="#fff" style={{ animationDelay: '2.325517s' }} />
                    <circle className="nb-node" cx="154" cy="321" r="10" fill="#fff" style={{ animationDelay: '0.681379s' }} />
                    <circle className="nb-node" cx="382" cy="335" r="10" fill="#fff" style={{ animationDelay: '2.568276s' }} />
                    <circle className="nb-node" cx="404" cy="354" r="10" fill="#fff" style={{ animationDelay: '2.750345s' }} />
                    <rect x="0" y="210" width="512" height="94" fill="#002060" clipPath="url(#nb-disc)" />
                    <text className="nb-letter" x="133" y="283" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="800" fontFamily="inherit" style={{ animationDelay: '0s' }}>N</text>
                    <text className="nb-letter" x="195" y="283" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="800" fontFamily="inherit" style={{ animationDelay: '0.28s' }}>B</text>
                    <text className="nb-letter" x="256" y="283" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="800" fontFamily="inherit" style={{ animationDelay: '0.56s' }}>D</text>
                    <text className="nb-letter" x="315" y="283" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="800" fontFamily="inherit" style={{ animationDelay: '0.84s' }}>A</text>
                    <text className="nb-letter" x="373" y="283" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="800" fontFamily="inherit" style={{ animationDelay: '1.12s' }}>C</text>
                  </svg>
                </div>
              </div>

              {/* Right Columns: Modul, Sumber Data & Hubungi */}
              <div className="lg:col-span-8 space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  {/* MODUL */}
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4">
                      Modul
                    </p>
                    <nav aria-label="Modul RentVision" className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                      <Link to="/" className="hover:text-indigo-700 font-medium transition-colors">
                        Laman Utama
                      </Link>
                      <Link to="/overview" className="hover:text-indigo-700 font-medium transition-colors">
                        Gambaran Kebangsaan
                      </Link>
                      <Link to="/comparison" className="hover:text-indigo-700 font-medium transition-colors">
                        Perbandingan Sewa
                      </Link>
                      <Link to="/explorer" className="hover:text-indigo-700 font-medium transition-colors">
                        Teroka Pasaran
                      </Link>
                      <Link to="/forecasting" className="hover:text-indigo-700 font-medium transition-colors">
                        Peramal AI
                      </Link>
                      <Link to="/dataviewer" className="hover:text-indigo-700 font-medium transition-colors">
                        Penjelajah Data
                      </Link>
                      <Link to="/technical-note" className="hover:text-indigo-700 font-medium transition-colors">
                        Nota Teknikal
                      </Link>
                    </nav>
                  </div>

                  {/* SUMBER DATA */}
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4">
                      Sumber Data
                    </p>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                      {[
                        { label: 'Portal DOSM', href: 'https://www.dosm.gov.my' },
                        { label: 'Portal KE', href: 'https://www.ekonomi.gov.my' },
                        { label: 'OpenDOSM', href: 'https://open.dosm.gov.my' },
                        { label: 'data.gov.my', href: 'https://data.gov.my' },
                        { label: 'NAPIC (JPPH)', href: 'https://napic.jpph.gov.my' },
                        { label: 'MySubNasional', href: 'https://mysubnasional.dosm.gov.my' },
                      ].map((ext) => (
                        <a
                          key={ext.label}
                          href={ext.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 hover:text-indigo-700 font-medium transition-colors"
                        >
                          <span>{ext.label}</span>
                          <ArrowUpRight size={11} className="text-slate-400 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                </div>

                {/* HUBUNGI */}
                <div className="pt-6 border-t border-slate-900/10">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4">
                    Hubungi
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-slate-500">
                    <div className="space-y-2">
                      <p className="inline-flex items-center gap-2 font-bold text-slate-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                        Kementerian Ekonomi
                      </p>
                      <p className="inline-flex items-start gap-2 leading-relaxed">
                        <MapPin size={13} className="text-slate-400 shrink-0 mt-0.5" />
                        <span>Menara Prisma, No. 26, Persiaran Perdana, Presint 3, 62675 Putrajaya</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="inline-flex items-center gap-1.5">
                          <Phone size={12} className="text-slate-400" /> +603-8090 2094 / 2095
                        </span>
                        <a
                          href="mailto:ukk@ekonomi.gov.my"
                          className="inline-flex items-center gap-1.5 hover:text-indigo-700 transition-colors"
                        >
                          <Mail size={12} className="text-slate-400" /> ukk@ekonomi.gov.my
                        </a>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="inline-flex items-center gap-2 font-bold text-slate-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
                        Jabatan Statistik Malaysia
                      </p>
                      <p className="inline-flex items-start gap-2 leading-relaxed">
                        <MapPin size={13} className="text-slate-400 shrink-0 mt-0.5" />
                        <span>Blok C6 &amp; C7, Kompleks C, Pusat Pentadbiran Kerajaan Persekutuan, 62514 Presint 1, Putrajaya</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="inline-flex items-center gap-1.5">
                          <Phone size={12} className="text-slate-400" /> +603-8885 7000
                        </span>
                        <a
                          href="mailto:info@dosm.gov.my"
                          className="inline-flex items-center gap-1.5 hover:text-indigo-700 transition-colors"
                        >
                          <Mail size={12} className="text-slate-400" /> info@dosm.gov.my
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* Bottom Copyright Bar */}
            <div className="pt-5 border-t border-slate-900/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-slate-500">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-slate-700">
                  © 2026 Jabatan Statistik Malaysia, Kementerian Ekonomi · RentVision
                </span>
                <span className="text-slate-300">·</span>
                <span>Powered by NBDAC</span>
              </div>

              <div className="flex items-center gap-4">
                <Link
                  to="/technical-note"
                  className="font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
                >
                  Nota Teknikal
                </Link>
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  aria-label="Kembali ke atas"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-slate-900/10 text-slate-500 hover:text-indigo-700 hover:border-indigo-300 transition-colors cursor-pointer"
                >
                  <ArrowUp size={13} />
                </button>
              </div>
            </div>
          </footer>

        </div>
      </div>
    </div>
  );
}

export default Home;
