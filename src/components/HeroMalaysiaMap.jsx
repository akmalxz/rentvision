import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, DollarSign, Activity } from 'lucide-react';

const DISTRICTS_GEOJSON_URL = '/data/administrative_2_district.geojson';

const STATE_NORMALIZE = {
  Penang: 'Pulau Pinang',
  Malacca: 'Melaka',
  'W.P. Kuala Lumpur': 'Kuala Lumpur',
  'W.P. Labuan': 'Labuan',
  'W.P. Putrajaya': 'Putrajaya',
};

// Single-hue pastel scales: Blue for Harga Sewa, Indigo for Nisbah DOSM + grey for unavailable
const PRICE_PALETTE = ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa'];
const RATIO_PALETTE = ['#e0e7ff', '#c7d2fe', '#a5b4fc', '#818cf8'];
const UNAVAILABLE_FILL = '#cbd5e1';

// Major Malaysian rental hub beacons projected directly onto the choropleth
const RENTAL_HUB_BEACONS = [
  { id: 'kl', label: 'KL / Petaling', lon: 101.68, lat: 3.14, delay: '0s' },
  { id: 'pg', label: 'Pulau Pinang', lon: 100.33, lat: 5.41, delay: '0.55s' },
  { id: 'jb', label: 'Johor Bahru', lon: 103.75, lat: 1.49, delay: '1.1s' },
  { id: 'kch', label: 'Kuching', lon: 110.34, lat: 1.55, delay: '1.65s' },
  { id: 'kk', label: 'Kota Kinabalu', lon: 116.07, lat: 5.98, delay: '2.1s' },
];

// Project Malaysia lon/lat onto SVG coordinates, narrowing the South China Sea gap slightly
// so West and East Malaysia frame cleanly side-by-side.
const projectCoord = (lon, lat) => {
  const adjLon = lon > 107 ? lon - 2.6 : lon;
  const x = (adjLon - 99.3) * 50;
  const y = (7.65 - lat) * 50;
  return [x, y];
};

const ringToPath = (ring) => {
  if (!Array.isArray(ring) || ring.length === 0) return '';
  let d = '';
  for (let i = 0; i < ring.length; i++) {
    const [x, y] = projectCoord(ring[i][0], ring[i][1]);
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return `${d}Z`;
};

const geometryToPath = (geometry) => {
  if (!geometry) return '';
  if (geometry.type === 'Polygon') {
    return geometry.coordinates.map(ringToPath).join(' ');
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates
      .map((poly) => poly.map(ringToPath).join(' '))
      .join(' ');
  }
  return '';
};

const normalizeDistrict = (name) =>
  String(name || '')
    .replace(/^Daerah\s+/i, '')
    .trim()
    .toLowerCase();

const normalizeState = (name) => {
  const s = String(name || '').trim();
  const mapped = STATE_NORMALIZE[s] || s;
  return mapped.toLowerCase();
};

/**
 * Floating 3D-extruded SVG choropleth of Malaysia's districts supporting live
 * Harga Sewa and Nisbah DOSM modes.
 */
function HeroMalaysiaMap({ districtsData = [], defaultMode = 'affordability' }) {
  const navigate = useNavigate();
  const [features, setFeatures] = useState([]);
  const [hovered, setHovered] = useState(null);
  const [mode, setMode] = useState(defaultMode);

  useEffect(() => {
    let cancelled = false;
    fetch(DISTRICTS_GEOJSON_URL)
      .then((res) => res.json())
      .then((geojson) => {
        if (cancelled || !geojson?.features) return;
        const parsed = geojson.features.map((f, idx) => {
          const state = f.properties?.state || '';
          const district = f.properties?.district || '';
          return {
            id: f.properties?.code_state_district || `${idx}`,
            state,
            district,
            cleanState: STATE_NORMALIZE[state] || state,
            cleanDistrict: district.replace(/^Daerah\s+/i, '').trim(),
            path: geometryToPath(f.geometry),
          };
        });
        setFeatures(parsed);
      })
      .catch((err) => console.warn('Hero map GeoJSON failed:', err));
    return () => {
      cancelled = true;
    };
  }, []);

  // Build quick lookup of district rent, income, and rent-to-income ratio
  const { districtLookup, priceMin, priceMax } = useMemo(() => {
    const map = new Map();
    const prices = [];
    districtsData.forEach((d) => {
      const key = `${normalizeState(d.parent_state || d.state)}|${normalizeDistrict(d.name)}`;
      const price = Number(d.median_price || 0);
      const income = Number(d.median_income || 0);
      const ratio = income > 0 && price > 0 ? (price / income) * 100 : 0;
      map.set(key, { price, income, ratio, count: Number(d.listing_count || 0) });
      if (price > 0) prices.push(price);
    });
    prices.sort((a, b) => a - b);
    const min = prices.length ? prices[Math.floor(prices.length * 0.05)] : 700;
    const max = prices.length ? prices[Math.floor(prices.length * 0.95)] : 2800;
    return { districtLookup: map, priceMin: min, priceMax: Math.max(max, min + 1) };
  }, [districtsData]);

  const getFillColor = (feat) => {
    const key = `${normalizeState(feat.state)}|${normalizeDistrict(feat.district)}`;
    const stat = districtLookup.get(key);

    if (mode === 'affordability') {
      if (!stat || stat.ratio <= 0) return UNAVAILABLE_FILL;
      if (stat.ratio < 25) return RATIO_PALETTE[0];
      if (stat.ratio <= 30) return RATIO_PALETTE[1];
      if (stat.ratio <= 40) return RATIO_PALETTE[2];
      return RATIO_PALETTE[3];
    }

    if (stat && stat.price > 0) {
      const t = Math.max(0, Math.min(1, (stat.price - priceMin) / (priceMax - priceMin)));
      const shadeIdx = Math.min(PRICE_PALETTE.length - 1, Math.floor(t * PRICE_PALETTE.length));
      return PRICE_PALETTE[shadeIdx];
    }
    return UNAVAILABLE_FILL;
  };

  const handleDistrictClick = (feat) => {
    const params = new URLSearchParams({
      state: feat.cleanState,
      district: feat.cleanDistrict,
    });
    navigate(`/explorer?${params.toString()}`);
  };

  const hoveredStat = hovered
    ? districtLookup.get(`${normalizeState(hovered.state)}|${normalizeDistrict(hovered.district)}`)
    : null;

  const getHoveredBadge = () => {
    if (!hoveredStat || hoveredStat.price <= 0) return null;
    if (hoveredStat.ratio > 0) {
      return hoveredStat.ratio <= 30
        ? { label: 'Mampu Milik', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
        : { label: 'Membebankan', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
    }
    return null;
  };

  const hoveredBadge = getHoveredBadge();

  return (
    <div className="relative w-full flex flex-col items-center gap-3">
      {/* Mode Toggle Pill + Dynamic Mini Legend */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center p-1 rounded-full bg-white/55 backdrop-blur-md border border-slate-300/60">
          <button
            type="button"
            onClick={() => setMode('affordability')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
              mode === 'affordability'
                ? 'bg-gradient-to-r from-indigo-600 to-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity size={12} /> Nisbah DOSM
          </button>
          <button
            type="button"
            onClick={() => setMode('price')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
              mode === 'price'
                ? 'bg-gradient-to-r from-indigo-600 to-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <DollarSign size={12} /> Harga Sewa
          </button>
        </div>

        {/* Mini inline legend */}
        <div className="flex flex-wrap items-center gap-2.5 bg-transparent border-0 px-0 py-1 text-[10px] font-semibold text-slate-600">
          {mode === 'price' ? (
            <>
              <span>Rendah</span>
              <span className="h-2 w-16 rounded-full bg-gradient-to-r from-[#eff6ff] via-[#bfdbfe] to-[#60a5fa]" />
              <span>Tinggi</span>
              <span className="inline-flex items-center gap-1 ml-1">
                <span className="w-2 h-2 rounded-full bg-slate-300" /> Tiada data
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#c7d2fe]" /> ≤30% Mampu
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#a5b4fc]" /> 31–40%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#818cf8]" /> &gt;40%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-slate-300" /> Tiada data
              </span>
            </>
          )}
        </div>
      </div>

      {/* Tooltip card for hovered district */}
      {hovered && (
        <div className="absolute top-12 right-2 sm:right-4 z-20 pointer-events-none bg-white/95 backdrop-blur-xl px-3.5 py-2.5 rounded-xl shadow-xl border border-indigo-100 animate-in fade-in duration-150 min-w-[215px]">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600">
              <MapPin size={11} />
              {hovered.cleanState}
            </span>
            {hoveredBadge && (
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${hoveredBadge.cls}`}>
                {hoveredBadge.label}
              </span>
            )}
          </div>
          <p className="text-sm font-bold text-slate-900 leading-snug">{hovered.cleanDistrict}</p>
          <div className="flex items-center justify-between gap-3 text-xs text-slate-600 mt-1">
            <span>
              {hoveredStat?.price > 0
                ? `Sewa: RM ${hoveredStat.price.toLocaleString()}`
                : 'Tiada data sewa direkodkan'}
            </span>
            {hoveredStat?.ratio > 0 && (
              <span className="font-bold text-indigo-700">
                Nisbah: {hoveredStat.ratio.toFixed(1)}%
              </span>
            )}
          </div>
        </div>
      )}

      {/* Floating 3D SVG Choropleth */}
      <div className="w-full animate-map-float py-2">
        <svg
          viewBox="10 8 866 346"
          className="w-full h-auto overflow-visible drop-shadow-[0_16px_22px_rgba(49,46,129,0.16)]"
          role="group"
          aria-label="Peta interaktif daerah Malaysia mengikut bajet, harga sewa dan kemampuan"
        >
          {/* 3D Extruded Depth Layer */}
          <g transform="translate(0, 7)" opacity="0.32" className="pointer-events-none" aria-hidden="true">
            {features.map((feat) => (
              <path
                key={`extrude-${feat.id}`}
                d={feat.path}
                fill="#1e293b"
                stroke="#1e293b"
                strokeWidth="0.8"
              />
            ))}
          </g>

          {/* Top Interactive Choropleth Layer */}
          <g>
            {features.map((feat) => {
              const isHovered = hovered?.id === feat.id;
              return (
                <path
                  key={feat.id}
                  d={feat.path}
                  tabIndex={0}
                  role="button"
                  aria-label={`${feat.cleanDistrict}, ${feat.cleanState}`}
                  fill={isHovered ? '#2dd4bf' : getFillColor(feat)}
                  stroke={isHovered ? '#ffffff' : '#64748b'}
                  strokeWidth={isHovered ? 1.5 : 0.7}
                  className="transition-colors duration-150 cursor-pointer focus:outline-none"
                  onMouseEnter={() => setHovered(feat)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(feat)}
                  onBlur={() => setHovered(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleDistrictClick(feat);
                    }
                  }}
                  onClick={() => handleDistrictClick(feat)}
                />
              );
            })}
          </g>

          {/* Pulsing Major Rental Hub Beacons (non-blocking overlay) */}
          {features.length > 0 && (
            <g className="pointer-events-none">
              {RENTAL_HUB_BEACONS.map((hub) => {
                const [bx, by] = projectCoord(hub.lon, hub.lat);
                return (
                  <g key={hub.id} transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)})`}>
                    <circle
                      cx="0"
                      cy="0"
                      r="4.5"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="1.6"
                      className="animate-beacon-ring"
                      style={{ animationDelay: hub.delay }}
                    />
                    <circle
                      cx="0"
                      cy="0"
                      r="2.6"
                      fill="#ffffff"
                      stroke="#4f46e5"
                      strokeWidth="1.2"
                    />
                  </g>
                );
              })}
            </g>
          )}
        </svg>
      </div>

      {/* Subtle interaction prompt */}
      <p className="text-[11px] font-medium text-slate-500 text-center">
        Arahkan kursor pada daerah untuk lihat statistik atau klik untuk membuka analisis di Teroka Pasaran.
      </p>
    </div>
  );
}

export default HeroMalaysiaMap;
