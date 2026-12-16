import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import jataNegaraLogo from '../assets/jata-negara.png';

function Footer() {
  return (
    <div className="relative z-10 border-t border-slate-900/10 dark:border-line bg-[#f8fafc]/90 dark:bg-page/90 backdrop-blur-sm">
      <footer className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-6 text-slate-600 dark:text-copy">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-10">

          {/* Left Brand & NBDAC Seal */}
          <div className="lg:col-span-4 space-y-5">
            <div className="flex items-center gap-3">
              <img
                src={jataNegaraLogo}
                alt="Jata Negara Malaysia"
                className="h-10 w-auto object-contain shrink-0"
              />
              <div>
                <p className="text-sm font-extrabold text-slate-900 dark:text-ink leading-tight">
                  Kementerian Ekonomi
                </p>
                <p className="text-xs font-medium text-slate-500 dark:text-muted">
                  Jabatan Statistik Malaysia
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-muted leading-relaxed max-w-xs">
              Platform pemantauan kadar sewa dan kemampuan kediaman Malaysia berasaskan data DOSM HIES &amp; NAPIC.
            </p>

            <div
              title="National Big Data Analytics Centre (NBDAC)"
              className="mx-auto lg:mx-0 mt-6 w-[156px] opacity-[0.26] transition-opacity duration-500 hover:opacity-80 sm:w-[176px]"
            >
              <svg viewBox="0 0 512 512" className="nb-mark w-full h-auto" role="img" aria-label="National Big Data Analytics Centre (NBDAC)">
                <defs>
                  <path id="nb-arc-top" d="M 50,256 a 206,206 0 1,1 412,0" />
                  <clipPath id="nb-disc"><circle cx="256" cy="256" r="256" /></clipPath>
                  <path id="nb-arc-bottom" d="M 33,256 a 223,223 0 0,0 446,0" />
                </defs>
                <circle cx="256" cy="256" r="256" fill="#002060" />
                <circle cx="256" cy="255" r="242" fill="#fff" />
                <circle cx="256" cy="255" r="236" fill="#3B9F9F" />
                <circle cx="256" cy="261" r="199" fill="#002060" />
                <circle className="nb-sweep" cx="256" cy="256" r="217" fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="34" strokeDasharray="170 1194" />
                <text fill="#fff" fontSize="27" fontWeight="700" fontFamily="inherit">
                  <textPath href="#nb-arc-top" startOffset="50%" textAnchor="middle" textLength="542" lengthAdjust="spacingAndGlyphs">
                    NATIONAL BIG DATA ANALYTICS CENTRE
                  </textPath>
                </text>
                <text fill="#fff" fontSize="15" fontWeight="700" fontFamily="inherit">
                  <textPath href="#nb-arc-bottom" startOffset="50%" textAnchor="middle" textLength="134" lengthAdjust="spacing">
                    • SINCE 2025 •
                  </textPath>
                </text>
                <g stroke="#fff" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3">
                  <line className="nb-draw" pathLength="1" x1="132" y1="210" x2="132" y2="171" style={{ animationDelay: '0s' }} />
                  <line className="nb-draw" pathLength="1" x1="189" y1="210" x2="189" y2="171" style={{ animationDelay: '0.3s' }} />
                  <line className="nb-draw" pathLength="1" x1="213" y1="210" x2="213" y2="144" style={{ animationDelay: '0.6s' }} />
                  <line className="nb-draw" pathLength="1" x1="237" y1="210" x2="237" y2="84" style={{ animationDelay: '0.9s' }} />
                  <line className="nb-draw" pathLength="1" x1="259" y1="210" x2="259" y2="103" style={{ animationDelay: '1.2s' }} />
                  <line className="nb-draw" pathLength="1" x1="286" y1="210" x2="286" y2="130" style={{ animationDelay: '1.5s' }} />
                  <line className="nb-draw" pathLength="1" x1="308" y1="210" x2="308" y2="161" style={{ animationDelay: '1.8s' }} />
                  <line className="nb-draw" pathLength="1" x1="331" y1="210" x2="331" y2="176" style={{ animationDelay: '2.1s' }} />
                  <line className="nb-draw" pathLength="1" x1="131" y1="304" x2="131" y2="346" style={{ animationDelay: '0.15s' }} />
                  <line className="nb-draw" pathLength="1" x1="188" y1="304" x2="188" y2="346" style={{ animationDelay: '0.45s' }} />
                  <line className="nb-draw" pathLength="1" x1="212" y1="304" x2="212" y2="371" style={{ animationDelay: '0.75s' }} />
                  <line className="nb-draw" pathLength="1" x1="235" y1="304" x2="235" y2="431" style={{ animationDelay: '1.05s' }} />
                  <line className="nb-draw" pathLength="1" x1="258" y1="304" x2="258" y2="414" style={{ animationDelay: '1.35s' }} />
                  <line className="nb-draw" pathLength="1" x1="284" y1="304" x2="284" y2="386" style={{ animationDelay: '1.65s' }} />
                  <line className="nb-draw" pathLength="1" x1="307" y1="304" x2="307" y2="352" style={{ animationDelay: '1.95s' }} />
                  <line className="nb-draw" pathLength="1" x1="329" y1="304" x2="329" y2="340" style={{ animationDelay: '2.25s' }} />
                  <polyline className="nb-draw" pathLength="1" points="132,171 155,195 189,171" style={{ animationDelay: '0.5s' }} />
                  <polyline className="nb-draw" pathLength="1" points="331,176 384,180 401,160" style={{ animationDelay: '1.1s' }} />
                  <polyline className="nb-draw" pathLength="1" points="131,346 154,321 188,346" style={{ animationDelay: '1.7s' }} />
                  <polyline className="nb-draw" pathLength="1" points="329,340 382,335 404,354" style={{ animationDelay: '2.3s' }} />
                </g>
                <circle className="nb-node" cx="132" cy="171" r="10" fill="#fff" style={{ animationDelay: '0.09931s' }} />
                <circle className="nb-node" cx="189" cy="171" r="10" fill="#fff" style={{ animationDelay: '0.571034s' }} />
                <circle className="nb-node" cx="213" cy="144" r="10" fill="#fff" style={{ animationDelay: '0.769655s' }} />
                <circle className="nb-node" cx="237" cy="84" r="10" fill="#fff" style={{ animationDelay: '0.968276s' }} />
                <circle className="nb-node" cx="259" cy="103" r="10" fill="#fff" style={{ animationDelay: '1.150345s' }} />
                <circle className="nb-node" cx="286" cy="130" r="10" fill="#fff" style={{ animationDelay: '1.373793s' }} />
                <circle className="nb-node" cx="308" cy="161" r="10" fill="#fff" style={{ animationDelay: '1.555862s' }} />
                <circle className="nb-node" cx="331" cy="176" r="10" fill="#fff" style={{ animationDelay: '1.746207s' }} />
                <circle className="nb-node" cx="131" cy="346" r="10" fill="#fff" style={{ animationDelay: '0.491034s' }} />
                <circle className="nb-node" cx="188" cy="346" r="10" fill="#fff" style={{ animationDelay: '0.962759s' }} />
                <circle className="nb-node" cx="212" cy="371" r="10" fill="#fff" style={{ animationDelay: '1.161379s' }} />
                <circle className="nb-node" cx="235" cy="431" r="10" fill="#fff" style={{ animationDelay: '1.351724s' }} />
                <circle className="nb-node" cx="258" cy="414" r="10" fill="#fff" style={{ animationDelay: '1.542069s' }} />
                <circle className="nb-node" cx="284" cy="386" r="10" fill="#fff" style={{ animationDelay: '1.757241s' }} />
                <circle className="nb-node" cx="307" cy="352" r="10" fill="#fff" style={{ animationDelay: '1.947586s' }} />
                <circle className="nb-node" cx="329" cy="340" r="10" fill="#fff" style={{ animationDelay: '2.129655s' }} />
                <circle className="nb-node" cx="155" cy="195" r="10" fill="#fff" style={{ animationDelay: '0.289655s' }} />
                <circle className="nb-node" cx="384" cy="180" r="10" fill="#fff" style={{ animationDelay: '2.184828s' }} />
                <circle className="nb-node" cx="401" cy="160" r="10" fill="#fff" style={{ animationDelay: '2.325517s' }} />
                <circle className="nb-node" cx="154" cy="321" r="10" fill="#fff" style={{ animationDelay: '0.681379s' }} />
                <circle className="nb-node" cx="382" cy="335" r="10" fill="#fff" style={{ animationDelay: '2.568276s' }} />
                <circle className="nb-node" cx="404" cy="354" r="10" fill="#fff" style={{ animationDelay: '2.750345s' }} />
                <rect x="0" y="210" width="512" height="94" fill="#002060" clipPath="url(#nb-disc)" />
                <text className="nb-letter" x="133" y="283" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="800" fontFamily="inherit" style={{ animationDelay: '0s' }}>N</text>
                <text className="nb-letter" x="195" y="283" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="800" fontFamily="inherit" style={{ animationDelay: '0.28s' }}>B</text>
                <text className="nb-letter" x="256" y="283" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="800" fontFamily="inherit" style={{ animationDelay: '0.56s' }}>D</text>
                <text className="nb-letter" x="315" y="283" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="800" fontFamily="inherit" style={{ animationDelay: '0.84s' }}>A</text>
                <text className="nb-letter" x="373" y="283" textAnchor="middle" fill="#fff" fontSize="62" fontWeight="800" fontFamily="inherit" style={{ animationDelay: '1.12s' }}>C</text>
              </svg>
            </div>
          </div>

          {/* Right Columns: Modul, Sumber Data & Hubungi */}
          <div className="lg:col-span-8 space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
              {/* MODUL */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-muted mb-4">
                  Modul
                </p>
                <nav aria-label="Modul RentVision" className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                  <Link to="/" className="hover:text-indigo-700 dark:hover:text-indigo-200 font-medium transition-colors">
                    Laman Utama
                  </Link>
                  <Link to="/overview" className="hover:text-indigo-700 dark:hover:text-indigo-200 font-medium transition-colors">
                    Gambaran Kebangsaan
                  </Link>
                  <Link to="/comparison" className="hover:text-indigo-700 dark:hover:text-indigo-200 font-medium transition-colors">
                    Perbandingan Sewa
                  </Link>
                  <Link to="/explorer" className="hover:text-indigo-700 dark:hover:text-indigo-200 font-medium transition-colors">
                    Teroka Pasaran
                  </Link>
                  <Link to="/forecasting" className="hover:text-indigo-700 dark:hover:text-indigo-200 font-medium transition-colors">
                    Peramal AI
                  </Link>
                  <Link to="/dataviewer" className="hover:text-indigo-700 dark:hover:text-indigo-200 font-medium transition-colors">
                    Penjelajah Data
                  </Link>
                  <Link to="/technical-note" className="hover:text-indigo-700 dark:hover:text-indigo-200 font-medium transition-colors">
                    Nota Teknikal
                  </Link>
                </nav>
              </div>

              {/* SUMBER DATA */}
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-muted mb-4">
                  Sumber Data
                </p>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                  {[
                    { label: 'Portal DOSM', href: 'https://www.dosm.gov.my' },
                    { label: 'Portal KE', href: 'https://www.ekonomi.gov.my' },
                    { label: 'OpenDOSM', href: 'https://open.dosm.gov.my' },
                    { label: 'data.gov.my', href: 'https://data.gov.my' },
                    { label: 'NAPIC (JPPH)', href: 'https://napic.jpph.gov.my' },
                    { label: 'MySubNasional', href: 'https://mysubnasional.dosm.gov.my' },
                  ].map((ext) => (
                    <a
                      key={ext.label}
                      href={ext.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-indigo-700 dark:hover:text-indigo-200 font-medium transition-colors"
                    >
                      <span>{ext.label}</span>
                      <ArrowUpRight size={11} className="text-slate-400 dark:text-muted shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* HUBUNGI */}
            <div className="pt-6 border-t border-slate-900/10 dark:border-line">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-muted mb-4">
                Hubungi
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-slate-500 dark:text-muted">
                <div className="space-y-2">
                  <p className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-ink">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                    Kementerian Ekonomi
                  </p>
                  <p className="inline-flex items-start gap-2 leading-relaxed">
                    <MapPin size={13} className="text-slate-400 dark:text-muted shrink-0 mt-0.5" />
                    <span>Menara Prisma, No. 26, Persiaran Perdana, Presint 3, 62675 Putrajaya</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={12} className="text-slate-400 dark:text-muted" /> +603-8090 2094 / 2095
                    </span>
                    <a
                      href="mailto:ukk@ekonomi.gov.my"
                      className="inline-flex items-center gap-1.5 hover:text-indigo-700 dark:hover:text-indigo-200 transition-colors"
                    >
                      <Mail size={12} className="text-slate-400 dark:text-muted" /> ukk@ekonomi.gov.my
                    </a>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-ink">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
                    Jabatan Statistik Malaysia
                  </p>
                  <p className="inline-flex items-start gap-2 leading-relaxed">
                    <MapPin size={13} className="text-slate-400 dark:text-muted shrink-0 mt-0.5" />
                    <span>Blok C6 &amp; C7, Kompleks C, Pusat Pentadbiran Kerajaan Persekutuan, 62514 Presint 1, Putrajaya</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={12} className="text-slate-400 dark:text-muted" /> +603-8885 7000
                    </span>
                    <a
                      href="mailto:info@dosm.gov.my"
                      className="inline-flex items-center gap-1.5 hover:text-indigo-700 dark:hover:text-indigo-200 transition-colors"
                    >
                      <Mail size={12} className="text-slate-400 dark:text-muted" /> info@dosm.gov.my
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Bottom Copyright Bar */}
        <div className="pt-5 border-t border-slate-900/10 dark:border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-slate-700 dark:text-copy">
              © 2026 Jabatan Statistik Malaysia, Kementerian Ekonomi · RentVision
            </span>
            <span className="text-slate-300 dark:text-muted">·</span>
            <span>Powered by NBDAC</span>
          </div>

          <div className="flex items-center gap-4">
            <Link
              to="/technical-note"
              className="font-semibold text-indigo-600 dark:text-brand hover:text-indigo-800 dark:hover:text-indigo-200 transition-colors"
            >
              Nota Teknikal
            </Link>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Kembali ke atas"
              className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-slate-900/10 dark:border-line text-slate-500 dark:text-muted hover:text-indigo-700 dark:hover:text-indigo-200 hover:border-indigo-300 dark:hover:border-indigo-800 transition-colors cursor-pointer"
            >
              <ArrowUp size={13} />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Footer;
