import React from 'react';
import { Wallet } from 'lucide-react';
import ReportBanner from '../components/ReportBanner';
import PowerBIEmbedCard from '../components/PowerBIEmbedCard';

function NationalOverview() {
  return (
    <div className="flex-1 relative overflow-hidden">

      {/* ================= CONTENT ================= */}
      <div className="relative z-10 p-6 w-full max-w-[1600px] mx-auto flex flex-col gap-6">

        <ReportBanner
          icon={Wallet}
          accent="emerald"
          title="Analisis Kemampuan Perumahan"
          subtitle="Analisis kepadatan serantau dan taburan harga sewa rumah di seluruh Malaysia."
        />

        <PowerBIEmbedCard
          title="rental_affordability"
          src="https://app.powerbi.com/view?r=eyJrIjoiNDA0MTUwMDYtNzRiNC00MGFjLTllYjYtOGI4MWNlY2QyMmY1IiwidCI6IjM3M2U5MGQyLWQ5YTMtNDNiNS04MzJlLWM4ZTk4NDdhNzlmOCIsImMiOjEwfQ%3D%3D"
          sourceNote="Laporan Power BI • Jabatan Perangkaan & Penyenaraian Sewa"
          takeaways={[
            'Ambang Mampu Milik: ≤30% Pendapatan',
            'Sumber Pendapatan: DOSM HIES',
            'Sumber Sewa: Penyenaraian Dalam Talian',
          ]}
        />

      </div>

    </div>
  );
}

export default NationalOverview;