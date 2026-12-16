import React, { useState, useEffect } from 'react';
import config from '../config';
import { apiFetch } from '../utils/api';
import ErrorBanner from '../components/ErrorBanner';
import {
    TrendingUp, Calculator, BrainCircuit, Sparkles,
    Home, Maximize, Bed, Bath, Armchair, Loader2, Plus, X, SearchCheck, Map, MapPin
} from 'lucide-react';

const AMENITY_OPTIONS = [
    { id: 'transport', label: 'Pengangkutan Awam (LRT/MRT)' },
    { id: 'education', label: 'Pendidikan (Sekolah/Universiti)' },
    { id: 'healthcare', label: 'Penjagaan Kesihatan (Hospital)' },
    { id: 'lifestyle', label: 'Gaya Hidup (Pusat Beli-belah/Taman)' },
    { id: 'worship', label: 'Tempat Ibadah' }
];

const ALLOWED_HOUSE_TYPES = [
    { label: "Kondominium", value: "Sewa rumah kondominium" },
    { label: "Pangsapuri Khidmat", value: "Sewa rumah pangsapuri khidmat" },
    { label: "Pangsapuri", value: "Sewa rumah pangsapuri" },
    { label: "Rumah Pangsa (Flat)", value: "Sewa rumah pangsa" },
    { label: "Rumah Bandar", value: "Sewa Rumah Bandar" },
    { label: "Teres 1 Tingkat", value: "Sewa rumah teres satu tingkat" },
    { label: "Teres 1.5 Tingkat", value: "Sewa rumah teres satu setengah tingkat" },
    { label: "Teres 2 Tingkat", value: "Sewa rumah teres dua tingkat" },
    { label: "Teres 2.5 Tingkat", value: "Sewa rumah teres dua setengah tingkat" },
    { label: "Teres 3 Tingkat", value: "Sewa rumah teres tiga tingkat" },
    { label: "Rumah Berkelompok (Cluster)", value: "Sewa rumah berkelompok" },
    { label: "SOHO / SOFO / SOVO", value: "Sewa rumah SOHO/SOFO/SOVO" }
];

const DISTRICT_OPTIONS = [
    'Alor Gajah', 'Ayer Keroh', 'Bandar Baharu', 'Barat Daya', 'Batang Padang',
    'Batu Pahat', 'Bentong', 'Bintulu', 'Cameron Highlands', 'Dungun',
    'Gombak', 'Gua Musang', 'Hilir Perak', 'Jasin', 'Jempol',
    'Jerantut', 'Johor Bahru', 'Kalabakan', 'Kampar', 'Kinta',
    'Klang', 'Kluang', 'Kota Bharu', 'Kota Kinabalu', 'Kota Marudu',
    'Kota Setar', 'Kota Tinggi', 'Kuala Kangsar', 'Kuala Langat', 'Kuala Muda',
    'Kuala Nerus', 'Kuala Pilah', 'Kuala Selangor', 'Kuala Terengganu', 'Kuantan',
    'Kubang Pasu', 'Kuching', 'Kudat', 'Kulai', 'Kulim',
    'Labu', 'Langkawi', 'Larut Dan Matang', 'Malacca', 'Manjung',
    'Matu', 'Melaka', 'Melaka Tengah', 'Miri', 'Muallim',
    'Muar', 'Papar', 'Penampang', 'Perak Tengah', 'Perlis',
    'Petaling', 'Pontian', 'Port Dickson', 'Pusa', 'Putatan',
    'Putrajaya', 'Raub', 'Rembau', 'Sabak Bernam', 'Samarahan',
    'Sandakan', 'Sarikei', 'Seberang Perai Selatan', 'Seberang Perai Tengah', 'Seberang Perai Utara',
    'Segamat', 'Sepang', 'Seremban', 'Serian', 'Sibu',
    'Sik', 'Sri Aman', 'Taman Pulau Melaka', 'Tampin', 'Tangkak',
    'Tawau', 'Temerloh', 'Timur Laut', 'Tuaran', 'Ulu Langat',
    'Ulu Selangor', 'W.P. Kuala Lumpur', 'W.P. Labuan', 'W.P. Putrajaya'
].sort();

// Item 6.1: pengesah medan wajib
const getScenarioIssues = (s) => {
  const d = s.data, issues = [];
  if (!d.houseType) issues.push('jenis hartanah');
  if (!d.district)  issues.push('daerah');
  if (!(Number(d.sqft) > 0)) issues.push('saiz (kaki persegi)');
  return issues;
};

// Item 6.3
const isModelResult = (s) => s.prediction_source === 'RANDOM_FOREST';
const FALLBACK_NOTE = 'Ini adalah anggaran kasar sebagai penanda tempat, bukan hasil Random Forest.';

export function PredictiveAnalytics() {
  const [loading, setLoading] = useState(false);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [, setDataOptions] = useState({ allTypes: [], locationTree: {} });
  const [predictError, setPredictError] = useState(null);
  const [aiError, setAiError] = useState(null);

  const [scenarios, setScenarios] = useState([
    {
        id: 1,
        name: "Senario 1",
        data: {
            strata: 'Bandar',
            houseType: 'Sewa rumah kondominium',
            district: 'Petaling',
            sqft: '1250',
            beds: '3',
            baths: '2',
            furnishing: 'Fully Furnished',
            amenities: ['transport', 'lifestyle']
        },
        prediction: null,
        real_comps: []
    }
]);

  const predictedScenarios = scenarios.filter(s => s.prediction !== null);
  // Item 6.4
  const modelScenarios = predictedScenarios.filter(isModelResult);
  const canCalculate = scenarios.every(s => getScenarioIssues(s).length === 0);

  useEffect(() => {
      fetch(`${config.API_URL}/options`)
          .then(res => res.json())
          .then(data => {
              setDataOptions({ allTypes: data.all_types, locationTree: data.location_tree });
          })
          .catch(err => console.error("Failed to load options", err));
  }, []);

  const handleAddScenario = () => {
    if (scenarios.length >= 4) return;
    const nextId = scenarios.length > 0 ? Math.max(...scenarios.map(s => s.id)) + 1 : 1;
    setScenarios([...scenarios, {
        id: nextId,
        name: `Senario ${nextId}`,
        data: {
            strata: 'Bandar',
            houseType: '',
            district: '',
            sqft: '',
            beds: '',
            baths: '',
            furnishing: '',
            amenities: []
        },
        prediction: null,
        real_comps: []
    }]);
};

  const handleRemoveScenario = (idToRemove) => {
      setScenarios(scenarios.filter(s => s.id !== idToRemove));
  };

  const handleChange = (scenarioId, e) => {
      const { name, value } = e.target;
      setScenarios(scenarios.map(s => {
          if (s.id === scenarioId) {
              // Item 6.5: kosongkan hasil lapuk apabila diubah
              return { ...s, prediction: null, real_comps: [], data: { ...s.data, [name]: value } };
          }
          return s;
      }));
      setAiAnalysis(null);
  };

  const handleAmenityToggle = (scenarioId, amenityId) => {
      setScenarios(scenarios.map(s => {
          if (s.id === scenarioId) {
              const currentAmenities = s.data.amenities || [];
              const newAmenities = currentAmenities.includes(amenityId)
                  ? currentAmenities.filter(id => id !== amenityId)
                  : [...currentAmenities, amenityId];
              // Item 6.5
              return { ...s, prediction: null, real_comps: [], data: { ...s.data, amenities: newAmenities } };
          }
          return s;
      }));
      setAiAnalysis(null);
  };

  const handlePredict = async () => {
      setLoading(true);
      setAiAnalysis(null);
      setPredictError(null);
      setAiError(null);

      try {
          const result = await apiFetch('/predict-scenarios', {
              method: 'POST',
              body: { scenarios: scenarios },
              timeoutMs: 60000,
          });
          if (result.scenarios) {
              setScenarios(result.scenarios);
          }
      } catch (error) {
          console.error("Prediction failed:", error);
          setPredictError(error.message || "Gagal menyambung ke enjin ramalan.");
      } finally {
          setLoading(false);
      }
  };

  const handleGenerateAI = async () => {
      setGeneratingAI(true);
      setAiError(null);
      try {
          const result = await apiFetch('/explain-scenarios', {
              method: 'POST',
              body: { scenarios: modelScenarios },   // Item 6.4
              timeoutMs: 60000,
          });
          const exp = result.ai_explanation;
          if (exp && exp.fallback === true) {       // Item 9-frontend
              setAiError('Penalaran AI tidak tersedia buat sementara waktu. Sila cuba lagi.');
          } else if (exp) {
              setAiAnalysis(exp);
          }
      } catch (error) {
          console.error("AI Generation failed:", error);
          setAiError(error.message || "Gagal menghasilkan pandangan AI.");
      } finally {
          setGeneratingAI(false);
      }
  };

  return (
    <div className="flex-1 w-full flex flex-col gap-6 transition-colors duration-300 pb-12">

      <div className="bg-white dark:bg-panel pt-6 px-6 pb-4 rounded-xl shadow-md border border-gray-200 dark:border-line">
          <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-indigo-100 dark:bg-indigo-950 rounded-lg text-indigo-600 dark:text-brand">
                  <TrendingUp size={20} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-ink">Peramal Harga Sewa</h2>
          </div>
          <p className="text-gray-500 dark:text-muted text-sm leading-relaxed">
              Dikuasakan oleh model pembelajaran mesin Random Forest. Tambah berbilang senario hartanah untuk membandingkan ramalan hasil sewa secara bersebelahan. Enjin AI akan memberikan alasan kontekstual untuk jurang penilaian berdasarkan dinamik pasaran semasa.
          </p>
      </div>

      <div className="flex flex-col xl:flex-row gap-6 items-start h-full">

          <div className="w-full xl:w-[45%] flex flex-col gap-4">
              <div className="flex items-center justify-between px-1">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-ink uppercase tracking-wide flex items-center gap-2">
                      <Calculator size={16} className="text-indigo-500 dark:text-brand"/>
                      Pembina Senario
                  </h3>
              </div>

              {scenarios.map((scenario) => {
                  const issues = getScenarioIssues(scenario);
                  const needsBeds = !scenario.data.beds;
                  const needsBaths = !scenario.data.baths;
                  const needsFurnishing = !scenario.data.furnishing;
                  const showSoftWarn = needsBeds || needsBaths || needsFurnishing;

                  return (
                      <div key={scenario.id} className="bg-white dark:bg-panel rounded-xl shadow-md border border-gray-200 dark:border-line p-5 relative transition-all">

                          <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-line pb-3">
                              <h4 className="font-bold text-indigo-900 dark:text-brand flex items-center gap-2">
                                  <span className="bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-brand w-6 h-6 rounded-full flex items-center justify-center text-xs">
                                      {scenario.id}
                                  </span>
                                  {scenario.name}
                              </h4>
                              {scenarios.length > 1 && (
                                  <button
                                      onClick={() => handleRemoveScenario(scenario.id)}
                                      className="text-gray-400 dark:text-muted hover:text-red-500 dark:hover:text-red-200 bg-gray-50 dark:bg-subtle hover:bg-red-50 dark:hover:bg-red-950 p-1.5 rounded-md transition-colors"
                                      title="Buang Senario"
                                  >
                                      <X size={16} />
                                  </button>
                              )}
                          </div>

                          {/* Item 6.1: nota ambar medan hilang */}
                          {issues.length > 0 && (
                            <div className="mb-3 text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-md px-2.5 py-1.5 font-medium">
                              Diperlukan: {issues.join(', ')}
                            </div>
                          )}

                          <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="block text-xs font-bold text-gray-500 dark:text-muted uppercase mb-1 flex items-center gap-1">
                                        <Map size={12}/> Strata (Jenis Lokasi)
                                    </label>
                                    <select
                                        name="strata"
                                        value={scenario.data.strata}
                                        onChange={(e) => handleChange(scenario.id, e)}
                                        className="w-full text-sm p-2.5 border border-gray-300 dark:border-line rounded-md bg-slate-50 dark:bg-subtle text-gray-900 dark:text-ink focus:ring-2 focus:ring-indigo-500 dark:focus:ring-focus outline-none"
                                    >
                                        <option value="Bandar">Bandar</option>
                                        <option value="Luar Bandar">Luar Bandar</option>
                                    </select>
                                </div>

                                <div className="col-span-2 sm:col-span-1">
                                    <label className="block text-xs font-bold text-gray-500 dark:text-muted uppercase mb-1 flex items-center gap-1">
                                        <Home size={12}/> Jenis Hartanah
                                    </label>
                                    <select
                                        name="houseType"
                                        value={scenario.data.houseType}
                                        onChange={(e) => handleChange(scenario.id, e)}
                                        className="w-full text-sm p-2.5 border border-gray-300 dark:border-line rounded-md bg-slate-50 dark:bg-subtle text-gray-900 dark:text-ink focus:ring-2 focus:ring-indigo-500 dark:focus:ring-focus outline-none"
                                    >
                                        <option value="">Pilih Jenis Rumah</option>
                                        {ALLOWED_HOUSE_TYPES.map(item => (
                                            <option key={item.value} value={item.value}>
                                                {item.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="col-span-2 sm:col-span-1">
                                    <label className="block text-xs font-bold text-gray-500 dark:text-muted uppercase mb-1 flex items-center gap-1">
                                        <MapPin size={12}/> Daerah
                                    </label>
                                    <select
                                        name="district"
                                        value={scenario.data.district || ''}
                                        onChange={(e) => handleChange(scenario.id, e)}
                                        className="w-full text-sm p-2.5 border border-gray-300 dark:border-line rounded-md bg-slate-50 dark:bg-subtle text-gray-900 dark:text-ink focus:ring-2 focus:ring-indigo-500 dark:focus:ring-focus outline-none"
                                    >
                                        <option value="">Pilih Daerah</option>
                                        {DISTRICT_OPTIONS.map(districtName => (
                                            <option key={districtName} value={districtName}>
                                                {districtName}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                              <div className="grid grid-cols-2 gap-4">
                                  <div className="col-span-2 sm:col-span-1">
                                      <label className="block text-xs font-bold text-gray-500 dark:text-muted uppercase mb-1 flex items-center gap-1"><Maximize size={12}/> Saiz (Kaki Persegi)</label>
                                      <input type="number" name="sqft" value={scenario.data.sqft} onChange={(e) => handleChange(scenario.id, e)} placeholder="cth. 1200" className="w-full text-sm p-2.5 border border-gray-300 dark:border-line rounded-md bg-slate-50 dark:bg-subtle text-gray-900 dark:text-ink focus:ring-2 focus:ring-indigo-500 dark:focus:ring-focus outline-none" />
                                  </div>
                                  <div className="col-span-2 sm:col-span-1">
                                      <label className="block text-xs font-bold text-gray-500 dark:text-muted uppercase mb-1 flex items-center gap-1"><Armchair size={12}/> Perabot</label>
                                      <select name="furnishing" value={scenario.data.furnishing} onChange={(e) => handleChange(scenario.id, e)} className="w-full text-sm p-2.5 border border-gray-300 dark:border-line rounded-md bg-slate-50 dark:bg-subtle text-gray-900 dark:text-ink focus:ring-2 focus:ring-indigo-500 dark:focus:ring-focus outline-none">
                                          <option value="">Pilih...</option>
                                          <option value="Fully Furnished">Fully Furnished</option>
                                          <option value="Partially Furnished">Partially Furnished</option>
                                          <option value="Unfurnished">Unfurnished</option>
                                      </select>
                                  </div>
                                  <div className="col-span-1">
                                      <label className="block text-xs font-bold text-gray-500 dark:text-muted uppercase mb-1 flex items-center gap-1"><Bed size={12}/> Bilik Tidur</label>
                                      <input type="number" name="beds" value={scenario.data.beds} onChange={(e) => handleChange(scenario.id, e)} placeholder="cth. 3" className="w-full text-sm p-2.5 border border-gray-300 dark:border-line rounded-md bg-slate-50 dark:bg-subtle text-gray-900 dark:text-ink focus:ring-2 focus:ring-indigo-500 dark:focus:ring-focus outline-none" />
                                  </div>
                                  <div className="col-span-1">
                                      <label className="block text-xs font-bold text-gray-500 dark:text-muted uppercase mb-1 flex items-center gap-1"><Bath size={12}/> Bilik Air</label>
                                      <input type="number" name="baths" value={scenario.data.baths} onChange={(e) => handleChange(scenario.id, e)} placeholder="cth. 2" className="w-full text-sm p-2.5 border border-gray-300 dark:border-line rounded-md bg-slate-50 dark:bg-subtle text-gray-900 dark:text-ink focus:ring-2 focus:ring-indigo-500 dark:focus:ring-focus outline-none" />
                                  </div>
                              </div>

                              {/* Item 6.2: amaran lembut */}
                              {showSoftWarn && (
                                <div className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-md px-2.5 py-1.5">
                                  Nilai kosong dianggap sebagai 0 / lalai oleh model.
                                </div>
                              )}

                              <div className="col-span-2 mt-2 pt-3 border-t border-gray-100 dark:border-line">
                                  <label className="block text-xs font-bold text-gray-500 dark:text-muted uppercase mb-2 flex items-center gap-1">
                                      <MapPin size={12}/> Kemudahan Berdekatan Pilihan
                                  </label>
                                  <div className="flex flex-wrap gap-2">
                                      {AMENITY_OPTIONS.map(amenity => {
                                          const isSelected = scenario.data.amenities?.includes(amenity.id);
                                          return (
                                              <button
                                                  key={amenity.id}
                                                  type="button"
                                                  onClick={() => handleAmenityToggle(scenario.id, amenity.id)}
                                                  className={`px-3 py-1.5 text-xs font-bold rounded-full transition-all border ${
                                                      isSelected
                                                      ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-brand border-indigo-200 dark:border-indigo-800 shadow-sm'
                                                      : 'bg-white dark:bg-panel text-gray-500 dark:text-muted border-gray-200 dark:border-line hover:bg-gray-50 dark:hover:bg-raised hover:border-gray-300 dark:hover:border-line'
                                                  }`}
                                              >
                                                  {isSelected ? `✓ ${amenity.label}` : `+ ${amenity.label}`}
                                              </button>
                                          );
                                      })}
                                  </div>
                              </div>

                          </div>
                      </div>
                  );
              })}

              {scenarios.length < 4 && (
                  <button
                      onClick={handleAddScenario}
                      className="w-full py-3.5 border-2 border-dashed border-gray-300 dark:border-line rounded-xl text-gray-500 dark:text-muted font-bold hover:border-indigo-400 dark:hover:border-indigo-800 hover:text-indigo-600 dark:hover:text-indigo-200 transition-all flex items-center justify-center gap-2 bg-gray-50 dark:bg-subtle hover:bg-indigo-50/50 dark:hover:bg-indigo-950/50"
                  >
                      <Plus size={18}/>
                      Tambah Senario
                  </button>
              )}

              {/* Item 6.1: dilumpuhkan apabila medan hilang */}
              <button
                  onClick={handlePredict}
                  disabled={loading || !canCalculate}
                  title={!canCalculate ? 'Isi medan yang diperlukan untuk setiap senario terlebih dahulu.' : ''}
                  className="w-full mt-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:bg-indigo-300 dark:disabled:bg-indigo-900 disabled:cursor-not-allowed text-lg"
              >
                  {loading ? <Loader2 size={20} className="animate-spin" /> : <Calculator size={20} />}
                  {loading ? `Menjalankan Random Forest...` : `Kira Semua Ramalan`}
              </button>

              {/* Item 6.1: senaraikan medan hilang di bawah butang */}
              {!canCalculate && (
                <ul className="text-xs text-amber-700 dark:text-amber-300 space-y-1">
                  {scenarios.map(s => {
                    const issues = getScenarioIssues(s);
                    if (issues.length === 0) return null;
                    return (
                      <li key={s.id}>
                        <span className="font-bold">{s.name}:</span> {issues.join(', ')}
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Item 10.6: ralat ramalan */}
              {predictError && (
                <ErrorBanner message={predictError} onRetry={handlePredict} />
              )}

          </div>

          <div className="w-full xl:w-[55%] flex flex-col gap-6 sticky top-6">

              <div className="bg-white dark:bg-panel rounded-xl shadow-md border border-gray-200 dark:border-line p-6 flex items-center justify-center min-h-[220px] relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 dark:bg-indigo-950 rounded-full blur-3xl -mr-20 -mt-20 opacity-60 pointer-events-none"></div>

                  {predictedScenarios.length === 0 && !loading ? (
                      <div className="text-center z-10">
                          <p className="text-gray-400 dark:text-muted font-medium">Masukkan ciri hartanah dan kira untuk melihat ramalan pasaran.</p>
                      </div>
                  ) : loading ? (
                      <div className="text-center z-10 flex flex-col items-center gap-3">
                          <div className="h-12 w-12 border-4 border-indigo-100 dark:border-indigo-800 border-t-indigo-600 dark:border-t-indigo-400 rounded-full animate-spin"></div>
                          <p className="text-indigo-600 dark:text-brand font-bold uppercase tracking-wider text-xs">Mengira Nilai...</p>
                      </div>
                  ) : (
                      <div className="z-10 animate-in fade-in zoom-in-95 duration-500 w-full">

                          {/* Item 6.3: paparan senario tunggal */}
                          {predictedScenarios.length === 1 && (() => {
                            const s = predictedScenarios[0];
                            const isModel = isModelResult(s);
                            return (
                              <div className="text-center">
                                  <p className="text-xs font-bold text-indigo-500 dark:text-brand uppercase tracking-wider mb-2">Ramalan {s.name}</p>

                                  {isModel ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800 rounded-full text-[10px] font-bold uppercase tracking-wider mb-3">
                                      ● Random Forest
                                    </span>
                                  ) : (
                                    <div className="text-left bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg p-3 mb-3">
                                      <p className="text-[11px] text-amber-800 dark:text-amber-300 font-semibold">{FALLBACK_NOTE}</p>
                                      <p className="text-[10px] text-amber-700 dark:text-amber-300 mt-1">
                                        Sebab: {s.prediction_source === 'FALLBACK_NO_MODEL'
                                          ? 'model tidak tersedia di pelayan'
                                          : 'model tidak dapat memproses input'}.
                                      </p>
                                    </div>
                                  )}

                                  <div className="flex justify-center items-baseline gap-2 mb-2">
                                      <span className="text-2xl font-bold text-indigo-400 dark:text-brand">RM</span>
                                      <span className="text-6xl font-black text-gray-900 dark:text-ink tracking-tight">{s.prediction.price.toLocaleString()}</span>
                                  </div>
                                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800 rounded-full text-xs font-bold">
                                      <span>{isModel ? 'Julat Model:' : 'Julat indikatif (±15%):'}</span>
                                      <span>RM {s.prediction.rangeLow.toLocaleString()} – RM {s.prediction.rangeHigh.toLocaleString()}</span>
                                  </div>
                              </div>
                            );
                          })()}

                          {/* Item 6.3: matriks perbandingan */}
                          {predictedScenarios.length > 1 && (
                              <div className="w-full">
                                  <div className="flex justify-between items-center mb-4">
                                      <h4 className="text-sm font-bold text-gray-500 dark:text-muted uppercase tracking-wider">Matriks Perbandingan</h4>
                                  </div>
                                  <div className={`grid gap-4 ${predictedScenarios.length === 2 ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-3'}`}>
                                      {predictedScenarios.map(s => {
                                          const isModel = isModelResult(s);
                                          return (
                                            <div key={s.id} className="p-4 rounded-xl border border-indigo-100 dark:border-indigo-800 bg-white dark:bg-panel text-center transition-all shadow-sm">
                                                <p className="text-xs font-bold text-indigo-600 dark:text-brand uppercase mb-1">{s.name}</p>
                                                <p className="text-[10px] text-gray-400 dark:text-muted truncate mb-2" title={`${s.data.houseType} • ${s.data.strata}`}>
                                                    {s.data.houseType || '-'} • {s.data.strata || '-'}
                                                </p>

                                                {!isModel && (
                                                  <span
                                                    title={FALLBACK_NOTE}
                                                    className="inline-block px-2 py-0.5 bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-full text-[9px] font-bold uppercase tracking-wider mb-2"
                                                  >
                                                    Anggaran
                                                  </span>
                                                )}

                                                <div className="flex justify-center items-baseline gap-1 mb-1">
                                                    <span className="text-sm font-bold text-indigo-400 dark:text-brand">RM</span>
                                                    <span className="text-2xl font-black text-gray-900 dark:text-ink">{s.prediction.price.toLocaleString()}</span>
                                                </div>
                                                <p className="text-[9px] text-gray-400 dark:text-muted">
                                                    Julat: RM {s.prediction.rangeLow.toLocaleString()} – RM {s.prediction.rangeHigh.toLocaleString()}
                                                </p>
                                            </div>
                                          );
                                      })}
                                  </div>
                              </div>
                          )}

                      </div>
                  )}
              </div>

              <div className="bg-white dark:bg-panel rounded-xl shadow-md border border-gray-200 dark:border-line p-6 flex-1 flex flex-col min-h-[280px]">
                  <div className="flex items-center justify-between mb-4 border-b border-gray-100 dark:border-line pb-3">
                      <div className="flex items-center gap-2">
                          <BrainCircuit size={20} className="text-purple-500 dark:text-purple-300" />
                          <h4 className="font-bold text-gray-900 dark:text-ink text-lg">
                              {modelScenarios.length > 1 ? "Analisis Perbandingan" : "Penalaran Penilaian"}
                          </h4>
                      </div>
                      <span className="px-2 py-1 bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 text-[10px] font-bold uppercase rounded tracking-wide">
                          AI Generatif
                      </span>
                  </div>

                  <div className="flex-1 flex flex-col justify-center text-center">

                      {/* Item 6.4: hanya ramalan berasaskan model boleh menjana penalaran */}
                      {modelScenarios.length > 0 && !aiAnalysis && !generatingAI && (
                          <div className="flex flex-col items-center justify-center space-y-4 py-6 animate-in fade-in duration-500">
                              <Sparkles size={40} className="text-purple-300" />
                              <p className="text-sm text-gray-500 dark:text-muted max-w-sm">
                                  Ingin tahu mengapa model Random Forest menetapkan harga senario ini sedemikian?
                              </p>
                              <button
                                  onClick={handleGenerateAI}
                                  className="group relative inline-flex items-center justify-center gap-2 px-6 py-2.5 font-bold text-white transition-all duration-200 bg-purple-600 rounded-full hover:bg-purple-700 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-panel focus:ring-purple-600 dark:focus:ring-focus"
                              >
                                  <BrainCircuit size={18} className="transition-transform group-hover:rotate-12" />
                                  Hasilkan Penalaran AI
                              </button>
                          </div>
                      )}

                      {/* Item 6.4: ramalan wujud tetapi tiada yang berasaskan model */}
                      {predictedScenarios.length > 0 && modelScenarios.length === 0 && (
                          <div className="opacity-75 my-10">
                              <Sparkles size={40} className="mx-auto text-amber-300 mb-3" />
                              <p className="text-sm text-amber-700 dark:text-amber-300">
                                  Penalaran AI hanya tersedia untuk ramalan berasaskan model.
                              </p>
                          </div>
                      )}

                      {/* Item 10.6: sepanduk ralat AI */}
                      {aiError && (
                        <div className="my-3">
                          <ErrorBanner
                            message={aiError}
                            onRetry={modelScenarios.length > 0 ? handleGenerateAI : null}
                          />
                        </div>
                      )}

                      {generatingAI ? (
                           <div className="opacity-75 my-10">
                              <Loader2 size={40} className="mx-auto text-purple-500 dark:text-purple-300 mb-3 animate-spin" />
                              <p className="text-sm text-purple-600 dark:text-purple-300 font-medium animate-pulse">
                                  Menganalisis ciri hartanah...
                              </p>
                          </div>
                      ) : null}

                      {predictedScenarios.length === 0 && !loading && (
                          <div className="opacity-50 my-10">
                              <Sparkles size={40} className="mx-auto text-gray-300 dark:text-muted mb-3" />
                              <p className="text-sm text-gray-500 dark:text-muted">
                                  Kira ramalan untuk membuka pandangan AI.
                              </p>
                          </div>
                      )}

                        {aiAnalysis && !generatingAI && (
                            <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-700 text-left">
                                <p className="text-[15px] text-gray-700 dark:text-copy leading-relaxed bg-slate-50 dark:bg-subtle p-5 rounded-xl border border-slate-200 dark:border-line shadow-sm">
                                    {aiAnalysis.text}
                                </p>
                            </div>
                        )}

                      {predictedScenarios.length > 0 && (
                          <div className="pt-2">
                              {predictedScenarios.map(scenario => (
                                  scenario.real_comps && scenario.real_comps.length > 0 && (
                                      <div key={`comps-${scenario.id}`} className="mt-4 border-t border-gray-100 dark:border-line pt-4 text-left">
                                          <h5 className="text-xs font-bold text-gray-500 dark:text-muted uppercase flex items-center gap-1.5 mb-3">
                                              <SearchCheck size={14} className="text-green-500 dark:text-green-300" />
                                              Perbandingan Pasaran: {scenario.name} ({scenario.data.strata})
                                          </h5>
                                          <div className="space-y-2">
                                              {scenario.real_comps.map((comp, idx) => (
                                                  <div key={idx} className="flex items-center justify-between gap-3 p-3 bg-white dark:bg-panel border border-gray-200 dark:border-line shadow-sm rounded-lg hover:border-green-300 dark:hover:border-green-800 transition-colors">
                                                      <div className="min-w-0 flex-1">
                                                          <p className="text-xs font-bold text-gray-800 dark:text-ink truncate">
                                                              {comp.standard_type || scenario.data.houseType || 'Hartanah'}
                                                              {comp.district && comp.district !== 'N/A' && (
                                                                  <span className="font-normal text-gray-400 dark:text-muted ml-1.5">• {comp.district}</span>
                                                              )}
                                                          </p>
                                                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-[11px] text-gray-600 dark:text-copy">
                                                              <span>{comp.bedrooms !== 'N/A' && comp.bedrooms !== undefined ? `${comp.bedrooms} Bilik Tidur` : '- Bilik Tidur'}</span>
                                                              <span className="text-gray-300 dark:text-muted">•</span>
                                                              <span>{comp.bathrooms !== 'N/A' && comp.bathrooms !== undefined ? `${comp.bathrooms} Bilik Air` : '- Bilik Air'}</span>
                                                              <span className="text-gray-300 dark:text-muted">•</span>
                                                              <span>{typeof comp.sqft === 'number' ? `${comp.sqft.toLocaleString()} kp` : 'Saiz T/S'}</span>
                                                              <span className="text-gray-300 dark:text-muted">•</span>
                                                              <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-raised text-slate-700 dark:text-copy rounded text-[10px] font-medium border border-slate-200 dark:border-line">
                                                                  {comp.furnishing && comp.furnishing !== 'N/A' ? comp.furnishing : 'Perabot T/S'}
                                                              </span>
                                                          </div>
                                                      </div>
                                                      <div className="text-right shrink-0">
                                                          <p className="text-sm font-bold text-gray-900 dark:text-ink whitespace-nowrap">RM {comp.price.toLocaleString()}</p>
                                                      </div>
                                                  </div>
                                              ))}
                                          </div>
                                      </div>
                                  )
                              ))}
                          </div>
                      )}

                  </div>
              </div>

          </div>
      </div>
    </div>
  );
}