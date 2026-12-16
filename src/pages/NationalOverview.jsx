import React from 'react';
import PowerBIEmbedCard from '../components/PowerBIEmbedCard';

function NationalOverview() {
  return (
    <div className="flex-1 relative overflow-hidden flex flex-col">
      <section className="relative flex-1 min-h-[calc(100vh-5rem)] flex flex-col overflow-hidden bg-gradient-to-b from-[#eef5ff] dark:from-page via-[#ecf8f7] dark:via-panel to-[#fbf6ec] dark:to-page">

        <div className="relative z-10 flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-10 lg:pt-10 lg:pb-12 flex flex-col gap-6">
          {/* Borderless Editorial Header */}
          <div className="pb-5 border-b border-slate-900/10 dark:border-line flex flex-col lg:flex-row lg:items-end justify-between gap-3 animate-fade-up">
            <div className="space-y-1.5">
              <span className="inline-block text-[11px] font-mono font-bold tracking-widest uppercase text-indigo-500 dark:text-brand">
                Analisis Kemampuan · DOSM HIES
              </span>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-ink tracking-tight leading-tight">
                Analisis{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 dark:from-indigo-300 via-blue-600 dark:via-blue-300 to-teal-500 dark:to-teal-300">
                  Kemampuan Perumahan
                </span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-copy max-w-xl">
              Analisis kepadatan serantau dan taburan harga sewa rumah di seluruh Malaysia.
            </p>
          </div>

          <PowerBIEmbedCard
            title="rental_affordability"
            src="https://app.powerbi.com/view?r=eyJrIjoiNDA0MTUwMDYtNzRiNC00MGFjLTllYjYtOGI4MWNlY2QyMmY1IiwidCI6IjM3M2U5MGQyLWQ5YTMtNDNiNS04MzJlLWM4ZTk4NDdhNzlmOCIsImMiOjEwfQ%3D%3D"
            takeaways={[
              'Paras Mampu Milik: ≤30% Pendapatan',
              'Sumber Pendapatan: DOSM HIES',
              'Sumber Sewa: Penyenaraian Dalam Talian',
            ]}
          />
        </div>
      </section>
    </div>
  );
}

export default NationalOverview;
