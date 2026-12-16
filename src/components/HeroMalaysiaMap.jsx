import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import './home-theme.css';

const DISTRICTS_GEOJSON_URL = '/data/administrative_2_district.geojson';

const STATE_NORMALIZE = {
  Penang: 'Pulau Pinang',
  Malacca: 'Melaka',
  'W.P. Kuala Lumpur': 'Kuala Lumpur',
  'W.P. Labuan': 'Labuan',
  'W.P. Putrajaya': 'Putrajaya',
};

const PRICE_PALETTE = [
  'var(--rv-map-price-1)',
  'var(--rv-map-price-2)',
  'var(--rv-map-price-3)',
  'var(--rv-map-price-4)',
  'var(--rv-map-price-5)',
];
const RATIO_PALETTE = [
  { max: 25, label: '<25%', fill: 'var(--rv-map-ratio-1)' },
  { max: 30, label: '25–30%', fill: 'var(--rv-map-ratio-2)' },
  { max: 40, label: '>30–40%', fill: 'var(--rv-map-ratio-3)' },
  { label: '>40%', fill: 'var(--rv-map-ratio-4)' },
];
const HOTSPOT_RING_RADII = [10, 16, 22];
const UNAVAILABLE_FILL = 'var(--rv-map-no-data)';

// Major Malaysian rental hub beacons projected directly onto the choropleth
const RENTAL_HUB_BEACONS = [
  { id: 'kl', label: 'KL / Petaling', state: 'Kuala Lumpur', district: 'Kuala Lumpur', lon: 101.68, lat: 3.14, dx: -26, dy: -52, align: 'right' },
  { id: 'pg', label: 'Pulau Pinang', state: 'Pulau Pinang', district: 'Timur Laut', lon: 100.33, lat: 5.41, dx: 34, dy: -46, align: 'left' },
  { id: 'jb', label: 'Johor Bahru', state: 'Johor', district: 'Johor Bahru', lon: 103.75, lat: 1.49, dx: 38, dy: -48, align: 'left' },
  { id: 'kch', label: 'Kuching', state: 'Sarawak', district: 'Kuching', lon: 110.34, lat: 1.55, dx: -32, dy: -54, align: 'right' },
  { id: 'kk', label: 'Kota Kinabalu', state: 'Sabah', district: 'Kota Kinabalu', lon: 116.07, lat: 5.98, dx: -38, dy: -36, align: 'right' },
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

const geometryCenter = (geometry) => {
  if (!geometry?.coordinates) return null;
  const ring =
    geometry.type === 'Polygon'
      ? geometry.coordinates[0]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates[0]?.[0]
        : null;
  if (!Array.isArray(ring) || ring.length === 0) return null;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [x, y] = projectCoord(ring[i][0], ring[i][1]);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [(minX + maxX) / 2, (minY + maxY) / 2];
};

const cleanDistrictName = (name) =>
  String(name || '')
    .trim()
    .replace(/^(?:Daerah|W\.\s*P\.|Wilayah Persekutuan)\s+/i, '');

const normalizeDistrict = (name) => cleanDistrictName(name).toLowerCase();

const normalizeState = (name) => {
  const s = String(name || '').trim();
  const mapped = STATE_NORMALIZE[s] || s;
  return mapped.toLowerCase();
};

/**
 * Floating 3D-extruded SVG choropleth of Malaysia's districts supporting live
 * Harga Sewa and Nisbah DOSM modes.
 */
function HeroMalaysiaMap({ districtsData = [], hotspotsData = [], defaultMode = 'affordability', externalHighlight = null, onSpotlightChange }) {
  const navigate = useNavigate();
  const [features, setFeatures] = useState([]);
  const [hovered, setHovered] = useState(null);
  const mode = defaultMode;
  const [activeHubIdx, setActiveHubIdx] = useState(0);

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
            cleanDistrict: cleanDistrictName(district),
            path: geometryToPath(f.geometry),
            center: geometryCenter(f.geometry),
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

  // A positive monthly change marks a confirmed hotspot. The fallback hubs are geographic context.
  const activeHubs = useMemo(() => {
    if (Array.isArray(hotspotsData) && hotspotsData.length > 0 && features.length > 0) {
      const dynamic = hotspotsData
        .map((hs, idx) => {
          const momPct = Number(hs.mom_pct);
          const monthlyPrice = Number(hs.median_price);
          if (!Number.isFinite(momPct) || momPct <= 0 || !Number.isFinite(monthlyPrice) || monthlyPrice <= 0) {
            return null;
          }
          const stKey = normalizeState(hs.state);
          const dtKey = normalizeDistrict(hs.district);
          const feat = features.find(
            (f) => normalizeState(f.state) === stKey && normalizeDistrict(f.district) === dtKey
          );
          if (!feat?.center) return null;
          const [cx, cy] = feat.center;
          const stat = districtLookup.get(`${stKey}|${dtKey}`) || {
            price: monthlyPrice,
            ratio: 0,
            count: Number(hs.listing_count || 0),
          };
          const align = cx > 550 || (cx > 100 && cx < 350 && cy > 200) ? 'right' : 'left';
          const dx = align === 'right' ? -28 : 28;
          const dy = cy < 110 ? 34 : -46;
          return {
            id: `hs-${feat.id}`,
            label: `${feat.cleanDistrict}`,
            bx: cx,
            by: cy,
            dx,
            dy,
            align,
            pulseOffset: idx * 0.25,
            momPct,
            monthlyPrice,
            stat,
          };
        })
        .filter(Boolean);
      if (dynamic.length > 0) return dynamic;
    }

    return RENTAL_HUB_BEACONS.map((hub) => {
      const key = `${normalizeState(hub.state)}|${normalizeDistrict(hub.district)}`;
      const stat = districtLookup.get(key);
      if (!stat || stat.price <= 0) return null;
      const [bx, by] = projectCoord(hub.lon, hub.lat);
      return { ...hub, bx, by, momPct: 0, stat };
    }).filter(Boolean);
  }, [hotspotsData, features, districtLookup]);

  useEffect(() => {
    if (activeHubs.length <= 1 || hovered || externalHighlight) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const timer = setInterval(() => {
      setActiveHubIdx((prev) => (prev + 1) % activeHubs.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [activeHubs.length, hovered, externalHighlight]);

  const syncedFeature = useMemo(() => {
    if (!externalHighlight || !features.length) return null;
    const targetState = normalizeState(externalHighlight.state);
    const targetDist = normalizeDistrict(externalHighlight.name);
    return features.find(
      (f) => normalizeState(f.state) === targetState && normalizeDistrict(f.district) === targetDist
    ) || null;
  }, [externalHighlight, features]);

  const activeFeature = hovered || syncedFeature;

  const hoveredHotspot = activeFeature ? activeHubs.find((hub) => hub.id === `hs-${activeFeature.id}`) : null;

  const spotlightHub =
    !activeFeature && activeHubs.length > 0
      ? activeHubs[activeHubIdx % activeHubs.length]
      : null;

  useEffect(() => {
    onSpotlightChange?.(spotlightHub);
  }, [spotlightHub, onSpotlightChange]);

  const hasDistrictData = (feat) => {
    const key = `${normalizeState(feat.state)}|${normalizeDistrict(feat.district)}`;
    const stat = districtLookup.get(key);
    return mode === 'affordability' ? Boolean(stat && stat.ratio > 0) : Boolean(stat && stat.price > 0);
  };

  const getFillColor = (feat) => {
    const key = `${normalizeState(feat.state)}|${normalizeDistrict(feat.district)}`;
    const stat = districtLookup.get(key);

    if (mode === 'affordability') {
      if (!stat || stat.ratio <= 0) return UNAVAILABLE_FILL;
      if (stat.ratio < RATIO_PALETTE[0].max) return RATIO_PALETTE[0].fill;
      if (stat.ratio <= RATIO_PALETTE[1].max) return RATIO_PALETTE[1].fill;
      if (stat.ratio <= RATIO_PALETTE[2].max) return RATIO_PALETTE[2].fill;
      return RATIO_PALETTE[3].fill;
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

  const activeStat = activeFeature
    ? districtLookup.get(`${normalizeState(activeFeature.state)}|${normalizeDistrict(activeFeature.district)}`)
    : null;

  const getHoveredBadge = () => {
    if (!activeStat || activeStat.price <= 0) return null;
    if (activeStat.ratio > 0) {
      return activeStat.ratio <= 30
        ? { label: 'Mampu Milik', cls: 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' }
        : { label: 'Membebankan', cls: 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' };
    }
    return null;
  };

  const hoveredBadge = getHoveredBadge();

  return (
    <div className="rv-home-map relative w-full flex flex-col items-center gap-3">
      {/* Tooltip card for hovered/focused/synced district */}
      {activeFeature && (
        <div className="absolute top-12 right-2 sm:right-4 z-20 pointer-events-none bg-white/95 dark:bg-panel/95 backdrop-blur-xl px-3.5 py-2.5 rounded-xl shadow-xl border border-indigo-100 dark:border-line animate-in fade-in duration-150 min-w-[215px]">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-brand">
              <MapPin size={11} />
              {activeFeature.cleanState}
            </span>
            {hoveredBadge && (
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${hoveredBadge.cls}`}>
                {hoveredBadge.label}
              </span>
            )}
          </div>
          <p className="text-sm font-bold text-ink leading-snug">{activeFeature.cleanDistrict}</p>
          <div className="flex items-center justify-between gap-3 text-xs text-copy mt-1">
            <span>
              {activeStat?.price > 0
                ? `Sewa: RM ${activeStat.price.toLocaleString()}`
                : 'Tiada data sewa direkodkan'}
            </span>
            {activeStat?.ratio > 0 && (
              <span className="font-bold text-indigo-700 dark:text-brand">
                Nisbah: {activeStat.ratio.toFixed(1)}%
              </span>
            )}
          </div>
          {hoveredHotspot && (
            <p className="mt-1 text-xs font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
              Median bulanan RM {hoveredHotspot.monthlyPrice.toLocaleString()} · naik {hoveredHotspot.momPct.toFixed(1)}%
            </p>
          )}
        </div>
      )}

      {/* Floating 3D SVG Choropleth */}
      <div className="relative w-full animate-map-float py-2">
        {/* Map-anchored hub surveillance callout (positioned at active hub's projected coordinates) */}
        {spotlightHub && (() => {
          const leftPct = ((spotlightHub.bx + spotlightHub.dx - 10) / 866) * 100;
          const topPct = ((spotlightHub.by + spotlightHub.dy - 8) / 346) * 100;
          const transformClass =
            spotlightHub.align === 'right'
              ? '-translate-x-full -translate-y-full'
              : '-translate-y-full';
          return (
            <div
              key={spotlightHub.id}
              style={{ left: `${leftPct.toFixed(2)}%`, top: `${topPct.toFixed(2)}%` }}
              className={`hidden sm:block absolute z-20 pointer-events-none ${transformClass} bg-white/90 dark:bg-panel/90 backdrop-blur-md px-2.5 py-1.5 rounded-xl shadow-lg border border-indigo-200/80 dark:border-line animate-in fade-in duration-300 min-w-[168px]`}
            >
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${spotlightHub.momPct > 0 ? 'bg-rose-600 dark:bg-rose-300' : 'bg-indigo-600'}`} />
                  <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-600 dark:text-brand">
                    {spotlightHub.label}
                  </span>
                </span>
                {spotlightHub.momPct > 0 && (
                  <span className="text-[9px] font-extrabold text-rose-700 dark:text-rose-300 tabular-nums">
                    <span aria-hidden="true">▲ </span>+{spotlightHub.momPct.toFixed(1)}%
                    <span className="sr-only"> berbanding bulan sebelumnya</span>
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between gap-2 text-[11px] text-copy tabular-nums">
                <span className="font-extrabold text-ink">
                  RM {(spotlightHub.monthlyPrice ?? spotlightHub.stat.price).toLocaleString()}
                </span>
                {spotlightHub.momPct > 0 ? (
                  <span>Median bulanan</span>
                ) : spotlightHub.stat.ratio > 0 && (
                  <span className="font-bold text-indigo-700 dark:text-brand">
                    {spotlightHub.stat.ratio.toFixed(1)}%
                  </span>
                )}
              </div>
              <div className="mt-1.5 h-[2px] w-full rounded-full bg-indigo-100 dark:bg-brand-soft overflow-hidden">
                <div className="h-full w-full bg-indigo-500 animate-callout-progress" />
              </div>
            </div>
          );
        })()}

        <svg
          viewBox="10 8 866 346"
          className="w-full h-auto overflow-visible drop-shadow-[0_16px_22px_rgba(49,46,129,0.16)] dark:drop-shadow-none"
          role="group"
          aria-label="Peta interaktif daerah Malaysia mengikut bajet, harga sewa dan kemampuan"
        >
          {/* 3D Extruded Depth Layer */}
          <g transform="translate(0, 7)" opacity="0.32" className="pointer-events-none" aria-hidden="true">
            {features.map((feat) => (
              <path
                key={`extrude-${feat.id}`}
                d={feat.path}
                fill="var(--rv-map-depth)"
                stroke="var(--rv-map-depth)"
                strokeWidth="0.8"
              />
            ))}
          </g>

          {/* Top Interactive Choropleth Layer */}
          <g>
            {features.map((feat) => {
              const isHovered = activeFeature?.id === feat.id;
              const hasData = hasDistrictData(feat);
              return (
                <path
                  key={feat.id}
                  d={feat.path}
                  tabIndex={0}
                  role="button"
                  aria-label={`${feat.cleanDistrict}, ${feat.cleanState}`}
                  fill={isHovered ? 'var(--rv-map-active)' : getFillColor(feat)}
                  stroke={isHovered ? 'var(--rv-map-highlight)' : hasData ? 'var(--rv-map-border)' : 'var(--rv-map-no-data-border)'}
                  strokeWidth={isHovered ? 1.5 : 0.7}
                  strokeDasharray={isHovered || hasData ? undefined : '2 2'}
                  className="rv-home-map-district transition-colors duration-150 cursor-pointer focus:outline-none"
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

          {/* Confirmed hotspots pulse. Fallback rental hubs stay static. */}
          {features.length > 0 && activeHubs.length > 0 && (
            <g className="pointer-events-none" aria-hidden="true">
              {activeHubs.map((hub) => {
                const isSpotlight = spotlightHub?.id === hub.id;
                return (
                  <g
                    key={hub.id}
                    className={hub.momPct > 0 ? 'rv-map-hotspot' : 'rv-map-fallback-hub'}
                    transform={`translate(${hub.bx.toFixed(1)}, ${hub.by.toFixed(1)})`}
                  >
                    {isSpotlight && (
                      <>
                        <line
                          x1="0"
                          y1="0"
                          x2={hub.dx}
                          y2={hub.dy}
                          stroke="var(--rv-map-beacon)"
                          strokeOpacity="0.75"
                          strokeWidth="1.2"
                          strokeDasharray="3 3"
                        />
                        <circle cx={hub.dx} cy={hub.dy} r="2.1" fill="var(--rv-map-beacon)" />
                      </>
                    )}
                    {hub.momPct > 0 && HOTSPOT_RING_RADII.map((radius, index) => (
                      <circle
                        key={radius}
                        r={radius}
                        className="rv-map-hotspot-ring"
                        style={{ animationDelay: `-${(hub.pulseOffset + index * 1.05).toFixed(2)}s` }}
                      />
                    ))}
                    <circle
                      cx="0"
                      cy="0"
                      r={isSpotlight ? '3.1' : '2.6'}
                      fill="var(--rv-map-highlight)"
                      stroke={hub.momPct > 0 ? 'var(--rv-map-hotspot)' : 'var(--rv-map-beacon)'}
                      strokeWidth={isSpotlight ? '1.6' : '1.2'}
                    />
                  </g>
                );
              })}
            </g>
          )}
        </svg>
      </div>

      <ul
        className={mode === 'affordability' ? 'sr-only' : 'flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-copy'}
        aria-label="Petunjuk peta"
      >
        {mode === 'affordability' ? (
          <>
            <li>Nisbah sewa kepada pendapatan</li>
            {RATIO_PALETTE.map(({ label, fill }) => (
              <li key={label} className="inline-flex items-center gap-1">
                <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ backgroundColor: fill }} />
                {label}
              </li>
            ))}
          </>
        ) : (
          <li className="inline-flex items-center gap-1">
            Sewa rendah
            <span aria-hidden="true" className="inline-flex overflow-hidden rounded-sm">
              {PRICE_PALETTE.map((fill) => (
                <span key={fill} className="size-2.5" style={{ backgroundColor: fill }} />
              ))}
            </span>
            Sewa tinggi
          </li>
        )}
        <li className="sr-only">Tiada data</li>
      </ul>
    </div>
  );
}

export default HeroMalaysiaMap;
