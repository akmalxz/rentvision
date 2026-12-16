import React from 'react';
import { Database, Calculator, ShieldCheck, Cpu, Info } from 'lucide-react';
import HeroSkylineBackdrop from '../components/HeroSkylineBackdrop';

function SectionHeader({ icon, color, badge, title, subtitle }) {
  const SectionIcon = icon;
  return (
    <div className="flex items-start gap-3.5 pb-4 border-b border-slate-900/10 dark:border-line">
      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${color}`}>
        <SectionIcon size={20} />
      </div>
      <div className="min-w-0">
        {badge && (
          <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-muted mb-0.5">
            {badge}
          </span>
        )}
        <h2 className="text-lg font-bold text-slate-900 dark:text-ink leading-snug">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500 dark:text-muted mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}

function FormulaBox({ label, formula, note }) {
  return (
    <div className="bg-white/70 dark:bg-panel/70 border border-slate-900/10 dark:border-line rounded-xl p-4">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-muted mb-1.5">{label}</p>
      <p className="text-xs sm:text-sm font-mono font-semibold text-slate-800 dark:text-ink break-words">{formula}</p>
      {note && <p className="text-xs text-slate-500 dark:text-muted mt-2 leading-relaxed">{note}</p>}
    </div>
  );
}

function TechnicalNote() {
  return (
    <div className="flex-1 relative overflow-hidden flex flex-col">
      <section className="relative flex-1 min-h-[calc(100vh-5rem)] flex flex-col overflow-hidden">
        <HeroSkylineBackdrop />

        <div className="relative z-10 flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-12 lg:pt-10 flex flex-col gap-6">
          {/* Borderless Editorial Header */}
          <div className="pb-5 border-b border-slate-900/10 dark:border-line flex flex-col lg:flex-row lg:items-end justify-between gap-3 animate-fade-up">
            <div className="space-y-1.5">
              <span className="inline-block text-[11px] font-mono font-bold tracking-widest uppercase text-indigo-500 dark:text-brand">
                Nota Teknikal · Metodologi
              </span>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-ink tracking-tight leading-tight">
                Nota{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 dark:from-indigo-300 via-blue-600 dark:via-blue-300 to-teal-500 dark:to-teal-300">
                  Teknikal &amp; Metodologi
                </span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-copy max-w-xl">
              Dokumentasi rasmi sumber data serta formula pengiraan dan pemodelan analitik RentVision.
            </p>
          </div>

          {/* Bahagian 1: Sumber Data */}
          <section className="bg-white/80 dark:bg-panel/80 backdrop-blur-md rounded-2xl border border-slate-900/10 dark:border-line shadow-[0_12px_36px_rgba(30,58,138,0.06)] p-6 space-y-4 animate-fade-up">
            <SectionHeader
              icon={Database}
              color="text-indigo-600 dark:text-brand bg-indigo-50 dark:bg-indigo-950 border-indigo-100 dark:border-indigo-800"
              title="Sumber Data"
              subtitle="Gabungan data pasaran dalam talian dan sumber statistik rasmi negara."
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-white/70 dark:bg-panel/70 border border-slate-900/10 dark:border-line space-y-1.5">
                <p className="text-xs font-bold text-slate-800 dark:text-ink uppercase tracking-wide">Data Dalam Talian</p>
                <p className="text-xs text-slate-600 dark:text-copy leading-relaxed">
                  Penyenaraian iklan rumah sewa daripada platform dalam talian merangkumi kadar sewa tawaran, lokasi, jenis hartanah, dan ciri asas kediaman.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white/70 dark:bg-panel/70 border border-slate-900/10 dark:border-line space-y-1.5">
                <p className="text-xs font-bold text-slate-800 dark:text-ink uppercase tracking-wide">Data HIES (DOSM)</p>
                <p className="text-xs text-slate-600 dark:text-copy leading-relaxed">
                  Data pendapatan isi rumah daripada Survei Pendapatan Isi Rumah (HIES), Jabatan Statistik Malaysia (DOSM) di peringkat negeri dan daerah.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white/70 dark:bg-panel/70 border border-slate-900/10 dark:border-line space-y-1.5">
                <p className="text-xs font-bold text-slate-800 dark:text-ink uppercase tracking-wide">Data NAPIC (Sebagai Rujukan)</p>
                <p className="text-xs text-slate-600 dark:text-copy leading-relaxed">
                  Statistik Pusat Maklumat Harta Tanah Negara (NAPIC) digunakan sebagai rujukan dan penanda aras sokongan bagi perbandingan pasaran.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-indigo-100 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/50 text-xs text-slate-700 dark:text-copy leading-relaxed flex items-start gap-2.5">
              <Info size={16} className="text-indigo-600 dark:text-brand shrink-0 mt-0.5" />
              <span>
                Semua metrik harga sewa merujuk kepada <strong>harga tawaran bulanan</strong> (<em>asking rent</em>), dengan nama negeri dan daerah diseragamkan bagi memastikan padanan tepat antara peta, penyenaraian, dan statistik rasmi.
              </span>
            </div>
          </section>

          {/* Bahagian 2: Metodologi & Pengiraan Umum */}
          <section className="bg-white/80 dark:bg-panel/80 backdrop-blur-md rounded-2xl border border-slate-900/10 dark:border-line shadow-[0_12px_36px_rgba(30,58,138,0.06)] p-6 space-y-4 animate-fade-up">
            <SectionHeader
              icon={Calculator}
              color="text-teal-600 dark:text-teal-300 bg-teal-50 dark:bg-teal-950 border-teal-100 dark:border-teal-800"
              title="Metodologi & Pengiraan Umum"
              subtitle="Penerangan ringkas tentang cara indeks kemampuan, peta lokasi, kalkulator bajet, dan anggaran harga dikira."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormulaBox
                label="1. Indeks Kemampuan (Nisbah Sewa-ke-Pendapatan)"
                formula="Indeks (%) = (Sewa Tengah / Pendapatan Tengah DOSM) × 100"
                note="Paras ≤ 30% dikelaskan sebagai Mampu Milik, manakala > 30% dikelaskan sebagai Membebankan."
              />

              <FormulaBox
                label="2. Pengumpulan Lokasi di Peta (Radius 500 Meter)"
                formula="Pengumpulan iklan berdekatan dalam jarak 500 meter"
                note="Menyatukan iklan rumah sewa yang berhampiran supaya peta mudah dibaca (biru pada atau bawah kadar tengah daerah; merah melebihi kadar tengah)."
              />

              <FormulaBox
                label="3. Kalkulator Bajet Sewa Peribadi"
                formula="Pendapatan Minimum = Sewa Tengah Daerah / Sasaran Peratusan (20%–50%)"
                note="Mengira pendapatan bulanan minimum yang disyorkan mengikut peratusan gaji yang ingin diperuntukkan untuk sewa."
              />

              <FormulaBox
                label="4. Anggaran Harga Sewa Bulanan"
                formula="Anggaran berdasarkan ciri rumah, daerah, dan kemudahan sekitar"
                note="Mengambil kira saiz rumah, bilangan bilik tidur dan bilik air, jenis rumah, status perabot, kawasan bandar atau luar bandar, daerah, serta kemudahan berhampiran."
              />

              <div className="md:col-span-2">
                <FormulaBox
                  label="5. Julat Harga Ramalan"
                  formula="Gabungan anggaran model dan julat harga sebenar di kawasan yang sama"
                  note="Menggabungkan tahap keyakinan anggaran dengan variasi harga rumah sejenis dan saiz yang hampir sama di daerah tersebut (sandaran ±15% digunakan jika data setempat tidak mencukupi)."
                />
              </div>
            </div>
          </section>

          {/* Penafian */}
          <div className="bg-slate-900/95 dark:bg-panel dark:border dark:border-line backdrop-blur-md text-slate-200 rounded-2xl p-5 flex items-start gap-3">
            <div className="p-2 rounded-lg bg-slate-800 text-emerald-400 shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-white flex items-center gap-2">
                Penafian Analitik &amp; AI
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                  <Cpu size={11} /> NBDAC RentVision 2.0
                </span>
              </p>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Ramalan harga, julat pasaran, dan ulasan AI adalah alat sokongan keputusan berasaskan data sejarah penyenaraian dan tidak menggantikan penilaian hartanah rasmi oleh penilai berdaftar.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default TechnicalNote;
