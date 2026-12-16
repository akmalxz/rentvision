import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import html2canvas from 'html2canvas';

import ChatWidget from '../components/ChatWidget';
import { apiFetch } from '../utils/api';
import ErrorBanner from '../components/ErrorBanner';

import {
    Search, DollarSign, Wallet, ArrowUpDown, ArrowRightLeft,
    ChevronRight, ChevronDown, ChevronUp, Loader2, Layers, Check,
    MessageSquareQuote, Sparkles, BrainCircuit, MapPin, ShieldCheck, ShieldAlert,
    Activity, Bed, Bath, Maximize, Armchair, Calculator, Info, Send, User, Download
} from 'lucide-react';
import {
    AreaChart, Area,
    XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
    ResponsiveContainer, BarChart, Bar, Radar, RadarChart, PolarGrid,
    PolarAngleAxis, PolarRadiusAxis, Cell, LineChart, Line, PieChart, Pie
} from 'recharts';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
if (!MAPBOX_TOKEN) console.error("VITE_MAPBOX_TOKEN is not set");
mapboxgl.accessToken = MAPBOX_TOKEN;

const buildChatContext = (r) => ({
  location: r.location,
  medianRent: r.medianRent,
  ai_insights: r.ai_insights || {},
  comparison: r.comparison || [],
  distribution: r.distribution || [],
  trends: r.trends || [],
});

function RentVision() {
  const [searchParams] = useSearchParams();
  const [dataOptions, setDataOptions] = useState({ allTypes: [], locationTree: {} });
  const [selections, setSelections] = useState({ state: '', district: '', houseType: '' });
  const [districtList, setDistrictList] = useState([]);
  const [validTypesForArea, setValidTypesForArea] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSearchOpen, setIsSearchOpen] = useState(true);
  const [searching, setSearching] = useState(false);
  const [optionsError, setOptionsError] = useState(null);
  const [searchError, setSearchError] = useState(null);
  const [vibeError, setVibeError] = useState(null);

  const [analyzingVibe, setAnalyzingVibe] = useState(false);

  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatScrollRef = useRef(null);

  const [affordabilityMultiplier, setAffordabilityMultiplier] = useState(0.30);

  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [layerConfig, setLayerConfig] = useState({
    poi: true,
    places: true,
    roads: true,
    transit: true
  });
  const [missingDistrictNotice, setMissingDistrictNotice] = useState(null);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);

  const isBurdened = affordabilityMultiplier > 0.30;

  useEffect(() => {
      if (chatScrollRef.current) {
          chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
  }, [chatMessages]);

  // 1. INITIALIZE MAP
  useEffect(() => {
    if (mapRef.current) return;
    mapRef.current = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/standard',
      center: [101.6841, 3.1319],
      zoom: 12,
      pitch: 45,
      bearing: -15,
      attributionControl: false
    });
    mapRef.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');
    mapRef.current.on('load', () => {
        try {
            mapRef.current.setConfigProperty('basemap', 'lightPreset', 'day');
        } catch { console.log("Config not ready"); }
    });
    return () => {
        if (mapRef.current) {
            mapRef.current.remove();
            mapRef.current = null;
        }
    };
  }, []);

  // 2. HANDLE LAYER CONFIGURATION
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const apply = () => {
      try {
        map.setConfigProperty('basemap', 'lightPreset', 'day');
        map.setConfigProperty('basemap', 'showPointOfInterestLabels', layerConfig.poi);
        map.setConfigProperty('basemap', 'showPlaceLabels', layerConfig.places);
        map.setConfigProperty('basemap', 'showRoadLabels', layerConfig.roads);
        map.setConfigProperty('basemap', 'showTransitLabels', layerConfig.transit);
      } catch (err) {
        console.warn("Map config update ignored:", err);
      }
    };

    if (map.isStyleLoaded()) apply();
    else map.once('idle', apply);

    return () => map.off('idle', apply);
  }, [layerConfig]);

  // 3. HANDLE SEARCH RESULTS
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!result) {
      map.getSource('listings')?.setData({ type: 'FeatureCollection', features: [] });
      map.getCanvas().style.cursor = '';
      mapContainerRef.current?.querySelectorAll('.mapboxgl-popup').forEach(el => el.remove());
      return;
    }

    const malaysiaPts = (result.points || []).filter(
      (pt) => pt[1] >= 99 && pt[1] <= 120 && pt[0] >= 0.5 && pt[0] <= 7.5
    );

    if (malaysiaPts.length > 1) {
      const bounds = new mapboxgl.LngLatBounds();
      malaysiaPts.forEach((pt) => bounds.extend([pt[1], pt[0]]));
      map.fitBounds(bounds, {
        padding: { top: 80, bottom: 80, left: 60, right: 60 },
        maxZoom: 13.5,
        pitch: 45,
        bearing: -15,
        duration: 1200,
      });
    } else if (malaysiaPts.length === 1) {
      map.flyTo({
        center: [malaysiaPts[0][1], malaysiaPts[0][0]],
        zoom: 13,
        pitch: 45,
        bearing: -15,
        essential: true,
      });
    } else if (result.coordinates) {
      map.flyTo({
        center: [result.coordinates[1], result.coordinates[0]],
        zoom: 12,
        pitch: 45,
        bearing: -15,
        essential: true,
      });
    }

    const geoJsonData = {
        type: 'FeatureCollection',
        features: result.points ? result.points.map(pt => {
            const median = pt[2];
            const total = pt[3];
            const aboveCount = pt[4];
            const aboveAvg = pt[5];
            const belowCount = pt[6];
            const belowAvg = pt[7];

            const nationalMedian = result.medianRent;
            const circleColor = median <= nationalMedian ? '#1d4ed8' : '#ef4444';

            return {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [pt[1], pt[0]] },
                properties: {
                    median: median,
                    total: total,
                    aboveCount: aboveCount,
                    aboveAvg: aboveAvg,
                    belowCount: belowCount,
                    belowAvg: belowAvg,
                    color: circleColor
                }
            };
        }) : []
    };

    const render = () => {
      if (!map.getSource('listings')) {
        map.addSource('listings', {
            type: 'geojson',
            data: geoJsonData
        });

        map.addLayer({
            id: 'points-zones',
            type: 'circle',
            source: 'listings',
            paint: {
                'circle-color': ['get', 'color'],
                'circle-opacity': 0.45,
                'circle-stroke-width': 1,
                'circle-stroke-color': ['get', 'color'],
                'circle-stroke-opacity': 0.3,
                'circle-radius': [
                    'interpolate', ['linear'], ['zoom'],
                    10, 6,
                    13, 15,
                    16, 50
                ]
            }
        });

        const popup = new mapboxgl.Popup({
            closeButton: false,
            closeOnClick: false,
            offset: 10
        });

        map.on('mouseenter', 'points-zones', (e) => {
            map.getCanvas().style.cursor = 'pointer';
            const coordinates = e.features[0].geometry.coordinates.slice();
            const props = e.features[0].properties;

            while (Math.abs(e.lngLat.lng - coordinates[0]) > 180) {
                coordinates[0] += e.lngLat.lng > coordinates[0] ? 360 : -360;
            }

            const popupHTML = `
                <div style="min-width: 200px; font-family: sans-serif;">
                    <div style="border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 8px;">
                        <div style="font-size: 10px; color: #64748b; font-weight: bold; text-transform: uppercase;">Sewa Median Kluster</div>
                        <div style="font-size: 18px; color: #0f172a; font-weight: 900;">RM ${props.median.toLocaleString()}</div>
                        <div style="font-size: 11px; color: #475569; margin-top: 2px;">Berdasarkan <b>${props.total}</b> penyenaraian di kawasan ini</div>
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 6px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; background: #fef2f2; padding: 4px 6px; border-radius: 4px;">
                            <span style="font-size: 10px; color: #b91c1c; font-weight: bold;">Melebihi Median (${props.aboveCount})</span>
                            <span style="font-size: 11px; color: #991b1b; font-weight: 700;">Purata: RM ${Math.round(props.aboveAvg).toLocaleString()}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center; background: #eff6ff; padding: 4px 6px; border-radius: 4px;">
                            <span style="font-size: 10px; color: #1d4ed8; font-weight: bold;">Bawah Median (${props.belowCount})</span>
                            <span style="font-size: 11px; color: #1e3a8a; font-weight: 700;">Purata: RM ${Math.round(props.belowAvg).toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            `;

            popup.setLngLat(coordinates).setHTML(popupHTML).addTo(map);
        });

        map.on('mouseleave', 'points-zones', () => {
            map.getCanvas().style.cursor = '';
            popup.remove();
        });
      } else {
        map.getSource('listings').setData(geoJsonData);
      }
    };

    if (map.isStyleLoaded()) render();
    else map.once('idle', render);

    return () => map.off('idle', render);
  }, [result]);

  // --- DATA FETCHING ---
  const loadOptions = () => {
    setOptionsError(null);
    setLoading(true);
    apiFetch('/options')
      .then(d => {
        const tree = d.location_tree || {};
        setDataOptions({ allTypes: d.all_types || [], locationTree: tree });

        const urlState = searchParams.get('state');
        const urlDistrict = searchParams.get('district');
        const urlHouseType = searchParams.get('houseType') || '';
        if (urlState && tree[urlState]) {
          const districts = Object.keys(tree[urlState]).sort();
          setDistrictList(districts);
          const matchedDistrict = districts.find(
            dist => dist.toLowerCase() === (urlDistrict || '').toLowerCase()
          ) || '';
          const areaTypes = matchedDistrict ? (tree[urlState][matchedDistrict] || []) : [];
          const matchedType = urlHouseType
            ? (areaTypes.find(t => t.toLowerCase() === urlHouseType.toLowerCase()) || '')
            : '';
          const nextSelections = { state: urlState, district: matchedDistrict, houseType: matchedType };
          setSelections(nextSelections);
          if (matchedDistrict) {
            setValidTypesForArea(areaTypes);
            executeSearch(nextSelections);
          } else if (urlDistrict && urlDistrict.trim()) {
            setMissingDistrictNotice('Daerah "' + urlDistrict + '" belum mempunyai rekod penyenaraian dalam pangkalan data. Sila pilih daerah lain di ' + urlState + '.');
            setIsSearchOpen(true);
          }
        } else if (urlHouseType) {
          const matchedGlobalType = (d.all_types || []).find(
            t => t.toLowerCase() === urlHouseType.toLowerCase()
          ) || '';
          if (matchedGlobalType) {
            setSelections(prev => ({ ...prev, houseType: matchedGlobalType }));
            setIsSearchOpen(true);
          }
        }
      })
      .catch(err => setOptionsError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadOptions(); }, []);

  const executeSearch = async (searchParams) => {
    if (!searchParams.state || !searchParams.district) return;
    setSearching(true);
    setResult(null);
    setAnalyzingVibe(false);
    setChatMessages([]);
    setSearchError(null);
    setVibeError(null);

    try {
      const data = await apiFetch('/search', { params: searchParams });
      if (data.found) {
        setResult({ ...data, query: searchParams, ai_insights: null });
        setIsSearchOpen(false);
      } else {
        setSearchError("Tiada penyenaraian ditemui untuk pilihan ini. Cuba daerah atau jenis hartanah lain.");
      }
    } catch (err) {
      setSearchError(err.message);
    } finally {
      setSearching(false);
    }
  };

  const handleAnalyzeVibe = async () => {
    if (!result) return;
    setAnalyzingVibe(true);
    setVibeError(null);

    try {
        const insights = await apiFetch('/analyze-vibe', {
            method: 'POST',
            body: {
                state: result.query.state,
                district: result.query.district,
                houseType: result.query.houseType
            },
            timeoutMs: 60000,
        });

        if (insights.fallback === true) {
            setVibeError("Analisis AI tidak tersedia buat sementara waktu. Sila cuba lagi sebentar.");
        } else {
            setResult(prev => ({ ...prev, ai_insights: insights }));
        }
    } catch (err) {
        setVibeError(err.message);
    } finally {
        setAnalyzingVibe(false);
    }
  };

  const handleSendMessage = async (e) => {
      e?.preventDefault();
      if (!chatInput.trim() || isChatLoading) return;

      const userMsg = chatInput.trim();
      setChatInput('');
      setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
      setIsChatLoading(true);

      try {
          const data = await apiFetch('/chat', {
              method: 'POST',
              body: {
                  message: userMsg,
                  context: buildChatContext(result),
              },
              timeoutMs: 60000,
          });
          setChatMessages(prev => [...prev, {
              role: 'ai',
              text: data.reply || 'Maaf, saya tidak dapat menjana balasan.',
              chart: data.chart,
          }]);
      } catch (err) {
          setChatMessages(prev => [...prev, {
              role: 'ai',
              text: err.message,
          }]);
      } finally {
          setIsChatLoading(false);
      }
  };

  const getRadarData = (vibes) => {
    if (!vibes) return [];
    return Object.keys(vibes).map(key => ({
        subject: key.split(" ")[0],
        A: vibes[key],
        fullMark: 100
    }));
  };

  const handleStateChange = (e) => {
    const s = e.target.value;
    setSelections(prev => ({ ...prev, state: s, district: '', houseType: prev.houseType }));
    setValidTypesForArea(null);
    setResult(null);
    setMissingDistrictNotice(null);
    if (s && dataOptions.locationTree[s]) setDistrictList(Object.keys(dataOptions.locationTree[s]).sort());
    else setDistrictList([]);
  };

  const handleDistrictChange = (e) => {
    const d = e.target.value;
    const areaTypes = selections.state && d ? (dataOptions.locationTree[selections.state]?.[d] || null) : null;
    setSelections(prev => ({
      ...prev,
      district: d,
      houseType: areaTypes && areaTypes.includes(prev.houseType) ? prev.houseType : '',
    }));
    setResult(null);
    setMissingDistrictNotice(null);
    setValidTypesForArea(areaTypes);
  };

  const handleSearchSubmit = (e) => { e.preventDefault(); executeSearch(selections); };
  const handleCompareClick = (newType) => {
    const newSelections = { ...selections, houseType: newType };
    setSelections(newSelections);
    executeSearch(newSelections);
  };

  const toggleLayer = (key) => {
    setLayerConfig(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDownloadChart = async (chartId) => {
      const chartElement = document.getElementById(chartId);
      if (!chartElement) return;

      try {
          const canvas = await html2canvas(chartElement, {
              backgroundColor: "#ffffff",
              scale: 2
          });

          const link = document.createElement('a');
          link.download = `RentVision_Pandangan_Pasaran.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
      } catch (err) {
          console.error("Failed to download chart:", err);
      }
  };

  return (
    <div className="flex-1 w-full flex flex-col gap-6 transition-colors duration-300">

      <div className="flex flex-col xl:flex-row gap-6 items-stretch xl:h-[780px]">

        {/* --- KOLUM KIRI: PETA --- */}
        <div className="w-full xl:w-[50%] flex flex-col gap-3 h-[500px] xl:h-full">
            <div className="bg-white rounded-xl shadow-md border border-gray-200 relative overflow-hidden group flex-1">

                <div ref={mapContainerRef} className="h-full w-full" />

                <div className="absolute bottom-32 right-3 z-[20] flex flex-col items-end gap-2">
                    {showLayerMenu && (
                        <div className="bg-white p-3 rounded-lg shadow-xl border border-gray-200 w-48 mb-2 animate-in fade-in slide-in-from-right-4 duration-200">
                            <h4 className="text-xs font-bold text-gray-500 uppercase mb-2">Lapisan Peta</h4>
                            <div className="space-y-1">
                                {[{ key: 'poi', label: 'Titik Menarik' }, { key: 'places', label: 'Nama Tempat' }, { key: 'roads', label: 'Label Jalan' }, { key: 'transit', label: 'Laluan Transit' }].map((item) => (
                                    <button key={item.key} onClick={() => toggleLayer(item.key)} className="w-full flex items-center justify-between p-2 rounded hover:bg-gray-100 text-sm text-left">
                                        <span className="text-gray-700">{item.label}</span>
                                        {layerConfig[item.key] && <Check size={16} className="text-blue-600" />}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    <button onClick={() => setShowLayerMenu(!showLayerMenu)} className={`p-2 rounded-md shadow-md border transition-colors ${showLayerMenu ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-white border-gray-200 text-gray-500'}`} title="Lapisan Peta">
                        <Layers size={20} />
                    </button>
                </div>

                {result && (
                  <div className="absolute bottom-6 left-4 z-[20] bg-white/95 backdrop-blur-md px-4 py-3 rounded-xl shadow-xl border border-gray-200 text-xs animate-in fade-in slide-in-from-bottom-4 duration-500">
                     <div className="font-bold mb-2 text-gray-800 border-b border-gray-200 pb-1">
                        Harga Sewa Median: RM{result.medianRent}
                     </div>
                     <div className="flex flex-col gap-3 mt-1">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-3.5 rounded-full bg-gradient-to-r from-blue-200 to-blue-800 shadow-sm shrink-0"></div>
                            <div className="flex flex-col">
                                <span className="text-gray-600 font-medium text-xs leading-tight">Median atau Bawah</span>
                                <span className="text-[9px] text-gray-400">Kepadatan lebih tinggi = warna lebih gelap</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-3.5 rounded-full bg-gradient-to-r from-red-200 to-red-800 shadow-sm shrink-0"></div>
                            <div className="flex flex-col">
                                <span className="text-gray-600 font-medium text-xs leading-tight">Melebihi Median</span>
                                <span className="text-[9px] text-gray-400">Kepadatan lebih tinggi = warna lebih gelap</span>
                            </div>
                        </div>
                     </div>
                  </div>
                )}

                <div className={`absolute top-4 left-3 z-[20] bg-white/95 backdrop-blur-sm rounded-lg shadow-xl border border-gray-200 transition-all duration-300 ease-in-out ${isSearchOpen ? 'w-80 p-5' : 'w-auto px-3.5 py-2.5'}`}>
                    <div className="flex items-center justify-between gap-3 cursor-pointer" onClick={() => setIsSearchOpen(!isSearchOpen)}>
                      <div className="flex items-center gap-2 text-blue-700 min-w-0">
                          <Search size={16} className="shrink-0" />
                          <h2 className="font-semibold text-xs sm:text-sm whitespace-nowrap truncate max-w-[230px]">
                            {isSearchOpen
                              ? "Cari Data Sewa"
                              : result
                              ? `${result.query.district}, ${result.query.state} • Tukar Carian`
                              : "Penapis Carian"}
                          </h2>
                      </div>
                      <button type="button" className="text-gray-400 hover:text-blue-600 transition-colors shrink-0">
                          {isSearchOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                    </div>
                    <div className={`overflow-hidden transition-all duration-300 ${isSearchOpen ? 'max-h-[600px] opacity-100 mt-4' : 'max-h-0 opacity-0 mt-0'}`}>
                      {optionsError && (
                        <ErrorBanner
                          message={`Tidak dapat memuatkan pilihan: ${optionsError}`}
                          onRetry={loadOptions}
                          className="mb-3"
                        />
                      )}
                      {loading ? (
                          <div className="text-xs text-center text-gray-400 py-4">Memuatkan pangkalan data...</div>
                      ) : (
                          <form onSubmit={handleSearchSubmit} className="space-y-4">

                              <div>
                                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Negeri</label>
                                  <select
                                      className="w-full text-sm p-2.5 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 outline-none"
                                      value={selections.state}
                                      onChange={handleStateChange}
                                  >
                                      <option value="">Pilih Negeri</option>
                                      {Object.keys(dataOptions.locationTree).sort().map(s => (
                                          <option key={s} value={s}>{s}</option>
                                      ))}
                                  </select>
            {missingDistrictNotice && (<p className="mt-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">{missingDistrictNotice}</p>)}
                              </div>

                              <div>
                                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Daerah</label>
                                  <select
                                      className="w-full text-sm p-2.5 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-gray-100 disabled:text-gray-400"
                                      value={selections.district}
                                      onChange={handleDistrictChange}
                                      disabled={!selections.state}
                                  >
                                      <option value="">{selections.state ? "Pilih Daerah" : "--"}</option>
                                      {districtList.map(d => (
                                          <option key={d} value={d}>{d}</option>
                                      ))}
                                  </select>
                              </div>

                              <div>
                                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Jenis Hartanah</label>
                                  <select
                                      className="w-full text-sm p-2.5 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-gray-100 disabled:text-gray-400"
                                      value={selections.houseType}
                                      onChange={e => setSelections(p => ({...p, houseType: e.target.value}))}
                                      disabled={dataOptions.allTypes.length === 0}
                                  >
                                      <option value="">Semua Jenis Hartanah</option>
                                      {dataOptions.allTypes.map(type => {
                                          const isAvailable = validTypesForArea ? validTypesForArea.includes(type) : true;
                                          return (
                                              <option
                                                  key={type}
                                                  value={type}
                                                  disabled={!isAvailable}
                                                  className={!isAvailable ? "text-gray-400 bg-gray-50" : ""}
                                              >
                                                  {type}
                                              </option>
                                          );
                                      })}
                                  </select>

                              </div>

                              <button
                                  type="submit"
                                  disabled={searching || !selections.state || !selections.district}
                                  className={`w-full text-white font-medium py-2.5 rounded-md shadow-sm transition duration-200 flex items-center justify-center gap-2 ${(searching || !selections.state || !selections.district) ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
                              >
                                  {searching && <Loader2 size={16} className="animate-spin" />}
                                  {searching ? "Menganalisis..." : "Analisis Pasaran"}
                              </button>

                              {searchError && (
                                <ErrorBanner message={searchError} />
                              )}

                          </form>
                      )}
                    </div>
                </div>
            </div>
            <div className="bg-white border border-gray-300 rounded-lg p-3 text-center shadow-sm shrink-0">
                <p className="text-sm font-medium italic text-gray-700">Nota: Taburan dalam peta hanya menunjukkan penyenaraian sewa yang mempunyai maklumat spatial.</p>
            </div>
        </div>

        {/* --- KOLUM KANAN --- */}
        <div className="w-full xl:flex-1 flex flex-col gap-3 h-auto xl:h-full min-w-0">

            <div className="bg-white pt-6 px-6 pb-6 rounded-xl shadow-md border border-gray-200 shrink-0">
                <div className="mb-0">
                    <h3 className="text-xl font-bold text-gray-900 leading-snug mb-1">
                        {result ? `Hasil Analisis ${result.query.houseType ? `bagi ${result.query.houseType} ` : ''}di ${result.query.district}, ${result.query.state}` : "Hasil Analisis"}
                    </h3>
                    {result && (
                        <p className="text-sm text-gray-500 flex flex-wrap items-center gap-1.5 pt-1">
                            Menemui <span className="font-bold text-gray-800">{result.total_listings?.toLocaleString() || 0}</span> jumlah penyenaraian
                            <span className="text-gray-300 mx-1">|</span>
                            <span className="font-bold text-indigo-600">{result.points ? result.points.length.toLocaleString() : 0}</span> kluster lokasi
                            {result.points && result.points.length > 0 && (
                              <span className="text-xs text-gray-400">
                                ({result.points.reduce((sum, pt) => sum + (pt[3] || 0), 0).toLocaleString()} penyenaraian dipetakan)
                              </span>
                            )}
                        </p>
                    )}
                </div>
            </div>

            {searching ? (
                <div className="text-center space-y-1 bg-white rounded-xl shadow-md border border-gray-200 flex-1 flex flex-col items-center justify-center">
                      <p className="text-lg font-bold text-gray-800">Menganalisis Data Pasaran...</p>
                      <p className="text-sm text-gray-500">Mengira sewa median untuk {selections.district}...</p>
                </div>
            ) : result ? (

                <div className="flex flex-col lg:flex-row gap-3 items-stretch flex-1 min-h-0">

                    <div className="w-full lg:w-1/2 flex flex-col flex-1 min-h-0">

                        <div className="bg-white p-5 rounded-xl shadow-md border border-gray-200 flex-1 flex flex-col justify-between min-h-0 overflow-y-auto custom-scrollbar">

                            {/* 1. Julat Harga & Sewa Median */}
                            <div className="space-y-3 pb-3 border-b border-gray-100 shrink-0">
                              <div className="flex justify-between items-center">
                                  <div className="flex items-center gap-2">
                                      <ArrowUpDown size={18} className="text-orange-500" />
                                      <span className="text-[12px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">Julat Harga</span>
                                  </div>
                                  <span className="font-bold text-[16px] text-gray-900">RM {result.minRent?.toLocaleString()} - RM {result.maxRent?.toLocaleString()}</span>
                              </div>

                              <div className="flex justify-between items-center">
                                  <div className="flex items-center gap-2">
                                      <DollarSign size={18} className="text-blue-500" />
                                      <span className="text-[12px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">Sewa Median</span>
                                  </div>
                                  <span className="font-bold text-[16px] text-gray-900">RM {result.medianRent?.toLocaleString()}</span>
                              </div>
                            </div>

                            {/* 2. Nisbah Sewa-ke-Pendapatan Tempatan (Diperluas Mengisi Ruang Kad) */}
                            <div className="flex-1 flex flex-col justify-between py-3 border-b border-gray-100 min-h-0">
                                <div className="flex justify-between items-center mb-1">
                                    <div className="flex items-center gap-1.5 group relative cursor-help">
                                        <Activity size={18} className="text-purple-500 shrink-0" />
                                        <span className="inline-flex items-center gap-1 text-[12px] font-bold text-gray-400 uppercase tracking-wider">
                                            Nisbah Sewa-ke-Pendapatan di Kawasan Ini
                                            <Info size={14} className="text-gray-400 group-hover:text-purple-500 transition-colors cursor-pointer"/>
                                        </span>

                                        <div className="absolute bottom-full left-0 mb-2 w-64 p-3 bg-slate-800 text-white text-[11px] leading-relaxed rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-all z-50 normal-case tracking-normal font-normal">
                                            Ini mengira peratusan pendapatan isi rumah median setempat yang diperlukan untuk mampu menyewa pada kadar sewa median di daerah ini. Paras melebihi 30% menunjukkan beban perumahan.
                                            <div className="absolute top-full left-8 -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
                                        </div>
                                    </div>

                                    <span className={`px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full border whitespace-nowrap shrink-0 ${
                                        !result.rentToIncomeRatio || result.rentToIncomeRatio === 0 ? "bg-slate-100 text-slate-500 border-slate-200" :
                                        result.rentToIncomeRatio < 25 ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                        result.rentToIncomeRatio <= 30 ? "bg-sky-50 text-sky-700 border-sky-200" :
                                        "bg-rose-50 text-rose-700 border-rose-200"
                                    }`}>
                                        {!result.rentToIncomeRatio || result.rentToIncomeRatio === 0 ? "Data Tidak Tersedia" :
                                         result.rentToIncomeRatio < 25 ? "Mampu Milik" :
                                         result.rentToIncomeRatio <= 30 ? "Sederhana" :
                                         "Membebankan"}
                                    </span>
                                </div>

                                <div className="bg-slate-50/90 p-3 rounded-xl border border-slate-900/10 my-auto space-y-2.5">
                                    <div className="flex justify-between items-center">
                                        <div className="flex flex-col">
                                            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Sewa Median</span>
                                            <span className="text-xs font-semibold text-slate-700 tabular-nums">RM {result.medianRent?.toLocaleString()}</span>
                                        </div>
                                        <div className="text-center flex flex-col items-center">
                                            <span className="text-[11px] font-bold text-slate-400">NISBAH</span>
                                            <span className="text-[15px] ps-1 font-bold text-indigo-700 tabular-nums">{result.rentToIncomeRatio > 0 ? `${result.rentToIncomeRatio}%` : "N/A"}</span>
                                        </div>
                                        <div className="flex flex-col text-right">
                                            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Pendapatan Median</span>
                                            <span className="text-xs font-semibold text-slate-700 tabular-nums">RM {result.localIncome > 0 ? result.localIncome.toLocaleString() : "N/A"}</span>
                                        </div>
                                    </div>
                                    {result.rentToIncomeRatio > 0 && (
                                        <div className="relative h-2 w-full rounded-full bg-slate-200/80 overflow-hidden" title={`Nisbah ${result.rentToIncomeRatio}% berbanding paras 30%`}>
                                            <div
                                                className={`h-full rounded-full transition-all duration-500 ${
                                                    result.rentToIncomeRatio < 25 ? "bg-emerald-400" :
                                                    result.rentToIncomeRatio <= 30 ? "bg-[#818cf8]" :
                                                    "bg-rose-400"
                                                }`}
                                                style={{ width: `${Math.min(100, result.rentToIncomeRatio)}%` }}
                                            />
                                            <span className="absolute inset-y-0 left-[30%] w-0.5 bg-slate-700/60" title="Paras 30%" />
                                        </div>
                                    )}
                                </div>

                                {result.rentToIncomeRatio > 0 && (
                                    <p className="text-[13px] text-gray-500 mt-1 leading-relaxed italic px-1">
                                        {
                                            result.rentToIncomeRatio < 25
                                            ? "Kawasan ini dianggap mampu milik. Sewa median menggunakan peratusan pendapatan setempat yang sihat, jauh di bawah paras 30%."
                                            : result.rentToIncomeRatio <= 30
                                            ? "Sewa di sini masih dalam paras kemampuan, menghampiri paras maksimum 30% yang disyorkan."
                                            : "Kawasan ini membebankan. Sewa median melebihi paras 30% daripada pendapatan median setempat."
                                        }
                                    </p>
                                )}
                            </div>

                            {/* 3. Sasaran Sewa-ke-Pendapatan (Diperluas Mengisi Ruang Kad) */}
                            <div className="flex-1 flex flex-col justify-between pt-3 min-h-0">
                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <div className="group relative cursor-help flex items-center gap-1.5">
                                            <span className="text-[12px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                                                <Calculator size={18} className={isBurdened ? "text-red-500" : "text-green-500"} />
                                                Sasaran Sewa-ke-Pendapatan:
                                                <Info size={14} className="text-gray-400 group-hover:text-purple-500 transition-colors cursor-pointer"/>
                                            </span>

                                            <div className="absolute bottom-full left-0 mb-2 w-64 p-3 bg-slate-800 text-white text-[11px] leading-relaxed rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-all z-50 normal-case tracking-normal font-normal">
                                                Guna gelangsar ini untuk menetapkan had kemampuan peribadi anda. Pakar kewangan biasanya mengesyorkan agar bayaran sewa kekal di bawah 30% daripada pendapatan bulanan anda.
                                                <div className="absolute top-full left-8 -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
                                            </div>
                                        </div>
                                        <span className={`font-black text-sm px-2 py-0.5 rounded border shadow-sm transition-colors whitespace-nowrap shrink-0 ${
                                            isBurdened ? "text-red-600 bg-red-50 border-red-100" : "text-green-600 bg-green-50 border-green-100"
                                        }`}>
                                            {Math.round(affordabilityMultiplier * 100)}%
                                        </span>
                                    </div>

                                    <input
                                        type="range"
                                        min="20"
                                        max="50"
                                        step="1"
                                        value={Math.round(affordabilityMultiplier * 100)}
                                        onChange={(e) => setAffordabilityMultiplier(parseFloat(e.target.value) / 100)}
                                        className={`w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer transition-all ${
                                            isBurdened ? "accent-red-600 hover:accent-red-700" : "accent-green-600 hover:accent-green-700"
                                        }`}
                                    />

                                    <div className="flex justify-between text-[9px] text-gray-400 font-bold uppercase mt-1">
                                        <span>Ketat (20%)</span>
                                        <span>Maks (50%)</span>
                                    </div>
                                </div>

                                <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-100 my-auto">
                                    <div className="flex flex-col">
                                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Sewa Median</span>
                                        <span className="text-xs font-semibold text-slate-700">RM {result.medianRent?.toLocaleString()}</span>
                                    </div>
                                    <div className="text-center flex items-center justify-center gap-1.5 px-1">
                                        <span className="text-[12px] font-bold text-slate-300 px-3">÷</span>
                                        <span className="text-[12px] font-bold text-slate-600">{Math.round(affordabilityMultiplier * 100)}%</span>
                                        <span className="text-[12px] font-bold text-slate-300 px-3">=</span>
                                    </div>
                                    <div className="flex flex-col text-right">
                                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Pendapatan Minimum</span>
                                        <span className="text-xs font-semibold text-slate-700">RM {Math.round(result.medianRent / affordabilityMultiplier).toLocaleString()}</span>
                                    </div>
                                </div>

                                <p className="text-[12px] text-gray-500 mt-1 leading-relaxed italic px-1 transition-all duration-300">
                                    {
                                        affordabilityMultiplier < 0.25
                                        ? "Sasaran bajet yang ketat. Mengekalkan sewa pada tahap rendah ini memberi ruang yang luas untuk simpanan, pelaburan, dan perbelanjaan hidup yang lain."
                                        : affordabilityMultiplier <= 0.30
                                        ? "Saranan piawai pakar. Ini mencapai keseimbangan yang sihat antara kualiti perumahan dan kestabilan kewangan keseluruhan."
                                        : "Sasaran peruntukan yang tinggi. Memperuntukkan lebih 30% pendapatan untuk sewa secara meluas dianggap sebagai beban kewangan dan mengehadkan fleksibiliti bajet."
                                    }
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="w-full lg:w-1/2 flex flex-col gap-3 flex-1 min-h-0">

                        <div className="bg-white/85 backdrop-blur-md p-4 rounded-2xl shadow-sm border border-slate-900/10 shrink-0">
                            <h4 className="font-bold text-gray-900 mb-4 text-sm uppercase tracking-wide">Ciri-ciri Utama Hartanah</h4>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <div className="p-2 bg-blue-100 rounded-md text-blue-600">
                                        <Maximize size={16} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Saiz</p>
                                        <p className="text-xs font-bold text-slate-800">
                                            {result.commonFeatures.sqft ? `${result.commonFeatures.sqft.toLocaleString()} kp` : 'N/A'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <div className="p-2 bg-indigo-100 rounded-md text-indigo-600">
                                        <Bed size={16} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Bilik Tidur</p>
                                        <p className="text-xs font-bold text-slate-800">
                                            {result.commonFeatures.beds || 'N/A'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <div className="p-2 bg-teal-100 rounded-md text-teal-600">
                                        <Bath size={16} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Bilik Air</p>
                                        <p className="text-xs font-bold text-slate-800">
                                            {result.commonFeatures.baths || 'N/A'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100 overflow-hidden">
                                    <div className="p-2 bg-orange-100 rounded-md text-orange-600 shrink-0">
                                        <Armchair size={16} />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Perabot</p>
                                        <p className="text-xs font-bold text-slate-800 leading-snug break-words" title={result.commonFeatures.furnishing}>
                                            {result.commonFeatures.furnishing || 'N/A'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white/85 backdrop-blur-md p-4 rounded-2xl shadow-sm border border-slate-900/10 flex-1 flex flex-col min-h-0">
                            <h2 className="font-bold text-gray-900 mb-4 flex items-center gap-2 text-xs uppercase tracking-wide shrink-0">
                                <ArrowRightLeft size={16} className="text-gray-400"/>
                                {result.query.houseType ? "Perbandingan Jenis Hartanah Lain" : "Pecahan Jenis Hartanah"}
                            </h2>
                            <div className="space-y-2.5 overflow-y-auto custom-scrollbar pr-1 flex-1 min-h-0 pb-1">
                                {result.comparison && result.comparison.length > 0 ? (() => {
                                    const maxCompRent = Math.max(...result.comparison.map(c => Number(c.medianRent) || 0), 1);
                                    return result.comparison.map((item, idx) => {
                                        const barPct = Math.max(8, Math.round(((Number(item.medianRent) || 0) / maxCompRent) * 100));
                                        return (
                                            <div
                                                key={idx}
                                                onClick={() => handleCompareClick(item.type)}
                                                className="group p-3 rounded-xl border border-slate-900/10 bg-white/75 hover:border-indigo-300 hover:bg-indigo-50/50 cursor-pointer transition-all duration-200 space-y-2"
                                            >
                                                <div className="flex justify-between items-center gap-2">
                                                    <p className="font-semibold text-sm text-slate-700 group-hover:text-indigo-700 transition-colors">
                                                        {item.type}
                                                    </p>
                                                    <div className="flex items-center gap-1.5 text-right shrink-0">
                                                        <p className="font-bold text-slate-900 whitespace-nowrap tabular-nums">
                                                            RM {item.medianRent?.toLocaleString()}
                                                        </p>
                                                        <ChevronRight size={15} className="text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
                                                    </div>
                                                </div>
                                                <div className="h-1.5 w-full rounded-full bg-slate-900/[0.06] overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full bg-gradient-to-r from-[#818cf8] to-[#60a5fa] transition-all duration-500"
                                                        style={{ width: `${barPct}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    });
                                })() : <div className="text-sm text-gray-400 italic">Tiada data perbandingan.</div>}
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-gray-400 bg-white rounded-xl shadow-md border border-gray-200 h-full">
                    <Search size={48} className="text-gray-200 mb-4" />
                    <p className="text-lg font-medium">Guna borang carian pada peta untuk mencari data rumah sewa.</p>
                </div>
            )}
        </div>
      </div>

      {/* BAHAGIAN KECERDASAN PASARAN & ANALIS AI (LEBAR PENUH) */}
      {result && (
        <div className="bg-white/85 backdrop-blur-md rounded-2xl shadow-sm border border-slate-900/10 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-white/60 border-b border-slate-900/10 px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <MessageSquareQuote size={20} className="text-indigo-600" />
              <div>
                <h4 className="font-bold text-slate-900 text-base">Kecerdasan Pasaran &amp; Analis AI</h4>
                <p className="text-xs text-slate-500">
                  Analisis suasana kawasan, kekangan penyenaraian, dan soal jawab interaktif bersama Gemini
                </p>
              </div>
            </div>
            <span className="px-3 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-[10px] font-bold uppercase rounded-full tracking-wide">
              Gemini 2.5
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-900/10">
            {/* Panel Kiri: Profil Suasana & Penambat Pasaran */}
            <div className="lg:col-span-5 p-6 bg-white/50 flex flex-col justify-between">
              {vibeError && (
                <ErrorBanner
                  message={vibeError}
                  onRetry={!result.ai_insights ? handleAnalyzeVibe : null}
                  className="mb-4"
                />
              )}

              {!analyzingVibe && !result.ai_insights && (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4">
                  <Sparkles size={40} className="text-purple-300 mb-3" />
                  <h5 className="font-bold text-gray-800 text-sm mb-1">Profil Suasana & Pemacu Pasaran</h5>
                  <p className="text-xs text-gray-500 max-w-sm mb-5">
                    Kenal pasti penambat lokasi, skor suasana 5-dimensi, dan ringkasan sentimen daripada penerangan penyenaraian di {result.query.district}.
                  </p>
                  <button
                    onClick={handleAnalyzeVibe}
                    className="group inline-flex items-center justify-center gap-2 px-6 py-2.5 font-semibold text-sm text-white transition-all duration-200 bg-purple-600 rounded-full hover:bg-purple-700 hover:shadow-lg hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-600"
                  >
                    <BrainCircuit size={17} className="transition-transform group-hover:rotate-12" />
                    Hasilkan Kecerdasan Awal
                  </button>
                </div>
              )}

              {analyzingVibe && (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-3 animate-in fade-in duration-300">
                  <BrainCircuit size={44} className="text-purple-500 animate-pulse" />
                  <div>
                    <p className="font-bold text-gray-800 text-sm">Menganalisis Psikologi Pasaran...</p>
                    <p className="text-xs text-gray-500">Membaca penerangan & kekangan penyenaraian.</p>
                  </div>
                </div>
              )}

              {!analyzingVibe && result.ai_insights && (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <div className="flex items-start gap-3 bg-indigo-50 p-3.5 rounded-xl border border-indigo-100 shadow-xs">
                    <MapPin className="text-indigo-600 shrink-0 mt-0.5" size={18} />
                    <div>
                      <p className="text-[11px] font-bold text-indigo-500 uppercase tracking-wide">Penambat Pasaran</p>
                      <p className="text-sm font-semibold text-indigo-900 leading-snug">
                        {result.ai_insights.anchor_identity || "Tiada penambat khusus dikesan."}
                      </p>
                    </div>
                  </div>

                  <div className="h-56 w-full relative bg-white border border-gray-100 rounded-xl shadow-xs p-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="72%" data={getRadarData(result.ai_insights.vibes)}>
                        <PolarGrid stroke="#e5e7eb" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                        <Radar name="Suasana Pasaran" dataKey="A" stroke="#8b5cf6" fill="#a78bfa" fillOpacity={0.4} />
                      </RadarChart>
                    </ResponsiveContainer>
                    <div className="absolute top-2.5 right-2.5 text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-500 border border-slate-200 uppercase font-bold tracking-wider">
                      Skor Suasana
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed font-medium">
                      {result.ai_insights.summary}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Panel Kanan: Analis AI Chat (Sentiasa Aktif Selepas Carian) */}
            <div className="lg:col-span-7 flex flex-col h-[460px] bg-white">
              <div ref={chatScrollRef} className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
                {chatMessages.length === 0 && !isChatLoading && (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4">
                    <div className="w-11 h-11 rounded-full bg-purple-50 border border-purple-100 flex items-center justify-center mb-3">
                      <BrainCircuit size={22} className="text-purple-600" />
                    </div>
                    <p className="text-sm font-semibold text-gray-800">Tanya Analis AI RentVision</p>
                    <p className="text-xs text-gray-500 mt-1 max-w-md">
                      Anda boleh terus bertanya tentang trend harga, perbandingan jenis hartanah, atau menjana carta interaktif untuk {result.query.district}.
                    </p>
                  </div>
                )}

                {chatMessages.map((msg, idx) => (
                  <div key={idx} className={`flex gap-3 animate-in fade-in slide-in-from-bottom-2 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border shadow-xs ${
                      msg.role === 'user' ? 'bg-blue-100 border-blue-200' : 'bg-purple-100 border-purple-200'
                    }`}>
                      {msg.role === 'user' ? <User size={16} className="text-blue-600"/> : <BrainCircuit size={16} className="text-purple-600" />}
                    </div>

                    <div className={`max-w-[85%] p-3.5 rounded-xl shadow-xs ${
                      msg.role === 'user'
                      ? 'bg-blue-600 text-white rounded-tr-none'
                      : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-tl-none'
                    }`}>
                      <p className="text-[13px] leading-relaxed">{msg.text}</p>

                      {msg.chart && Array.isArray(msg.chart.data) && (
                        <div
                          id={`chat-chart-${idx}`}
                          className="mt-4 h-56 w-full min-w-[260px] sm:min-w-[360px] bg-white p-3 rounded-lg border border-slate-200 shadow-xs relative group animate-in zoom-in-95 duration-500"
                        >
                          <button
                            onClick={() => handleDownloadChart(`chat-chart-${idx}`)}
                            className="absolute top-2 right-2 p-1.5 bg-slate-100 hover:bg-purple-100 text-slate-400 hover:text-purple-600 rounded-md transition-colors opacity-0 group-hover:opacity-100 z-10"
                            title="Muat Turun Carta sebagai Imej"
                          >
                            <Download size={14} />
                          </button>

                          <div className="h-full w-full pt-4">
                            <ResponsiveContainer width="100%" height="100%">
                              {msg.chart.type === 'bar' ? (
                                <BarChart data={msg.chart.data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                                  <XAxis dataKey="name" tick={{fontSize: 10}} axisLine={false} tickLine={false} />
                                  <YAxis tick={{fontSize: 10}} axisLine={false} tickLine={false} />
                                  <RechartsTooltip contentStyle={{fontSize: '11px', borderRadius: '6px'}} cursor={{fill: '#f8fafc'}}/>
                                  <Bar dataKey="value" fill="#8b5cf6" radius={[4,4,0,0]} barSize={28} />
                                </BarChart>
                              ) : msg.chart.type === 'pie' ? (
                                <PieChart>
                                  <Pie data={msg.chart.data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={68} fill="#8b5cf6" label={{fontSize: 10}}>
                                    {msg.chart.data.map((entry, index) => <Cell key={`cell-${index}`} fill={['#8b5cf6', '#a78bfa', '#c4b5fd', '#ddd6fe'][index % 4]} />)}
                                  </Pie>
                                  <RechartsTooltip contentStyle={{fontSize: '11px', borderRadius: '6px'}}/>
                                </PieChart>
                              ) : (
                                <LineChart data={msg.chart.data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                                  <XAxis dataKey="name" tick={{fontSize: 10}} axisLine={false} tickLine={false} />
                                  <YAxis tick={{fontSize: 10}} axisLine={false} tickLine={false} />
                                  <RechartsTooltip contentStyle={{fontSize: '11px', borderRadius: '6px'}}/>
                                  <Line type="monotone" dataKey="value" stroke="#8b5cf6" strokeWidth={3} dot={{r: 4, fill: '#8b5cf6'}} />
                                </LineChart>
                              )}
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {isChatLoading && (
                  <div className="flex gap-3 animate-in fade-in">
                    <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center shrink-0 border border-purple-200 shadow-xs">
                      <BrainCircuit size={16} className="text-purple-600" />
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 rounded-tl-none flex gap-1">
                      <div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-white border-t border-gray-200 shrink-0">
                {chatMessages.length < 2 && (
                  <div className="flex flex-wrap gap-2 px-4 pt-3 pb-1">
                    {["📊 Bandingkan sewa mengikut saiz hartanah", "🥧 Pecahan jenis hartanah", "📈 Tunjukkan trend harga kondominium"].map(suggestion => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => setChatInput(suggestion.slice(3))}
                        className="text-[11px] font-medium bg-slate-50 hover:bg-purple-50 text-slate-600 hover:text-purple-700 px-3 py-1.5 rounded-full transition-colors border border-slate-200 hover:border-purple-300"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSendMessage} className="p-3.5">
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Tanya Gemini untuk menjana carta atau pandangan..."
                      disabled={isChatLoading}
                      className="w-full text-[13px] pl-4 pr-12 py-3 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-slate-50 disabled:bg-gray-100 disabled:opacity-70 transition-all"
                    />
                    <button
                      type="submit"
                      disabled={!chatInput.trim() || isChatLoading}
                      className="absolute right-1.5 p-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white rounded-full transition-colors flex items-center justify-center shadow-xs"
                    >
                      <Send size={14} className="ml-0.5" />
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BAHAGIAN CARTA */}
      {result && (
      <div className="flex flex-col gap-6 pb-12 mt-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="bg-white/85 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-900/10 w-full transition-colors">
                <div className="flex justify-between items-end mb-6 border-b border-slate-900/10 pb-3">
                    <div>
                        <h3 className="font-bold text-slate-900 text-lg">Trend Sewa Median</h3>
                        <p className="text-xs text-slate-500">Pergerakan harga bersejarah</p>
                    </div>
                    <div className="flex gap-6 text-right hidden sm:flex">
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Jenis Hartanah</p>
                            <p className="text-sm font-semibold text-indigo-600">{result.query.houseType || "Semua Jenis Hartanah"}</p>
                        </div>
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Lokasi</p>
                            <p className="text-sm font-semibold text-indigo-600">{result.query.district}</p>
                        </div>
                    </div>
                </div>

              <div className="h-72 w-full min-w-0">
                  {result.trends && result.trends.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={result.trends} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                          <defs>
                              <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                              </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" strokeOpacity={0.4} />
                          <XAxis
                              dataKey="name"
                              tick={{fontSize: 11, fill: '#64748b'}}
                              axisLine={false}
                              tickLine={false}
                              dy={10}
                          />
                          <YAxis
                              tick={{fontSize: 11, fill: '#64748b'}}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(value) => `RM${value}`}
                              domain={['auto', 'auto']}
                          />
                          <RechartsTooltip
                              contentStyle={{
                                  backgroundColor: '#ffffff',
                                  color: '#1e293b',
                                  borderRadius: '8px',
                                  border: '1px solid #e2e8f0',
                                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                              }}
                              itemStyle={{ color: '#6366f1', fontWeight: 600 }}
                              formatter={(value) => [`RM ${value}`, "Sewa Median"]}
                          />
                          <Area
                              type="monotone"
                              dataKey="price"
                              stroke="#6366f1"
                              strokeWidth={3}
                              fillOpacity={1}
                              fill="url(#colorPrice)"
                              activeDot={{r: 6, strokeWidth: 0, fill: '#4f46e5'}}
                          />
                      </AreaChart>
                  </ResponsiveContainer>
                  ) : <div className="h-full flex items-center justify-center text-gray-400 italic text-sm">Data sejarah tidak mencukupi.</div>}
              </div>
          </div>

        <div className="bg-white/85 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-900/10 w-full transition-colors">
            <div className="flex justify-between items-end mb-6 border-b border-slate-900/10 pb-3">
                <div>
                    <h3 className="font-bold text-slate-900 text-lg">Taburan Harga Pasaran</h3>
                    <p className="text-xs text-slate-500">Jumlah penyenaraian merentas julat harga berbeza</p>
                </div>
                <div className="flex gap-6 text-right hidden sm:flex">
                    <div>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Jenis Hartanah</p>
                        <p className="text-sm font-semibold text-indigo-600">{result.query.houseType || "Semua Jenis Hartanah"}</p>
                    </div>
                    <div>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Lokasi</p>
                        <p className="text-sm font-semibold text-indigo-600">{result.query.district}</p>
                    </div>
                </div>
            </div>

              <div className="h-72 w-full min-w-0">
                  {result.distribution && result.distribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={result.distribution} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                          <defs>
                              <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#818cf8" stopOpacity={0.95}/>
                                  <stop offset="100%" stopColor="#60a5fa" stopOpacity={0.75}/>
                              </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" strokeOpacity={0.4} />
                          <XAxis
                              dataKey="range"
                              tick={{fontSize: 10, fill: '#64748b'}}
                              axisLine={false}
                              tickLine={false}
                              dy={10}
                          />
                          <RechartsTooltip
                              cursor={{fill: 'rgba(99, 102, 241, 0.1)'}}
                              contentStyle={{
                                  backgroundColor: '#ffffff',
                                  color: '#1e293b',
                                  borderRadius: '8px',
                                  border: '1px solid #e2e8f0',
                                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                              }}
                          />
                          <Bar
                              dataKey="count"
                              fill="url(#colorCount)"
                              radius={[4, 4, 0, 0]}
                              barSize={40}
                          />
                      </BarChart>
                  </ResponsiveContainer>
                  ) : <div className="h-full flex items-center justify-center text-gray-400 italic text-sm">Data taburan tidak mencukupi.</div>}
              </div>
          </div>
      </div>
      )}
    </div>
  );
}

export default RentVision;