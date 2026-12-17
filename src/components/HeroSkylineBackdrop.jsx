import React from 'react';
import './home-theme.css';

function FarHorizonTile({ tileId }) {
  return (
    <svg
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      className="w-1/2 h-full shrink-0"
      fill="none"
    >
      <defs>
        <linearGradient id={`farHill-${tileId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--rv-skyline-far-hills)" stopOpacity="0.11" />
          <stop offset="100%" stopColor="var(--rv-skyline-haze)" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id={`farApt-${tileId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--rv-skyline-far-apartments)" stopOpacity="0.14" />
          <stop offset="100%" stopColor="var(--rv-skyline-horizon)" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      {/* Seamless rolling Malaysian hills (matching start & end height at y=156) */}
      <path
        d="M0,156 C180,118 320,172 520,142 C720,112 880,168 1080,136 C1240,110 1340,144 1440,156 L1440,220 L0,220 Z"
        fill={`url(#farHill-${tileId})`}
      />

      {/* Distant mid-rise residential apartment clusters */}
      <g fill={`url(#farApt-${tileId})`}>
        <rect x="74" y="102" width="46" height="118" rx="3" />
        <rect x="128" y="118" width="38" height="102" rx="3" />

        <rect x="380" y="92" width="52" height="128" rx="3" />
        <rect x="390" y="84" width="32" height="8" rx="2" />
        <rect x="440" y="112" width="42" height="108" rx="3" />

        <rect x="720" y="96" width="54" height="124" rx="3" />
        <rect x="782" y="114" width="44" height="106" rx="3" />

        <rect x="1060" y="88" width="50" height="132" rx="3" />
        <rect x="1070" y="80" width="30" height="8" rx="2" />
        <rect x="1118" y="108" width="46" height="112" rx="3" />

        <rect x="1320" y="104" width="48" height="116" rx="3" />
      </g>

      {/* Iconic Malaysian Landmarks (Petronas Twin Towers / KLCC & Menara TRX) */}
      <g fill={`url(#farApt-${tileId})`}>
        {/* Petronas Twin Towers (KLCC) */}
        <g>
          {/* Tower 1 (Left) */}
          <rect x="556" y="72" width="22" height="148" rx="2" />
          <rect x="560" y="54" width="14" height="18" rx="1" />
          <polygon points="564,54 567,22 570,54" />
          {/* Tower 2 (Right) */}
          <rect x="594" y="72" width="22" height="148" rx="2" />
          <rect x="598" y="54" width="14" height="18" rx="1" />
          <polygon points="602,54 605,22 608,54" />
          {/* Skybridge */}
          <rect x="578" y="116" width="16" height="6" rx="1" />
        </g>

        {/* Menara TRX (The Exchange 106) */}
        <g>
          <polygon points="914,220 918,62 946,62 950,220" />
          {/* Faceted Crown */}
          <polygon points="918,62 932,20 946,62" />
          <line x1="932" y1="20" x2="932" y2="62" stroke="var(--rv-skyline-architecture-detail)" strokeOpacity="0.45" strokeWidth="1" />
        </g>
      </g>
    </svg>
  );
}

const TERES_LEFT = [178, 238, 298, 358];
const SEMID_CENTER = [612, 692, 766];
const TERES_RIGHT = [1014, 1074, 1134, 1194];
const ROOF_PRICE_TAGS = [
  { x: 248, y: 112, type: 'Teres', label: 'Teres · RM 2,100', delay: '0s' },
  { x: 522, y: 34, type: 'Kondo', label: 'Kondo · RM 2,300', delay: '1.8s' },
  { x: 866, y: 58, type: 'Pangsapuri', label: 'Pangsapuri · RM 1,350', delay: '3.4s' },
  { x: 1112, y: 112, type: 'Bandar', label: 'Bandar · RM 1,600', delay: '4.9s' },
];
const TWINKLE_WINDOWS = [
  { x: 190, y: 174, delay: '0s' },
  { x: 250, y: 174, delay: '1.3s' },
  { x: 310, y: 174, delay: '2.7s' },
  { x: 370, y: 174, delay: '0.8s' },
  { x: 540, y: 112, delay: '2.1s' },
  { x: 558, y: 128, delay: '3.6s' },
  { x: 626, y: 172, delay: '1.1s' },
  { x: 706, y: 172, delay: '2.9s' },
  { x: 780, y: 172, delay: '0.4s' },
  { x: 882, y: 118, delay: '3.2s' },
  { x: 1026, y: 174, delay: '1.8s' },
  { x: 1086, y: 174, delay: '3.9s' },
  { x: 1146, y: 174, delay: '0.6s' },
  { x: 1206, y: 174, delay: '2.4s' },
  { x: 1314, y: 116, delay: '1.5s' },
];

function MidNeighborhoodTile({ tileId, priceTags }) {
  return (
    <div className="relative w-1/2 h-full shrink-0">
      <svg
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="w-full h-full"
        fill="none"
      >
      <defs>
        <linearGradient id={`condoMid-${tileId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--rv-skyline-apartments)" stopOpacity="0.20" />
          <stop offset="100%" stopColor="var(--rv-skyline-haze)" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={`teresMid-${tileId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--rv-skyline-neighborhood)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--rv-skyline-horizon)" stopOpacity="0.32" />
        </linearGradient>
      </defs>

      {/* Modern Stepped Condominiums & Mid-Rise Apartments */}
      <g fill={`url(#condoMid-${tileId})`}>
        <rect x="26" y="88" width="64" height="132" rx="3" />
        <rect x="36" y="78" width="44" height="10" rx="2" />
        <rect x="102" y="110" width="50" height="110" rx="3" />

        <rect x="458" y="98" width="62" height="122" rx="3" />
        <rect x="520" y="72" width="58" height="148" rx="3" />
        <rect x="530" y="62" width="38" height="10" rx="2" />

        <rect x="862" y="86" width="62" height="134" rx="3" />
        <rect x="924" y="108" width="52" height="112" rx="3" />

        <rect x="1294" y="76" width="66" height="144" rx="3" />
        <rect x="1306" y="66" width="42" height="10" rx="2" />
        <rect x="1370" y="106" width="46" height="114" rx="3" />
      </g>

      {/* Balcony lines on apartments & condos */}
      <g stroke="var(--rv-skyline-architecture-detail)" strokeOpacity="0.58" strokeWidth="1.2">
        {[104, 120, 136, 152, 168].map((y) => (
          <React.Fragment key={y}>
            <line x1="34" y1={y} x2="82" y2={y} />
            <line x1="528" y1={y - 12} x2="570" y2={y - 12} />
            <line x1="870" y1={y - 4} x2="916" y2={y - 4} />
            <line x1="1304" y1={y - 8} x2="1350" y2={y - 8} />
          </React.Fragment>
        ))}
      </g>

      {/* Taman Rumah Teres & Semi-D Neighborhoods (pitched roofs) */}
      <g fill={`url(#teresMid-${tileId})`}>
        {TERES_LEFT.map((x) => (
          <g key={`tl-${x}`}>
            <polygon points={`${x - 5},164 ${x + 27},140 ${x + 59},164`} />
            <rect x={x} y="164" width="54" height="56" />
            <rect className="rv-skyline-house-window" x={x + 11} y="173" width="11" height="9" rx="1" />
          </g>
        ))}

        {SEMID_CENTER.map((x) => (
          <g key={`sd-${x}`}>
            <polygon points={`${x - 6},160 ${x + 31},134 ${x + 68},160`} />
            <rect x={x} y="160" width="62" height="60" />
            <rect className="rv-skyline-house-window" x={x + 13} y="169" width="12" height="10" rx="1" />
            <rect className="rv-skyline-house-window" x={x + 37} y="169" width="12" height="10" rx="1" />
          </g>
        ))}

        {TERES_RIGHT.map((x) => (
          <g key={`tr-${x}`}>
            <polygon points={`${x - 5},164 ${x + 27},140 ${x + 59},164`} />
            <rect x={x} y="164" width="54" height="56" />
            <rect className="rv-skyline-house-window" x={x + 32} y="173" width="11" height="9" rx="1" />
          </g>
        ))}
      </g>

      {/* Warm twinkling residential windows */}
      <g fill="var(--rv-skyline-windows)">
        {TWINKLE_WINDOWS.map((w, i) => (
          <g
            key={`tw-${i}`}
            className="animate-window-twinkle"
            style={{ animationDelay: w.delay }}
          >
            <rect x={w.x} y={w.y} width="9" height="9" rx="1.5" />
            <rect x={w.x + 15} y={w.y} width="9" height="9" rx="1.5" />
          </g>
        ))}
      </g>

      {/* Neighborhood Trees & Garden Hedges */}
      <g fill="var(--rv-skyline-neighborhood)" fillOpacity="0.17">
        <circle cx="164" cy="180" r="18" />
        <circle cx="436" cy="176" r="20" />
        <circle cx="594" cy="182" r="16" />
        <circle cx="844" cy="178" r="18" />
        <circle cx="996" cy="178" r="19" />
        <circle cx="1274" cy="180" r="19" />
        <circle cx="1428" cy="182" r="16" />
      </g>
    </svg>

      {/* Undistorted HTML floating rental price pills anchored above rooftops */}
      {priceTags.map((tag, idx) => (
        <span
          key={`tag-${tileId}-${idx}`}
          style={{
            left: `${((tag.x + 29) / 1440) * 100}%`,
            top: `${(tag.y / 220) * 100}%`,
            animationDelay: tag.delay,
          }}
          className="absolute -translate-x-1/2 hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-panel/90 border border-indigo-300/55 dark:border-line text-[10px] font-bold text-indigo-700/90 dark:text-brand tabular-nums whitespace-nowrap shadow-2xs animate-tag-float"
        >
          {tag.label}
        </span>
      ))}
    </div>
  );
}

/**
 * Animated Malaysian residential housing backdrop for the Home workspace.
 * Combines living aurora sky washes, gently rotating sun rays, drifting SVG clouds,
 * and a 2-layer seamless parallax scrolling neighborhood panorama (rolling hills,
 * taman rumah teres, semi-D, mid-rise apartments, and stepped condominiums).
 */
function HeroSkylineBackdrop({ activePrice = 0 }) {
  const [parallax, setParallax] = React.useState({ x: 0, y: 0 });

  React.useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    let rafId = 0;
    const onMove = (e) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => setParallax({ x: nx, y: ny }));
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const priceTags = React.useMemo(() => {
    const base = Number(activePrice) || 0;
    if (base <= 0) return ROOF_PRICE_TAGS;
    const scales = [0.9, 1.0, 0.65, 0.78];
    return ROOF_PRICE_TAGS.map((tag, idx) => {
      const val = Math.max(400, Math.round((base * scales[idx]) / 50) * 50);
      return { ...tag, label: `${tag.type} · RM ${val.toLocaleString()}` };
    });
  }, [activePrice]);
  return (
    <div
      aria-hidden="true"
      className="rv-home-skyline absolute inset-0 overflow-hidden pointer-events-none select-none"
    >
      {/* Base ivory-sky-mint architectural wash (dot-free) */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#eef5ff] dark:from-[#121e39] via-[#ecf8f7] dark:via-[#121c30] to-[#fbf6ec] dark:to-page" />

      {/* Orbiting translucent ambient sky aurora washes */}
      <div className="absolute -top-24 -left-24 w-[44vw] h-[44vw] max-w-[620px] max-h-[620px] rounded-full bg-gradient-to-br from-indigo-200/40 dark:from-indigo-600/20 via-sky-100/25 dark:via-sky-700/10 to-transparent blur-3xl animate-aurora-1" />
      <div className="absolute top-[18%] -right-24 w-[40vw] h-[40vw] max-w-[560px] max-h-[560px] rounded-full bg-gradient-to-tl from-teal-200/40 dark:from-teal-700/20 via-emerald-100/25 dark:via-emerald-800/10 to-transparent blur-3xl animate-aurora-2" />

      {/* Soft light source for both the day and night skyline */}
      <div className="absolute top-[4%] right-[14%] w-48 h-48 sm:w-64 sm:h-64 flex items-center justify-center">
        <div className="w-40 h-40 sm:w-52 sm:h-52 rounded-full animate-sun-glow relative">
          <div className="w-full h-full rounded-full bg-gradient-to-br from-amber-200/75 dark:from-indigo-300/15 via-amber-100/40 dark:via-sky-300/10 to-transparent blur-2xl" />
          <div className="absolute inset-11 rounded-full bg-amber-50/90 dark:bg-slate-300/20 blur-md" />
        </div>
      </div>

      {/* Crisp translucent SVG clouds gliding continuously across the sky (with subtle mouse parallax) */}
      <div
        className="absolute inset-0 transition-transform duration-300 ease-out"
        style={{ transform: `translate3d(${(parallax.x * 6).toFixed(1)}px, ${(parallax.y * 4).toFixed(1)}px, 0)` }}
      >
        <svg
          viewBox="0 0 240 80"
          className="absolute top-[9%] left-0 w-44 sm:w-56 text-white/45 dark:text-slate-500/10 animate-cloud-pass-1"
          style={{ animationDelay: '-14s' }}
          fill="currentColor"
        >
          <path d="M44 64h148a22 22 0 0 0 4-43.6A34 34 0 0 0 132 14a30 30 0 0 0-54 14.5A20 20 0 0 0 44 64Z" />
        </svg>

        <svg
          viewBox="0 0 260 88"
          className="absolute top-[20%] left-0 w-52 sm:w-64 text-white/35 dark:text-slate-500/10 animate-cloud-pass-2"
          style={{ animationDelay: '-38s' }}
          fill="currentColor"
        >
          <path d="M36 70h176a20 20 0 0 0 5-39.4A36 36 0 0 0 150 18a28 28 0 0 0-50 12 22 22 0 0 0-64 40Z" />
        </svg>

        <svg
          viewBox="0 0 200 68"
          className="absolute top-[33%] left-0 w-32 sm:w-44 text-white/25 dark:text-slate-500/10 animate-cloud-pass-3"
          style={{ animationDelay: '-26s' }}
          fill="currentColor"
        >
          <path d="M30 56h134a16 16 0 0 0 3-31.6A26 26 0 0 0 118 14a22 22 0 0 0-40 10A16 16 0 0 0 30 56Z" />
        </svg>
      </div>

      {/* Parallax Layer 1 (Far): Rolling Malaysian hills & distant apartments */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[175px] sm:h-[205px] lg:h-[225px] overflow-hidden transition-transform duration-300 ease-out"
        style={{ transform: `translate3d(${(parallax.x * 3).toFixed(1)}px, ${(parallax.y * 2).toFixed(1)}px, 0)` }}
      >
        <div className="flex w-[200%] h-full animate-panorama-slow">
          <FarHorizonTile tileId="a" />
          <FarHorizonTile tileId="b" />
        </div>
      </div>

      {/* Parallax Layer 2 (Mid-Foreground): Malaysian taman teres, semi-D & condos */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[165px] sm:h-[195px] lg:h-[215px] overflow-hidden transition-transform duration-300 ease-out"
        style={{ transform: `translate3d(${(parallax.x * -5).toFixed(1)}px, ${(parallax.y * -3).toFixed(1)}px, 0)` }}
      >
        <div className="flex w-[200%] h-full animate-panorama-mid">
          <MidNeighborhoodTile tileId="a" priceTags={priceTags} />
          <MidNeighborhoodTile tileId="b" priceTags={priceTags} />
        </div>
      </div>

      {/* Soft upward atmospheric mist so foreground typography stays crisp */}
      <div className="absolute bottom-0 inset-x-0 h-[110px] sm:h-[130px] bg-gradient-to-t from-white/90 dark:from-page/90 via-white/45 dark:via-page/45 to-transparent" />
    </div>
  );
}

export default HeroSkylineBackdrop;
