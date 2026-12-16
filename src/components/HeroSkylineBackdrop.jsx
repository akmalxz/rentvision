import React from 'react';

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
          <stop offset="0%" stopColor="#0f766e" stopOpacity="0.11" />
          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id={`farApt-${tileId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.22" />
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
    </svg>
  );
}

const TERES_LEFT = [178, 238, 298, 358];
const SEMID_CENTER = [612, 692, 766];
const TERES_RIGHT = [1014, 1074, 1134, 1194];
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

function MidNeighborhoodTile({ tileId }) {
  return (
    <svg
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      className="w-1/2 h-full shrink-0"
      fill="none"
    >
      <defs>
        <linearGradient id={`condoMid-${tileId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.20" />
          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={`teresMid-${tileId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d9488" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.32" />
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
      <g stroke="#ffffff" strokeOpacity="0.58" strokeWidth="1.2">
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
          </g>
        ))}

        {SEMID_CENTER.map((x) => (
          <g key={`sd-${x}`}>
            <polygon points={`${x - 6},160 ${x + 31},134 ${x + 68},160`} />
            <rect x={x} y="160" width="62" height="60" />
          </g>
        ))}

        {TERES_RIGHT.map((x) => (
          <g key={`tr-${x}`}>
            <polygon points={`${x - 5},164 ${x + 27},140 ${x + 59},164`} />
            <rect x={x} y="164" width="54" height="56" />
          </g>
        ))}
      </g>

      {/* Warm twinkling residential windows */}
      <g fill="#fde68a">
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
      <g fill="#0d9488" fillOpacity="0.17">
        <circle cx="164" cy="180" r="18" />
        <circle cx="436" cy="176" r="20" />
        <circle cx="594" cy="182" r="16" />
        <circle cx="844" cy="178" r="18" />
        <circle cx="996" cy="178" r="19" />
        <circle cx="1274" cy="180" r="19" />
        <circle cx="1428" cy="182" r="16" />
      </g>
    </svg>
  );
}

/**
 * Animated Malaysian residential housing backdrop for the Home workspace.
 * Combines living aurora sky washes, gently rotating sun rays, drifting SVG clouds,
 * and a 2-layer seamless parallax scrolling neighborhood panorama (rolling hills,
 * taman rumah teres, semi-D, mid-rise apartments, and stepped condominiums).
 */
function HeroSkylineBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none select-none"
    >
      {/* Base ivory-sky-mint architectural wash (dot-free) */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#eef5ff] via-[#ecf8f7] to-[#fbf6ec]" />

      {/* Orbiting translucent ambient sky aurora washes */}
      <div className="absolute -top-24 -left-24 w-[44vw] h-[44vw] max-w-[620px] max-h-[620px] rounded-full bg-gradient-to-br from-indigo-200/40 via-sky-100/25 to-transparent blur-3xl animate-aurora-1" />
      <div className="absolute top-[18%] -right-24 w-[40vw] h-[40vw] max-w-[560px] max-h-[560px] rounded-full bg-gradient-to-tl from-teal-200/40 via-emerald-100/25 to-transparent blur-3xl animate-aurora-2" />

      {/* Warm morning sun with softly rotating rays */}
      <div className="absolute top-[4%] right-[14%] w-48 h-48 sm:w-64 sm:h-64 flex items-center justify-center">
        <svg
          viewBox="0 0 200 200"
          className="absolute inset-0 w-full h-full opacity-35 animate-sun-rays"
          fill="none"
        >
          {Array.from({ length: 12 }).map((_, idx) => (
            <line
              key={idx}
              x1="100"
              y1="14"
              x2="100"
              y2="46"
              stroke="#f59e0b"
              strokeOpacity="0.45"
              strokeWidth="2"
              strokeLinecap="round"
              transform={`rotate(${idx * 30} 100 100)`}
            />
          ))}
        </svg>
        <div className="w-40 h-40 sm:w-52 sm:h-52 rounded-full animate-sun-glow relative">
          <div className="w-full h-full rounded-full bg-gradient-to-br from-amber-200/75 via-amber-100/40 to-transparent blur-2xl" />
          <div className="absolute inset-11 rounded-full bg-amber-50/90 blur-md" />
        </div>
      </div>

      {/* Crisp translucent SVG clouds gliding continuously across the sky */}
      <svg
        viewBox="0 0 240 80"
        className="absolute top-[9%] left-0 w-44 sm:w-56 text-white/85 drop-shadow-[0_4px_12px_rgba(148,163,184,0.12)] animate-cloud-pass-1"
        style={{ animationDelay: '-14s' }}
        fill="currentColor"
      >
        <path d="M44 64h148a22 22 0 0 0 4-43.6A34 34 0 0 0 132 14a30 30 0 0 0-54 14.5A20 20 0 0 0 44 64Z" />
      </svg>

      <svg
        viewBox="0 0 260 88"
        className="absolute top-[20%] left-0 w-52 sm:w-64 text-white/70 drop-shadow-[0_4px_12px_rgba(148,163,184,0.10)] animate-cloud-pass-2"
        style={{ animationDelay: '-38s' }}
        fill="currentColor"
      >
        <path d="M36 70h176a20 20 0 0 0 5-39.4A36 36 0 0 0 150 18a28 28 0 0 0-50 12 22 22 0 0 0-64 40Z" />
      </svg>

      <svg
        viewBox="0 0 200 68"
        className="absolute top-[33%] left-0 w-32 sm:w-44 text-white/60 animate-cloud-pass-3"
        style={{ animationDelay: '-26s' }}
        fill="currentColor"
      >
        <path d="M30 56h134a16 16 0 0 0 3-31.6A26 26 0 0 0 118 14a22 22 0 0 0-40 10A16 16 0 0 0 30 56Z" />
      </svg>

      {/* Parallax Layer 1 (Far): Rolling Malaysian hills & distant apartments */}
      <div className="absolute bottom-0 left-0 right-0 h-[175px] sm:h-[205px] lg:h-[225px] overflow-hidden">
        <div className="flex w-[200%] h-full animate-panorama-slow">
          <FarHorizonTile tileId="a" />
          <FarHorizonTile tileId="b" />
        </div>
      </div>

      {/* Parallax Layer 2 (Mid-Foreground): Malaysian taman teres, semi-D & condos */}
      <div className="absolute bottom-0 left-0 right-0 h-[165px] sm:h-[195px] lg:h-[215px] overflow-hidden">
        <div className="flex w-[200%] h-full animate-panorama-mid">
          <MidNeighborhoodTile tileId="a" />
          <MidNeighborhoodTile tileId="b" />
        </div>
      </div>

      {/* Soft upward atmospheric mist so foreground typography stays crisp */}
      <div className="absolute bottom-0 inset-x-0 h-[110px] sm:h-[130px] bg-gradient-to-t from-white/90 via-white/45 to-transparent" />
    </div>
  );
}

export default HeroSkylineBackdrop;
