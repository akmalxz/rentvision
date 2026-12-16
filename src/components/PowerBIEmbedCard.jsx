import React, { useState, useEffect, useRef } from 'react';
import { ExternalLink, Maximize2, Loader2, Info } from 'lucide-react';

/**
 * Shared PowerBI report container with loading skeleton, executive takeaway pills,
 * landscape aspect ratio, fullscreen toggle, and external-tab fallback.
 */
function PowerBIEmbedCard({ title, src, sourceNote, takeaways = [] }) {
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSlowLoad(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, [src]);

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      el.requestFullscreen?.();
    }
  };

  return (
    <div className="w-full bg-white/80 dark:bg-panel/80 backdrop-blur-md rounded-2xl border border-slate-900/10 dark:border-line shadow-[0_12px_36px_rgba(30,58,138,0.06)] overflow-hidden animate-fade-up">
      {/* Header action bar + Executive Takeaways */}
      <div className="px-4 sm:px-6 py-3.5 bg-white/50 dark:bg-panel/50 border-b border-slate-900/10 dark:border-line flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {takeaways.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {takeaways.map((pill, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/85 dark:bg-panel/85 text-slate-700 dark:text-copy border border-slate-900/10 dark:border-line"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#818cf8] shrink-0" />
                {pill}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {sourceNote && (
            <span className="hidden xl:inline-flex items-center gap-1 text-xs text-slate-500 dark:text-muted mr-1">
              <Info size={13} className="text-slate-400 dark:text-muted" />
              {sourceNote}
            </span>
          )}
          <button
            type="button"
            onClick={handleFullscreen}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 dark:text-copy bg-white/85 dark:bg-panel/85 hover:bg-white dark:hover:bg-raised border border-slate-900/10 dark:border-line transition-colors cursor-pointer"
            title="Paparan Skrin Penuh"
          >
            <Maximize2 size={13} />
            Skrin Penuh
          </button>
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold text-indigo-700 dark:text-brand bg-indigo-50/90 dark:bg-indigo-950/90 hover:bg-[#e0e7ff] dark:hover:bg-indigo-950 border border-indigo-200/80 dark:border-indigo-800/80 transition-colors"
          >
            Buka Laporan di Tab Baharu
            <ExternalLink size={13} />
          </a>
        </div>
      </div>

      {/* Landscape iframe viewport with loading skeleton */}
      <div ref={containerRef} className="p-3 sm:p-4 bg-white/40 dark:bg-panel/40">
        <div className="relative w-full max-w-[1440px] mx-auto aspect-[16/10] min-h-[760px] lg:min-h-[880px] rounded-xl overflow-hidden border border-slate-900/10 dark:border-line bg-slate-50/90 dark:bg-subtle/90">
          {!iframeLoaded && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-50/95 dark:bg-subtle/95 backdrop-blur-xs p-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950 border border-indigo-100 dark:border-indigo-800 flex items-center justify-center mb-3 shadow-xs">
                <Loader2 size={24} className="text-indigo-600 dark:text-brand animate-spin" />
              </div>
              <p className="text-sm font-bold text-slate-800 dark:text-ink">Memuatkan Laporan Interaktif Power BI...</p>
              <p className="text-xs text-slate-500 dark:text-muted mt-1 max-w-md">
                Papan pemuka sedang disambungkan ke pelayan analitik Microsoft Power BI.
              </p>
              {slowLoad && (
                <div className="mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950 border border-amber-200/80 dark:border-amber-800/80 max-w-md">
                  <p className="text-xs text-amber-800 dark:text-amber-300 font-medium mb-2">
                    Laporan mengambil masa lebih lama daripada biasa atau disekat oleh rangkaian organisasi anda?
                  </p>
                  <a
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
                  >
                    Buka Terus di Tab Baharu
                    <ExternalLink size={12} />
                  </a>
                </div>
              )}
            </div>
          )}

          <iframe
            title={title}
            className={`w-full h-full border-0 transition-opacity duration-500 ${iframeLoaded ? 'opacity-100' : 'opacity-0'}`}
            src={src}
            allowFullScreen
            onLoad={() => setIframeLoaded(true)}
          />
        </div>
      </div>
    </div>
  );
}

export default PowerBIEmbedCard;
