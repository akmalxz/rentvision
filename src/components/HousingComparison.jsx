import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import './housing-comparison.css';

const money = new Intl.NumberFormat('ms-MY', { maximumFractionDigits: 2 });
const precise = new Intl.NumberFormat('ms-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentages = new Intl.NumberFormat('ms-MY', { maximumFractionDigits: 1 });

function categoryName(type) {
  return type.replace(/^Sewa\s+(?:Rumah\s+)?/i, '').replace(/^Rumah\s+/i, '').trim() || type;
}

function photoFor(type) {
  const name = type.toLowerCase();
  if (/kondominium|condo/.test(name)) return 'condo';
  if (/khidmat|serviced|service/.test(name)) return 'serviced';
  if (/pangsapuri|apartment/.test(name)) return 'apartment';
  if (/teres|terrace/.test(name)) return 'terrace';
  if (/pangsa|flat/.test(name)) return 'flat';
  return 'townhouse';
}

function scaleTicks(maximum) {
  if (maximum <= 3500) return [0, 1000, 2000, 3500];
  const step = Math.ceil(maximum / 1500) * 500;
  return [0, step, step * 2, step * 3];
}

function typicalSpecs(segment) {
  return [
    segment.median_bedrooms != null && `${money.format(segment.median_bedrooms)} bilik`,
    segment.median_bathrooms != null && `${money.format(segment.median_bathrooms)} bilik air`,
    segment.median_size > 0 && `${money.format(segment.median_size)} kp`,
  ].filter(Boolean).join(' · ');
}

function Markers({ national, budget }) {
  return (
    <div className="housing-markers" aria-hidden="true">
      {national > 0 && <span className="housing-benchmark" />}
      {budget > 0 && <span className="housing-budget-line" />}
    </div>
  );
}

function HousingDetail({ segment, national }) {
  const median = Number(segment.median_rent);
  const size = Number(segment.median_size);
  const reportedRate = Number(segment.median_rent_per_sqft);
  const estimatedRate = median > 0 && size > 0 ? median / size : null;
  const rate = reportedRate > 0 ? reportedRate : estimatedRate;
  const comparison = national > 0 && median > 0 ? median - national : null;

  return (
    <>
      <strong>{categoryName(segment.type)}</strong>
      <span>
        {rate ? `RM ${precise.format(rate)} / kp · ${reportedRate > 0 ? 'Median penyenaraian' : 'Anggaran daripada dua median'}` : 'Sewa per kp tiada data'}
      </span>
      <span>
        {comparison == null ? 'Perbandingan median nasional tiada data' : comparison === 0
          ? 'Setara median nasional'
          : `RM ${money.format(Math.abs(comparison))} ${comparison < 0 ? 'di bawah' : 'di atas'} median nasional`}
      </span>
      <span>Bahagian pasaran {percentages.format(segment.share_pct)}% · {money.format(segment.count)} iklan</span>
      <Link to={`/explorer?houseType=${encodeURIComponent(segment.type)}`} className="housing-detail-link">
        Teroka kategori <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </>
  );
}

export default function HousingComparison({ segments, loading, fallback, nationalRent }) {
  const [incomeInput, setIncomeInput] = useState('');
  const [selectedType, setSelectedType] = useState(null);
  const [visible, setVisible] = useState(false);
  const sectionRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.05 });
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  const income = Number(incomeInput);
  const budget = income * 0.3;
  const national = Number(nationalRent) || 0;
  const ticks = scaleTicks(Math.max(national, ...segments.map(segment => Number(segment.median_rent) || 0)));
  const maximum = ticks.at(-1);
  const positionPercent = amount => Math.max(0, Math.min(100, amount / maximum * 100));
  const position = amount => `${positionPercent(amount)}%`;
  const affordableCount = segments.filter(segment => segment.median_rent > 0 && segment.median_rent <= budget).length;
  const selected = segments.find(segment => segment.type === selectedType);
  const markers = { national, budget };

  return (
    <section ref={sectionRef} className="housing-section py-12 lg:py-16" aria-labelledby="section-segments-heading">
      <div className="housing-heading">
        <div>
          <p className="housing-eyebrow"><span aria-hidden="true" />01 · PECAHAN PASARAN</p>
          <h2 id="section-segments-heading" className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">Jenis Kediaman</h2>
          <p className="text-sm text-copy">Bandingkan kadar sewa median dan spesifikasi tipikal kategori hartanah utama.</p>
        </div>
        <div className="housing-income">
          <div className="housing-income-control">
            <label htmlFor="home-income-input">Pendapatan: RM</label>
            <input ref={inputRef} id="home-income-input" type="text" inputMode="numeric"
              value={incomeInput} placeholder="cth. 5000" aria-describedby="housing-income-note"
              onChange={event => setIncomeInput(event.target.value.replace(/[^\d]/g, '').slice(0, 7))} />
            {incomeInput && (
              <button type="button" aria-label="Kosongkan pendapatan" onClick={() => {
                setIncomeInput('');
                inputRef.current.focus();
              }}><X size={16} aria-hidden="true" /></button>
            )}
          </div>
          <p id="housing-income-note" aria-live="polite">
            {budget > 0 ? `Had 30%: RM ${money.format(budget)}/bln${loading ? '' : ` · ${affordableCount}/${segments.length} kategori mampu milik`}` : 'Masukkan pendapatan isi rumah bulanan untuk mengira had sewa 30%.'}
          </p>
        </div>
      </div>
      {loading ? <p className="housing-loading" role="status">Memuatkan pecahan sewa…</p> : (
        <div className={`housing-chart${visible ? ' housing-visible' : ''}`} style={{
          '--housing-national': position(national),
          '--housing-budget': positionPercent(budget),
        }}>
          <div className="housing-grid housing-column-head" aria-hidden="true">
            <span>Kategori kediaman</span><span>Julat sewa median</span>
            <span>Sewa / bln</span><span>Spesifikasi tipikal</span>
          </div>
          <div className="housing-grid housing-badges">
            <div className="housing-badge-plot">
              {national > 0 && <span className="housing-national-badge">Median Nasional · RM {money.format(national)}</span>}
              {budget > 0 && <span className="housing-budget-badge">Had Mampu 30% · RM {money.format(budget)}{budget > maximum ? ' ›' : ''}</span>}
            </div>
          </div>
          <div className="housing-rows">
            <div className="housing-grid housing-continuous-lines">
              <div className="housing-overlay-plot"><Markers {...markers} /></div>
            </div>
            {segments.map((segment, index) => {
              const rent = Number(segment.median_rent);
              const shareOfIncome = income > 0 && rent > 0 ? rent / income * 100 : null;
              const within = shareOfIncome !== null && rent <= budget;
              const over = shareOfIncome !== null && rent > budget;
              const expanded = selectedType === segment.type;

              return (
                <button type="button" key={segment.type}
                  className={`housing-grid housing-row${within ? ' housing-row-affordable' : ''}${over ? ' housing-row-over' : ''}`}
                  style={{ '--housing-width': position(rent || 0), '--housing-order': index }}
                  aria-expanded={expanded} aria-controls="housing-row-detail"
                  onClick={() => setSelectedType(expanded ? null : segment.type)}>
                  <span className="housing-category">
                    <span className="housing-photo"><img src={`/images/houses/${photoFor(segment.type)}.jpg`} alt="" loading="lazy" /></span>
                    <strong>{categoryName(segment.type)}</strong>
                  </span>
                  <span className="housing-plot" aria-hidden="true">
                    <span className="housing-track">
                      {rent > 0 && <span className="housing-fill"><i className="housing-tip" /></span>}
                    </span>
                    <Markers {...markers} />
                  </span>
                  <span className="housing-rent">
                    <strong>{rent > 0 ? `RM ${money.format(rent)}` : '—'}<span className="sr-only"> sebulan</span></strong>
                    {shareOfIncome !== null && (
                      <span className="housing-status">
                        {within ? `Mampu Milik · ${percentages.format(shareOfIncome)}%` : `${percentages.format(shareOfIncome)}% pendapatan`}
                      </span>
                    )}
                  </span>
                  <span className="housing-specs">{typicalSpecs(segment) || '—'}<ArrowRight size={16} aria-hidden="true" /></span>
                </button>
              );
            })}
          </div>
          <div className="housing-grid housing-axis" aria-label="Skala sewa bulanan">
            <div className="housing-axis-plot">
              {ticks.map(tick => <span key={tick} style={{ '--housing-tick': position(tick) }}>RM {money.format(tick)}</span>)}
            </div>
          </div>
          <div id="housing-row-detail" className="housing-detail" aria-live="polite" hidden={!selected}>
            {selected && <HousingDetail segment={selected} national={national} />}
          </div>
          <div className="housing-footnote">
            <ul aria-label="Petunjuk carta">
              <li><i className="housing-legend-tip" />Titik Median</li>
              {national > 0 && <li><i className="housing-legend-national" />Median Nasional</li>}
              {budget > 0 && <li><i className="housing-legend-budget" />Had Mampu 30%</li>}
            </ul>
            <p>{fallback ? 'Ringkasan rujukan dipaparkan kerana data kategori semasa tidak tersedia.' : 'Sumber: data penyenaraian rumah sewa RentVision.'}</p>
          </div>
        </div>
      )}
    </section>
  );
}
