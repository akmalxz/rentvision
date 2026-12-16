import React, { useEffect, useState } from 'react';
import config from '../config';
import LogoRV from "../assets/logo-rentvision.png";
import ErrorBanner from './ErrorBanner';

export default function RentVisionBanner({
  title = "Analisis Pasaran Rumah Sewa",
  subtitle = "Pengawasan masa nyata, pandangan dipacu AI, dan ramalan pasaran masa hadapan.",
  badge = null,
}) {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    fetch(`${config.API_URL}/health`)
      .then(r => r.json())
      .then(setHealth)
      .catch(() => setHealth({ status: 'unreachable' }));
  }, []);

  return (
    <>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img src={LogoRV} alt="Rent Vision" className="h-auto w-16 sm:w-20 object-contain shrink-0"/>
            <div>
              {badge && (
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80 mb-1.5">
                  {badge}
                </span>
              )}
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{title}</h1>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                {subtitle}
              </p>
            </div>
          </div>
        </div>
      </div>

      {health && health.status !== 'ok' && (
        <ErrorBanner
          message={
            health.status === 'unreachable'
              ? 'Perkhidmatan data tidak dapat dihubungi.'
              : 'Perkhidmatan data beroperasi dalam keadaan terhad; sesetengah hasil mungkin tidak tersedia.'
          }
        />
      )}
    </>
  );
}
