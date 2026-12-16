import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { HomeIcon, BarChart, Scale, Map, TrendingUp, Database, BookOpen, Menu, X } from 'lucide-react';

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

function RentVisionPage({ title, titleAccent, subtitle, badge, children }) {
  return (
    <div className="flex-1 relative overflow-hidden flex flex-col">
      <section className="relative flex-1 min-h-[calc(100vh-5rem)] flex flex-col overflow-hidden bg-gradient-to-b from-[#eef5ff] via-[#ecf8f7] to-[#fbf6ec]">
        <div className="relative z-10 flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-10 lg:pt-10 lg:pb-12 flex flex-col gap-6">
          <div className="pb-5 border-b border-slate-900/10 flex flex-col lg:flex-row lg:items-end justify-between gap-3 animate-fade-up">
            <div className="space-y-1.5">
              {badge && (
                <span className="inline-block text-[11px] font-mono font-bold tracking-widest uppercase text-indigo-500">
                  {badge}
                </span>
              )}
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                {title}{' '}
                {titleAccent && (
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500">
                    {titleAccent}
                  </span>
                )}
              </h1>
            </div>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-600 max-w-xl">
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

function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };

    if (mobileMenuOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const getDesktopNavClass = ({ isActive }) =>
    `flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium transition-all whitespace-nowrap ${
      isActive
        ? 'bg-white text-indigo-700 font-semibold shadow-sm ring-1 ring-slate-200/80'
        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
    }`;

  const getMobileNavClass = ({ isActive }) =>
    `flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-blue-50 text-blue-700 font-semibold shadow-sm ring-1 ring-blue-200/60'
        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
    }`;

  return (
    <Router>
      <div className="min-h-screen flex flex-col font-sans text-gray-800 pt-20 relative bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">

        {/* Ambient backdrop — mounted once at the root level */}
        <AmbientBackground />

        {/* NAV BAR */}
        <nav
          className={`fixed top-0 w-full h-20 z-[2000] flex items-center border-b transition-all duration-300 ${
            scrolled
              ? 'bg-white/95 backdrop-blur-xl border-slate-200 shadow-sm'
              : 'bg-white/65 backdrop-blur-md border-slate-200/40'
          }`}
        >
          <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center">
            <div className="flex items-center gap-3 min-w-0">
              <img src={JataNegara} alt="Jata Negara" className="h-10 sm:h-11 w-auto object-contain shrink-0"/>
              <div className="flex flex-col justify-center min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold leading-tight tracking-tight truncate text-[#1e3a8a]">
                  RentVision
                </h1>
                <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 tracking-wide mt-0.5 truncate">
                  Portal Pengawasan Harga Rumah Sewa
                </span>
              </div>
            </div>

            {/* Desktop Navigation Pill Container */}
            <div className="ml-auto hidden xl:flex items-center gap-0.5 bg-slate-100/80 border border-slate-200/70 p-1 rounded-full">
              {NAV_ITEMS.map((item) => {
                const NavIcon = item.icon;
                return (
                  <NavLink key={item.to} to={item.to} end={item.end} className={getDesktopNavClass}>
                    <NavIcon size={15} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>

            {/* Mobile / Tablet Menu Toggle Button */}
            <div className="ml-auto flex xl:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(prev => !prev)}
                aria-label="Togol menu navigasi"
                aria-expanded={mobileMenuOpen}
                className="p-2.5 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
              >
                {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>
        </nav>

        {/* Mobile / Tablet Slide-Down Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-x-0 top-20 z-[1999] xl:hidden bg-white/95 backdrop-blur-xl border-b border-gray-200 shadow-xl animate-in slide-in-from-top-2 duration-200">
            <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-w-3xl mx-auto">
              {NAV_ITEMS.map((item) => {
                const NavIcon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={getMobileNavClass}
                  >
                    <NavIcon size={18} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        )}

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
