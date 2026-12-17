import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { HomeIcon, BarChart, Scale, Map, TrendingUp, Database, BookOpen } from 'lucide-react';

import JataNegara from './assets/jata-negara.png';

// Pages
import Home from './pages/Home';
import NationalOverview from './pages/NationalOverview';
import RentPriceComparison from './pages/RentPriceComparison';
import MarketExplorer from './pages/MarketExplorer';
import { PredictiveAnalytics } from './pages/PredictiveAnalytics';
import DataViewer from './pages/DataViewer';
import TechnicalNote from './pages/TechnicalNote';

// Shared shells
import AmbientBackground from './components/AmbientBackground';
import Footer from './components/Footer';
import ThemeSelect from './theme/ThemeSelect';

function RentVisionPage({ title, titleAccent, subtitle, badge, children }) {
  return (
    <div className="flex-1 relative overflow-hidden flex flex-col">
      <section className="relative flex-1 min-h-[calc(100vh-5rem)] flex flex-col overflow-hidden bg-gradient-to-b from-[#eef5ff] via-[#ecf8f7] to-[#fbf6ec] dark:from-slate-900 dark:via-[#131f33] dark:to-page">
        <div className="relative z-10 flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-10 lg:pt-10 lg:pb-12 flex flex-col gap-6">
          <div className="pb-5 border-b border-slate-900/10 dark:border-line flex flex-col lg:flex-row lg:items-end justify-between gap-3 animate-fade-up">
            <div className="space-y-1.5">
              {badge && (
                <span className="inline-block text-[11px] font-mono font-bold tracking-widest uppercase text-brand">
                  {badge}
                </span>
              )}
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-ink tracking-tight leading-tight">
                {title}{' '}
                {titleAccent && (
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500 dark:from-indigo-300 dark:via-blue-300 dark:to-teal-300">
                    {titleAccent}
                  </span>
                )}
              </h1>
            </div>
            {subtitle && (
              <p className="text-xs sm:text-sm text-muted max-w-xl">
                {subtitle}
              </p>
            )}
          </div>
          {children}
        </div>
      </section>
    </div>
  );
}

const NAV_ITEMS = [
  { to: '/', label: 'Utama', icon: HomeIcon, end: true },
  { to: '/overview', label: 'Analisis Kemampuan', icon: BarChart },
  { to: '/comparison', label: 'Perbandingan Harga', icon: Scale },
  { to: '/explorer', label: 'Teroka Pasaran', icon: Map },
  { to: '/forecasting', label: 'Analisis Ramalan', icon: TrendingUp },
  { to: '/dataviewer', label: 'Janaan Data', icon: Database },
  { to: '/technical-note', label: 'Nota Teknikal', icon: BookOpen },
];

function TopNavLinks({ items }) {
  const { pathname } = useLocation();
  const containerRef = useRef(null);
  const linkRefs = useRef({});
  const [pillStyle, setPillStyle] = useState({ left: 0, width: 0, ready: false });

  const updatePill = useCallback(() => {
    const activeItem = items.find(({ to, end }) =>
      end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)
    );
    const activeEl = activeItem ? linkRefs.current[activeItem.to] : null;
    const containerEl = containerRef.current;

    if (!activeEl || !containerEl) {
      setPillStyle((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const left = activeEl.offsetLeft;
    const width = activeEl.offsetWidth;
    setPillStyle((prev) =>
      prev.left === left && prev.width === width && prev.ready
        ? prev
        : { left, width, ready: true }
    );
  }, [items, pathname]);

  useEffect(() => {
    const rafId = requestAnimationFrame(updatePill);
    const containerEl = containerRef.current;
    if (!containerEl || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updatePill);
      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', updatePill);
      };
    }

    const observer = new ResizeObserver(() => {
      requestAnimationFrame(updatePill);
    });
    observer.observe(containerEl);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [updatePill]);

  const getNavClass = ({ isActive }) =>
    `relative z-10 flex min-h-9 items-center gap-1.5 rounded-full px-1.5 text-xs font-medium transition-colors whitespace-nowrap xl:min-h-8 xl:px-2 ${
      isActive ? 'text-brand font-semibold' : 'text-muted hover:text-ink hover:bg-panel/60'
    }`;

  return (
    <div
      ref={containerRef}
      className="relative ml-auto flex w-max items-center gap-0.5 rounded-full border border-line/70 bg-subtle/80 p-1"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-panel shadow-sm ring-1 ring-line/80 transition-[transform,width,opacity] duration-300 ease-out ${
          pillStyle.ready ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          width: `${pillStyle.width}px`,
          transform: `translateX(${pillStyle.left}px)`,
        }}
      />
      {items.map(({ to, label, icon, end }) => {
        const NavIcon = icon;
        return (
          <NavLink
            key={to}
            to={to}
            end={end}
            ref={(el) => {
              linkRefs.current[to] = el;
            }}
            className={getNavClass}
          >
            <NavIcon size={14} aria-hidden="true" className="hidden min-[1400px]:block" />
            <span>{label}</span>
          </NavLink>
        );
      })}
    </div>
  );
}

function App() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <Router>
      <div className="min-h-screen flex flex-col font-sans text-ink relative bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 dark:from-page dark:via-page dark:to-[#202743]">

        {/* Ambient backdrop — mounted once at the root level */}
        <AmbientBackground />

        {/* NAV BAR */}
        <nav
          aria-label="Navigasi utama"
          className={`sticky top-0 w-full z-[2000] border-b transition-colors duration-300 ${
            scrolled
              ? 'bg-panel/95 backdrop-blur-xl border-line shadow-sm'
              : 'bg-panel/65 backdrop-blur-md border-line/40'
          }`}
        >
          <div className="mx-auto flex h-20 w-full max-w-[1600px] items-center gap-2 px-2 sm:px-4 xl:px-6">
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 xl:gap-3">
              <img src={JataNegara} alt="Jata Negara" className="h-7 w-auto shrink-0 object-contain sm:h-9 xl:h-11" />
              <div className="flex max-w-[5.5rem] flex-col justify-center sm:max-w-36 xl:max-w-none">
                <h1 className="text-sm sm:text-base xl:text-xl font-extrabold leading-tight tracking-tight text-[#1e3a8a] dark:text-brand">
                  RentVision
                </h1>
                <span className="text-[10px] xl:text-[11px] font-medium leading-tight text-muted mt-0.5">
                  Portal Pengawasan Harga Rumah Sewa
                </span>
              </div>
            </div>

            <div className="custom-scrollbar min-w-0 flex-1 overflow-x-auto px-1 py-1">
              <TopNavLinks items={NAV_ITEMS} />
            </div>

            <ThemeSelect />
          </div>
        </nav>

        {/* PAGE CONTENT — lifted above the ambient backdrop */}
        <div className="relative z-10 flex-1 flex flex-col">
          <Routes>
            <Route path="/" element={<Home />} />

            <Route path="/overview" element={<NationalOverview />} />
            <Route path="/comparison" element={<RentPriceComparison />} />

            <Route
              path="/explorer"
              element={
                <RentVisionPage
                  badge="Modul Geospasial & AI"
                  title="Teroka"
                  titleAccent="Pasaran Rumah Sewa"
                  subtitle="Carian mengikut negeri dan daerah, kluster spatial, analisis kemampuan sewa, dan kecerdasan pasaran Gemini AI."
                >
                  <MarketExplorer />
                </RentVisionPage>
              }
            />
            <Route
              path="/forecasting"
              element={
                <RentVisionPage
                  badge="Pembelajaran Mesin & AI"
                  title="Analisis"
                  titleAccent="Ramalan Harga Sewa"
                  subtitle="Simulasi dan bandingkan anggaran sewa bulanan menggunakan model Random Forest serta penalaran AI."
                >
                  <PredictiveAnalytics />
                </RentVisionPage>
              }
            />
            <Route
              path="/dataviewer"
              element={
                <RentVisionPage
                  badge="Pangkalan Data Penyenaraian"
                  title="Janaan &"
                  titleAccent="Pelihat Data Pasaran"
                  subtitle="Tapis, isih, dan eksport rekod penyenaraian rumah sewa terperinci ke dalam format CSV."
                >
                  <DataViewer />
                </RentVisionPage>
              }
            />
            <Route path="/technical-note" element={<TechnicalNote />} />

            <Route path="/rentvision" element={<Navigate to="/explorer" replace />} />
            <Route path="/rentvision/*" element={<Navigate to="/explorer" replace />} />
          </Routes>

          <Footer />
        </div>

      </div>
    </Router>
  );
}

export default App;
