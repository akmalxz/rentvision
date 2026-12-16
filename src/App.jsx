import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { HomeIcon, BarChart, Scale, Map, TrendingUp, Database, BookOpen, Menu, X } from 'lucide-react';

import JataNegara from './assets/jata-negara.png';
import LogoNBDAC from './assets/logo-nbdac.png';

// Pages
import Home from './pages/Home';
import NationalOverview from './pages/NationalOverview';
import RentPriceComparison from './pages/RentPriceComparison';
import MarketExplorer from './pages/MarketExplorer';
import { PredictiveAnalytics } from './pages/PredictiveAnalytics';
import DataViewer from './pages/DataViewer';
import TechnicalNote from './pages/TechnicalNote';

// Shared shells
import RentVisionBanner from './components/RentVisionBanner';
import AmbientBackground from './components/AmbientBackground';

function RentVisionPage({ title, subtitle, badge, children }) {
  return (
    <div className="flex-1 p-4 sm:p-6 max-w-[1600px] mx-auto w-full flex flex-col gap-6">
      <RentVisionBanner title={title} subtitle={subtitle} badge={badge} />
      {children}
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

  const getNavLinkClass = ({ isActive }) =>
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
        <nav className="fixed top-0 w-full bg-white/95 backdrop-blur-md border-b border-gray-200 h-20 px-4 sm:px-6 z-[2000] flex items-center shadow-sm">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <img src={JataNegara} alt="Jata Negara" className="h-10 sm:h-12 w-auto object-contain shrink-0"/>
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
               <img src={LogoNBDAC} alt="NBDAC Logo" className="h-10 sm:h-12 w-auto object-contain shrink-0"/>
               <div className="flex flex-col justify-center min-w-0">
                 <h1 className="text-base sm:text-xl lg:text-2xl font-extrabold leading-tight tracking-tight truncate">
                   <span className="text-[#1e3a8a]">Pengawasan Harga Rumah Sewa</span>
                 </h1>
                 <span className="text-[9px] sm:text-[10px] font-medium text-gray-500 uppercase tracking-wider mt-0.5 truncate">
                   Pusat Analitik Data Raya Negara (NBDAC)
                 </span>
               </div>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <div className="ml-auto hidden xl:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const NavIcon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} end={item.end} className={getNavLinkClass}>
                  <NavIcon size={17} />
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
                    className={getNavLinkClass}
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
                  title="Teroka Pasaran Rumah Sewa"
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
                  title="Analisis Ramalan Harga Sewa"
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
                  title="Janaan & Pelihat Data Pasaran"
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
        </div>

      </div>
    </Router>
  );
}

export default App;
