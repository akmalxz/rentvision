import React from 'react';
import { Scale } from 'lucide-react';
import ReportBanner from '../components/ReportBanner';
import PowerBIEmbedCard from '../components/PowerBIEmbedCard';

function RentPriceComparison() {
  return (
    <div className="flex-1 relative overflow-hidden">

      {/* ================= CONTENT ================= */}
      <div className="relative z-10 p-6 w-full max-w-[1600px] mx-auto flex flex-col gap-6">

        <ReportBanner
          icon={Scale}
          accent="blue"
          title="Perbandingan Harga Sewa"
          subtitle="Perbandingan harga rumah sewa antara data daripada Platform Dalam Talian dan Jabatan Perangkaan Malaysia (DOSM)."
        />

        <PowerBIEmbedCard
          title="rental_data_comparison_avg_dosm_haikal"
          src="https://app.powerbi.com/view?r=eyJrIjoiZWNjZjMyZGMtYzcwNi00MTBkLTk5ZTYtNTliM2IyYzNhMzYwIiwidCI6IjM3M2U5MGQyLWQ5YTMtNDNiNS04MzJlLWM4ZTk4NDdhNzlmOCIsImMiOjEwfQ%3D%3D"
          sourceNote="Laporan Power BI • Platform Dalam Talian vs DOSM"
          takeaways={[
            'Data Dalam Talian: Penyenaraian Sewa Semasa',
            'Penanda Aras: Statistik Rasmi DOSM',
            'Penapis Interaktif: Klik Negeri / Daerah dalam Laporan',
          ]}
        />

      </div>

    </div>
  );
}

export default RentPriceComparison;