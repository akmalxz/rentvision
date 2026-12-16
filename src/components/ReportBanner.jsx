import React from 'react';

// Colour map — Tailwind can't build class strings dynamically, so whitelist them here.
const ACCENTS = {
  emerald: {
    bg:   'bg-emerald-500/10',
    ring: 'ring-emerald-200/60',
    text: 'text-emerald-600',
  },
  blue: {
    bg:   'bg-blue-500/10',
    ring: 'ring-blue-200/60',
    text: 'text-blue-600',
  },
  indigo: {
    bg:   'bg-indigo-500/10',
    ring: 'ring-indigo-200/60',
    text: 'text-indigo-600',
  },
  teal: {
    bg:   'bg-teal-500/10',
    ring: 'ring-teal-200/60',
    text: 'text-teal-600',
  },
};

export default function ReportBanner({ icon, title, subtitle, accent = 'indigo' }) {
  const BannerIcon = icon;
  const a = ACCENTS[accent] || ACCENTS.indigo;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 shrink-0">
      <div className="flex items-center gap-4">
        <div className={`w-14 h-14 shrink-0 rounded-xl ${a.bg} backdrop-blur ring-1 ${a.ring} flex items-center justify-center`}>
          <BannerIcon size={26} className={a.text} />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
          <p className="text-gray-600 leading-relaxed">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}