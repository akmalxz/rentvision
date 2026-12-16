import React from 'react';
import PowerBIEmbedCard from '../components/PowerBIEmbedCard';

function RentPriceComparison() {
  return (
    <div className="flex-1 relative overflow-hidden flex flex-col">
      <section className="relative flex-1 min-h-[calc(100vh-5rem)] flex flex-col overflow-hidden bg-gradient-to-b from-[#eef5ff] dark:from-page via-[#ecf8f7] dark:via-panel to-[#fbf6ec] dark:to-page">

        <div className="relative z-10 flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-10 lg:pt-10 lg:pb-12 flex flex-col gap-6">
          {/* Borderless Editorial Header */}
          <div className="pb-5 border-b border-slate-900/10 dark:border-line flex flex-col lg:flex-row lg:items-end justify-between gap-3 animate-fade-up">
            <div className="space-y-1.5">
              <span className="inline-block text-[11px] font-mono font-bold tracking-widest uppercase text-indigo-500 dark:text-brand">
                Perbandingan Harga · Penanda Aras
              </span>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-ink tracking-tight leading-tight">
                Perbandingan{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 dark:from-indigo-300 via-blue-600 dark:via-blue-300 to-teal-500 dark:to-teal-300">
                  Harga Sewa
                </span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-copy max-w-xl">
              Perbandingan harga rumah sewa antara data Platform Dalam Talian dan Jabatan Statistik Malaysia (DOSM).
            </p>
          </div>

          <PowerBIEmbedCard
            title="rental_data_comparison_avg_dosm_haikal"
            src="https://app.powerbi.com/view?r=eyJrIjoiZWNjZjMyZGMtYzcwNi00MTBkLTk5ZTYtNTliM2IyYzNhMzYwIiwidCI6IjM3M2U5MGQyLWQ5YTMtNDNiNS04MzJlLWM4ZTk4NDdhNzlmOCIsImMiOjEwfQ%3D%3D"
            takeaways={[
              'Data Dalam Talian: Penyenaraian Sewa Semasa',
              'Penanda Aras: Statistik Rasmi DOSM',
              'Penapis Interaktif: Klik Negeri / Daerah dalam Laporan',
            ]}
          />
        </div>
      </section>
    </div>
  );
}

export default RentPriceComparison;
