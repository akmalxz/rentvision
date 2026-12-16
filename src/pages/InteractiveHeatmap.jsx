import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Layers, Loader2, BarChart3, RotateCcw, DollarSign, Wallet, Activity, ArrowRight, X } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell } from 'recharts';
import { apiFetch } from '../utils/api';
import ErrorBanner from '../components/ErrorBanner';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
if (!MAPBOX_TOKEN) console.error("VITE_MAPBOX_TOKEN is not set");
mapboxgl.accessToken = MAPBOX_TOKEN;

const STATES_GEOJSON_URL = "/data/geoBoundaries-MYS-ADM1.geojson";
const DISTRICTS_GEOJSON_URL = "/data/administrative_2_district.geojson";

const GEO_KEYS = { STATE: "state", DISTRICT: "district" };

const NAME_MAPPING = {
    "W.P. Kuala Lumpur": "Kuala Lumpur",
    "W.P. Labuan": "Labuan",
    "W.P. Putrajaya": "Putrajaya",
    "Pulau Pinang": "Penang",
    "Melaka": "Malacca"
};

const REVERSE_STATE_MAPPING = {
    "Penang": "Pulau Pinang",
    "Malacca": "Melaka",
    "W.P. Kuala Lumpur": "Kuala Lumpur",
    "W.P. Labuan": "Labuan",
    "W.P. Putrajaya": "Putrajaya",
};

const DEFAULT_CENTER = [112.0, 4.1319];
const DEFAULT_ZOOM = 4.8;

const LEVEL_LABEL = {
    'State': 'Negeri',
    'District': 'Daerah',
};

const truncateLabel = (str, max = 16) => {
    if (!str) return '';
    return str.length > max ? `${str.slice(0, max - 1)}…` : str;
};

/**
 * variant="full"     → susun atur asal dengan panel kedudukan (digunakan secara berasingan)
 * variant="embedded" → peta lebar penuh dengan kawalan kaca terapung (Halaman Utama)
 */
function InteractiveHeatmap({ variant = 'full' }) {
    const navigate = useNavigate();
    const mapContainerRef = useRef(null);
    const mapRef = useRef(null);
    const statesGeoJSON = useRef(null);

    const [marketData, setMarketData] = useState({ states: [], districts: [] });

    const [viewState, setViewState] = useState("national");
    const viewStateRef = useRef(viewState);

    const [selectedState, setSelectedState] = useState(null);
    const selectedStateRef = useRef(selectedState);

    const [hoveredInfo, setHoveredInfo] = useState(null);
    const [pinnedDistrict, setPinnedDistrict] = useState(null);
    const [loading, setLoading] = useState(true);
    const [dataError, setDataError] = useState(null);

    const [metric, setMetric] = useState('price');
    const metricRef = useRef(metric);
    const [legendBounds, setLegendBounds] = useState({ min: 0, max: 0 });

    const isEmbedded = variant === 'embedded';

    useEffect(() => {
        metricRef.current = metric;
        if (mapRef.current && !loading) updateMapPaint(marketData);
    }, [metric, marketData, loading]);

    useEffect(() => {
        viewStateRef.current = viewState;
    }, [viewState]);

    useEffect(() => {
        selectedStateRef.current = selectedState;
    }, [selectedState]);

    const PALETTES = {
        price: { low: { r: 191, g: 219, b: 254 }, mid: { r: 59, g: 130, b: 246 }, high: { r: 30, g: 58, b: 138 } },
        income: { low: { r: 187, g: 247, b: 208 }, mid: { r: 34, g: 197, b: 94 }, high: { r: 20, g: 83, b: 45 } },
        affordability: { low: { r: 34, g: 197, b: 94 }, mid: { r: 234, g: 179, b: 8 }, high: { r: 239, g: 68, b: 68 } }
    };

    const navigateToExplorer = (stateName, districtName) => {
        const cleanState = REVERSE_STATE_MAPPING[stateName] || stateName;
        const cleanDistrict = (districtName || '').replace(/^Daerah\s+/i, '').trim();
        const params = new URLSearchParams({
            state: cleanState,
            district: cleanDistrict,
        });
        navigate(`/explorer?${params.toString()}`);
    };

    // 1. AMBIL DATA & SEMPADAN GEOJSON
    useEffect(() => {
        let cancelled = false;

        const fetchGeoJSON = async () => {
            try {
                const res = await fetch(STATES_GEOJSON_URL);
                const json = await res.json();
                if (!cancelled) statesGeoJSON.current = json;
            } catch (err) {
                console.error("GeoJSON load failed", err);
                if (!cancelled) setDataError('Data sempadan peta tidak dapat dimuatkan.');
            }
        };

        const fetchData = async () => {
            let data = { states: [], districts: [] };
            try {
                const res = await apiFetch('/heatmap-stats', { timeoutMs: 30000 });
                if (res.error) throw new Error('Statistik pasaran tidak tersedia buat sementara waktu.');
                data = res;
            } catch (err) {
                if (!cancelled) setDataError(err.message || 'Tidak dapat memuatkan statistik pasaran.');
            }
            if (cancelled) return;
            setMarketData(data);
            initMap(data);
        };

        fetchData();
        fetchGeoJSON();

        return () => {
            cancelled = true;
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
    }, []);

    const initMap = (data) => {
        if (mapRef.current || !mapContainerRef.current) return;
        try {
            mapRef.current = new mapboxgl.Map({
                container: mapContainerRef.current,
                style: 'mapbox://styles/mapbox/light-v11',
                center: DEFAULT_CENTER,
                zoom: DEFAULT_ZOOM,
                pitch: 0,
                projection: 'mercator',
                cooperativeGestures: isEmbedded,
            });
            mapRef.current.addControl(new mapboxgl.NavigationControl(), 'bottom-right');
            mapRef.current.on('load', () => {
                if (!mapRef.current) return;
                loadLayers(data);
                setLoading(false);
            });
        } catch (err) { console.error(err); setLoading(false); }
    };

    const interpolateColor = (value, min, max) => {
        if (!value) return '#f1f5f9';
        const currentMetric = metricRef.current;
        const palette = PALETTES[currentMetric];
        let ratio = (value - min) / (max - min);
        ratio = Math.max(0, Math.min(1, ratio));
        let start, end, localRatio;
        if (ratio < 0.5) { start = palette.low; end = palette.mid; localRatio = ratio * 2; }
        else { start = palette.mid; end = palette.high; localRatio = (ratio - 0.5) * 2; }
        const r = Math.round(start.r + (end.r - start.r) * localRatio);
        const g = Math.round(start.g + (end.g - start.g) * localRatio);
        const b = Math.round(start.b + (end.b - start.b) * localRatio);
        return `rgb(${r},${g},${b})`;
    };

    const getColorExpression = (dataList, geojsonKey, filterState = null) => {
        const fallbackColor = '#f1f5f9';
        let relevantData = dataList;
        if (filterState) {
            relevantData = dataList.filter(d => {
                const p = d.parent_state ? d.parent_state.trim().toLowerCase() : "";
                const f = filterState.trim().toLowerCase();
                return p === f || (f === "penang" && p === "pulau pinang") || (f === "pulau pinang" && p === "penang");
            });
        }
        if (!relevantData || relevantData.length === 0) return fallbackColor;

        const currentMetric = metricRef.current;
        const valKey = currentMetric === 'price' ? 'median_price' : 'median_income';
        const values = relevantData.map(d => {
            if (currentMetric === 'affordability') {
                return d.median_income > 0 ? (d.median_price / d.median_income) * 100 : 0;
            }
            return d[valKey];
        }).filter(v => v > 0).sort((a, b) => a - b);

        let minVal = 0;
        let maxVal = 1;
        if (currentMetric === 'affordability') {
            minVal = 15;
            maxVal = 35;
        } else if (values.length > 0) {
            const p10Index = Math.floor(values.length * 0.1);
            const p90Index = Math.floor(values.length * 0.9);
            minVal = values[p10Index];
            maxVal = values[p90Index];
            if (minVal === maxVal) { minVal = values[0] * 0.8; maxVal = values[0] * 1.2; }
        }
        setLegendBounds({ min: minVal, max: maxVal });

        const expression = ['match', ['downcase', ['coalesce', ['get', geojsonKey], '']]];
        const usedLabels = new Set();
        relevantData.forEach(item => {
            if (!item.name) return;
            const rawName = item.name.trim();
            const baseName = rawName.replace(/^daerah\s+/i, '').trim().toLowerCase();
            const variations = [
                baseName,
                `daerah ${baseName}`,
                NAME_MAPPING[rawName] ? NAME_MAPPING[rawName].toLowerCase() : baseName
            ];
            let val;
            if (currentMetric === 'affordability') {
                val = item.median_income > 0 ? (item.median_price / item.median_income) * 100 : 0;
            } else {
                val = item[valKey];
            }
            const color = interpolateColor(val, minVal, maxVal);
            variations.forEach(v => {
                if (!usedLabels.has(v)) {
                    expression.push(v, color);
                    usedLabels.add(v);
                }
            });
        });
        if (expression.length < 3) return fallbackColor;
        expression.push(fallbackColor);
        return expression;
    };

    const updateMapPaint = (data) => {
        const map = mapRef.current;
        if (!map) return;
        if (map.getLayer('states-fill')) {
            if (viewStateRef.current === 'national') {
                map.setPaintProperty('states-fill', 'fill-color', getColorExpression(data.states, 'shapeName'));
            }
        }
        if (map.getLayer('districts-fill')) {
            if (viewStateRef.current === 'state') {
                map.setPaintProperty('districts-fill', 'fill-color', getColorExpression(data.districts, GEO_KEYS.DISTRICT, selectedStateRef.current));
            }
        }
    };

    const loadLayers = (data) => {
        const map = mapRef.current;
        if (!map) return;
        if (!map.getSource('malaysia-states')) map.addSource('malaysia-states', { type: 'geojson', data: STATES_GEOJSON_URL, generateId: true });
        if (!map.getSource('malaysia-districts')) map.addSource('malaysia-districts', { type: 'geojson', data: DISTRICTS_GEOJSON_URL, generateId: true });

        if (!map.getLayer('states-fill')) {
            map.addLayer({
                id: 'states-fill',
                type: 'fill',
                source: 'malaysia-states',
                layout: { visibility: 'visible' },
                paint: {
                    'fill-color': getColorExpression(data.states, 'shapeName'),
                    'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.9, 0.7]
                }
            });
            map.addLayer({
                id: 'states-line',
                type: 'line',
                source: 'malaysia-states',
                paint: { 'line-color': '#64748b', 'line-width': 1, 'line-opacity': 0.5 }
            });
        }
        if (!map.getLayer('districts-fill')) {
            map.addLayer({
                id: 'districts-fill',
                type: 'fill',
                source: 'malaysia-districts',
                layout: { visibility: 'none' },
                paint: {
                    'fill-color': '#f1f5f9',
                    'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.9, 0.7]
                }
            });
            map.addLayer({
                id: 'districts-line',
                type: 'line',
                source: 'malaysia-districts',
                layout: { visibility: 'none' },
                paint: { 'line-color': '#475569', 'line-width': 0.5, 'line-opacity': 0.3 }
            });
        }
        setupInteractions(data);
    };

    const getName = (props, level) => {
        if (level === 'State') return props.shapeName || props.NAME_1 || props.name || "Unknown";
        if (level === 'District') return props.district || props.NAME_2 || "Unknown";
        return "Unknown";
    };

    const buildFeatureStats = (rawName, level, data) => {
        const hoverBaseName = rawName.replace(/^daerah\s+/i, '').trim().toLowerCase();
        let stats;
        if (level === "State") {
            stats = data.states.find(s => {
                const sName = s.name.toLowerCase();
                return sName === hoverBaseName ||
                    (hoverBaseName === "penang" && sName === "pulau pinang") ||
                    (hoverBaseName === "pulau pinang" && sName === "penang");
            });
        } else {
            stats = data.districts.find(d => {
                const dBase = (NAME_MAPPING[d.name] || d.name).replace(/^daerah\s+/i, '').trim().toLowerCase();
                return dBase === hoverBaseName;
            });
        }

        let displayValue = "N/A";
        let displayLabel = "Nilai";
        let statusLabel = null;
        let statusColor = "";
        const currentMetric = metricRef.current;
        const rawRent = stats?.median_price || 0;
        const rawIncome = stats?.median_income || 0;

        if (currentMetric === 'affordability') {
            displayLabel = "Sewa-ke-Pendapatan";
            if (stats && stats.median_income > 0) {
                const ratio = (stats.median_price / stats.median_income) * 100;
                displayValue = `${ratio.toFixed(1)}%`;
                if (ratio < 30) {
                    statusLabel = "Mampu Milik";
                    statusColor = ratio >= 25
                        ? "bg-yellow-100 text-yellow-700 border-yellow-200"
                        : "bg-green-100 text-green-700 border-green-200";
                } else {
                    statusLabel = "Membebankan";
                    statusColor = "bg-red-100 text-red-700 border-red-200";
                }
            } else {
                displayValue = "N/A";
            }
        } else if (currentMetric === 'price') {
            displayLabel = "Sewa Median";
            displayValue = stats?.median_price ? `RM ${stats.median_price.toLocaleString()}` : "N/A";
        } else {
            displayLabel = "Pendapatan Median";
            displayValue = stats?.median_income ? `RM ${stats.median_income.toLocaleString()}` : "N/A";
        }

        return {
            title: rawName,
            cleanDistrict: stats?.name || rawName.replace(/^Daerah\s+/i, '').trim(),
            parentState: stats?.parent_state || selectedStateRef.current,
            level,
            value: displayValue,
            label: displayLabel,
            statusLabel,
            statusColor,
            rawRent,
            rawIncome,
            count: stats?.listing_count || 0,
        };
    };

    const setupInteractions = (data) => {
        const map = mapRef.current;
        let hoveredId = { state: null, district: null };

        const handleHover = (e, source, level) => {
            if (e.features.length > 0) {
                map.getCanvas().style.cursor = 'pointer';
                const fid = e.features[0].id;
                const type = source === 'malaysia-states' ? 'state' : 'district';
                if (hoveredId[type] !== null) map.setFeatureState({ source, id: hoveredId[type] }, { hover: false });
                hoveredId[type] = fid;
                map.setFeatureState({ source, id: fid }, { hover: true });

                const props = e.features[0].properties;
                const rawName = getName(props, level);
                const info = buildFeatureStats(rawName, level, data);

                setHoveredInfo({
                    ...info,
                    x: e.originalEvent.clientX,
                    y: e.originalEvent.clientY,
                });
            }
        };

        map.on('mousemove', 'states-fill', (e) => {
            if (viewStateRef.current === 'national') handleHover(e, 'malaysia-states', "State");
        });
        map.on('mousemove', 'districts-fill', (e) => {
            if (viewStateRef.current === 'state') handleHover(e, 'malaysia-districts', "District");
        });

        const clearHover = () => {
            map.getCanvas().style.cursor = '';
            if (hoveredId.state !== null) map.setFeatureState({ source: 'malaysia-states', id: hoveredId.state }, { hover: false });
            if (hoveredId.district !== null) map.setFeatureState({ source: 'malaysia-districts', id: hoveredId.district }, { hover: false });
            hoveredId = { state: null, district: null };
            setHoveredInfo(null);
        };

        map.on('mouseleave', 'states-fill', clearHover);
        map.on('mouseleave', 'districts-fill', clearHover);

        map.on('click', 'states-fill', (e) => {
            if (viewStateRef.current === 'state') return;
            const feature = e.features[0];
            const stateName = getName(feature.properties, 'State');
            const bbox = getBoundingBox(feature.geometry);
            map.fitBounds(bbox, { padding: 80, duration: 1200 });
            setViewState('state');
            setSelectedState(stateName);
            selectedStateRef.current = stateName;
            setHoveredInfo(null);
            setPinnedDistrict(null);
            restoreStateView(stateName, data);
        });

        // Click on a District polygon -> pins the district card & lets user jump to Market Explorer
        map.on('click', 'districts-fill', (e) => {
            if (viewStateRef.current !== 'state' || !e.features.length) return;
            const feature = e.features[0];
            const rawDistrictName = getName(feature.properties, 'District');
            const info = buildFeatureStats(rawDistrictName, 'District', data);
            setPinnedDistrict(info);
        });
    };

    const restoreStateView = (stateName, data) => {
        const map = mapRef.current;
        if (!map) return;
        map.setLayoutProperty('states-fill', 'visibility', 'none');
        map.setLayoutProperty('states-line', 'visibility', 'none');
        map.setLayoutProperty('districts-fill', 'visibility', 'visible');
        map.setLayoutProperty('districts-line', 'visibility', 'visible');
        const match1 = stateName.toLowerCase();
        const match2 = match1 === "penang" ? "pulau pinang" : (match1 === "pulau pinang" ? "penang" : match1);
        const filterExpression = [
            'in',
            ['downcase', ['coalesce', ['get', GEO_KEYS.STATE], '']],
            ['literal', [match1, match2]]
        ];
        map.setFilter('districts-fill', filterExpression);
        map.setFilter('districts-line', filterExpression);
        const colors = getColorExpression(marketData.districts.length > 0 ? marketData.districts : data.districts, GEO_KEYS.DISTRICT, stateName);
        map.setPaintProperty('districts-fill', 'fill-color', colors);
    };

    const handleReset = () => {
        mapRef.current?.flyTo({ center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM, pitch: 0 });
        setViewState("national");
        setSelectedState(null);
        selectedStateRef.current = null;
        setHoveredInfo(null);
        setPinnedDistrict(null);
        mapRef.current?.setLayoutProperty('states-fill', 'visibility', 'visible');
        mapRef.current?.setLayoutProperty('states-line', 'visibility', 'visible');
        mapRef.current?.setLayoutProperty('districts-fill', 'visibility', 'none');
        mapRef.current?.setLayoutProperty('districts-line', 'visibility', 'none');
        mapRef.current?.setFilter('districts-fill', null);
        mapRef.current?.setFilter('districts-line', null);
        updateMapPaint(marketData);
    };

    const getBoundingBox = (geometry) => {
        let bounds = [Infinity, Infinity, -Infinity, -Infinity];
        const coords = geometry.type === 'MultiPolygon' ? geometry.coordinates.flat(2) : geometry.coordinates.flat(1);
        coords.forEach(c => {
            if (c[0] < bounds[0]) bounds[0] = c[0];
            if (c[1] < bounds[1]) bounds[1] = c[1];
            if (c[0] > bounds[2]) bounds[2] = c[0];
            if (c[1] > bounds[3]) bounds[3] = c[1];
        });
        return [[bounds[0], bounds[1]], [bounds[2], bounds[3]]];
    };

    const handleChartClick = (chartDataProps) => {
        if (!chartDataProps?.name) return;

        if (viewState === 'national') {
            if (!statesGeoJSON.current) return;
            const chartName = chartDataProps.name.toLowerCase();
            const feature = statesGeoJSON.current.features.find(f => {
                const rawGeoName = getName(f.properties, 'State');
                const mappedGeoName = (NAME_MAPPING[rawGeoName] || rawGeoName).toLowerCase();
                return mappedGeoName === chartName ||
                    (chartName === "penang" && mappedGeoName === "pulau pinang") ||
                    (chartName === "pulau pinang" && mappedGeoName === "penang");
            });
            if (feature) {
                const geoStateName = getName(feature.properties, 'State');
                const bbox = getBoundingBox(feature.geometry);
                mapRef.current?.fitBounds(bbox, { padding: 80, duration: 1200 });
                setViewState('state');
                setSelectedState(geoStateName);
                selectedStateRef.current = geoStateName;
                setHoveredInfo(null);
                setPinnedDistrict(null);
                restoreStateView(geoStateName, marketData);
            }
        } else if (viewState === 'state' && selectedState) {
            const info = buildFeatureStats(chartDataProps.name, 'District', marketData);
            setPinnedDistrict(info);
        }
    };

    const getChartData = () => {
        let rawData = [];
        if (viewState === 'national') {
            rawData = marketData.states;
        } else {
            rawData = marketData.districts.filter(d => {
                if (!d.parent_state || !selectedState) return false;
                const p = d.parent_state.trim().toLowerCase();
                const s = selectedState.trim().toLowerCase();
                return p === s || (s === "penang" && p === "pulau pinang") || (s === "pulau pinang" && p === "penang");
            });
        }
        const formatted = rawData.map(item => {
            let val = 0;
            if (metric === 'price') val = item.median_price || 0;
            else if (metric === 'income') val = item.median_income || 0;
            else if (metric === 'affordability') {
                val = item.median_income > 0 ? (item.median_price / item.median_income) * 100 : 0;
            }
            return {
                name: (item.name || "Unknown").replace(/^Daerah\s+/i, ''),
                value: val,
            };
        }).filter(item => item.value > 0);
        formatted.sort((a, b) => b.value - a.value);
        return formatted;
    };

    const chartData = getChartData();

    const metricLabelShort = metric === 'price' ? 'Sewa Median' : metric === 'income' ? 'Pendapatan Median' : 'Sewa-ke-Pendapatan';
    const legendGradient = metric === 'price'
        ? 'bg-gradient-to-r from-blue-200 via-blue-500 to-blue-900'
        : metric === 'income'
        ? 'bg-gradient-to-r from-green-200 via-green-500 to-green-900'
        : 'bg-gradient-to-r from-green-500 via-yellow-400 to-red-500';

    const legendMin = metric === 'affordability'
        ? `${legendBounds.min}%`
        : `RM ${legendBounds.min.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
    const legendMax = metric === 'affordability'
        ? `${legendBounds.max}%+`
        : `RM ${legendBounds.max.toLocaleString(undefined, { maximumFractionDigits: 0 })}+`;

    const MetricButton = ({ id, icon, label, compact }) => (
        <button
            onClick={() => setMetric(id)}
            className={compact
                ? `flex-1 flex items-center justify-center gap-1 py-1.5 px-2.5 text-[10px] font-bold rounded-full transition-all ${
                    metric === id ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-white/70'
                  }`
                : `flex-1 flex items-center justify-center gap-2 py-1.5 text-xs font-bold rounded-md transition-all ${
                    metric === id ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`
            }
        >
            {icon} {label}
        </button>
    );

    const barColorFor = (entry) => {
        if (metric === 'income') return '#22c55e';
        if (metric === 'affordability') return entry.value < 30 ? '#22c55e' : '#ef4444';
        return '#3b82f6';
    };

    const chartTooltipFormatter = (value) => {
        if (metric === 'affordability') return [`${value.toFixed(1)}%`, 'Sewa-ke-Pendapatan'];
        return [`RM ${value.toLocaleString()}`, metric === 'price' ? 'Sewa Median' : 'Pendapatan Median'];
    };

    const chartTickFormatter = (val) => {
        if (metric === 'affordability') return `${val}%`;
        if (val >= 1000) return `RM${(val / 1000).toFixed(1)}k`;
        return `RM${val}`;
    };

    const TOOLTIP_W = 260;
    const TOOLTIP_H = 220;

    const renderTooltip = () => {
        if (!hoveredInfo) return null;

        const vw = typeof window !== 'undefined' ? window.innerWidth : 1920;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 1080;

        let left = hoveredInfo.x + 15;
        if (left + TOOLTIP_W > vw - 8) left = hoveredInfo.x - TOOLTIP_W - 15;
        left = Math.max(8, left);

        let top = hoveredInfo.y - 100;
        if (top < 8) top = hoveredInfo.y + 20;
        if (top + TOOLTIP_H > vh - 8) top = vh - TOOLTIP_H - 8;
        top = Math.max(8, top);

        return createPortal(
            <div
                className="fixed pointer-events-none z-[9999] bg-white p-4 rounded-xl shadow-2xl border border-gray-200 w-[260px]"
                style={{ left, top }}
            >
                <div className="flex items-start justify-between mb-3 border-b border-gray-100 pb-2">
                    <div>
                        <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider mb-0.5">
                            {LEVEL_LABEL[hoveredInfo.level] || hoveredInfo.level}
                        </p>
                        <h3 className="font-bold text-lg text-slate-900 leading-none">{hoveredInfo.title}</h3>
                    </div>
                    {hoveredInfo.statusLabel && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wide ${hoveredInfo.statusColor}`}>
                            {hoveredInfo.statusLabel}
                        </span>
                    )}
                </div>
                <div className="space-y-2">
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-medium text-slate-500">{hoveredInfo.label}</span>
                        <span className={`text-sm font-bold bg-slate-100 px-2 py-0.5 rounded ${
                            metric === 'price' ? 'text-blue-600' : metric === 'income' ? 'text-green-600' : 'text-slate-800'
                        }`}>
                            {hoveredInfo.value}
                        </span>
                    </div>
                    {metric === 'affordability' && hoveredInfo.rawIncome > 0 && (
                        <div className="pt-2 mt-2 border-t border-slate-100 flex justify-between items-center bg-slate-50 p-2 rounded-lg">
                            <div className="flex flex-col">
                                <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Sewa Median</span>
                                <span className="text-xs font-semibold text-slate-700">RM {hoveredInfo.rawRent.toLocaleString()}</span>
                            </div>
                            <span className="text-slate-300 font-light text-lg">/</span>
                            <div className="flex flex-col text-right">
                                <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Pendapatan Median</span>
                                <span className="text-xs font-semibold text-slate-700">RM {hoveredInfo.rawIncome.toLocaleString()}</span>
                            </div>
                        </div>
                    )}
                    {metric !== 'affordability' && (
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-slate-500">Penyenaraian</span>
                            <div className="flex items-center gap-1.5">
                                <BarChart3 size={12} className="text-slate-400" />
                                <span className="text-sm font-mono text-slate-700">{hoveredInfo.count}</span>
                            </div>
                        </div>
                    )}
                    <p className="text-[10px] text-indigo-600 font-semibold pt-1 border-t border-slate-100">
                        {hoveredInfo.level === 'State' ? 'Klik untuk lihat peringkat daerah' : 'Klik untuk pilih & teroka daerah ini'}
                    </p>
                </div>
            </div>,
            document.body
        );
    };

    return (
        <div className={isEmbedded
            ? "relative w-full h-full"
            : "flex-1 w-full flex flex-col xl:flex-row gap-6 relative h-full items-stretch"
        }>

            {/* BEKAS PETA */}
            <div className={isEmbedded
                ? "relative w-full h-full overflow-hidden"
                : "w-full xl:w-[70%] h-[750px] bg-white rounded-xl shadow-inner border border-gray-200 relative overflow-hidden transition-colors duration-300"
            }>
                <div ref={mapContainerRef} className="w-full h-full" />

                {loading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-20 backdrop-blur-sm">
                        <Loader2 className="animate-spin text-indigo-600" size={32} />
                    </div>
                )}

                {dataError && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 max-w-sm">
                        <ErrorBanner
                            message={`${dataError} Peta hanya memaparkan sempadan sahaja.`}
                            onRetry={() => window.location.reload()}
                        />
                    </div>
                )}

                {/* Pinned District Action Card (works on both desktop click & mobile tap) */}
                {pinnedDistrict && viewState === 'state' && (
                    <div className="absolute bottom-4 left-4 z-20 bg-white/95 backdrop-blur-xl p-4 rounded-2xl shadow-2xl border border-indigo-200 w-[280px] animate-in fade-in slide-in-from-bottom-3 duration-200">
                        <div className="flex items-start justify-between gap-2 mb-2">
                            <div>
                                <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">Daerah Dipilih</p>
                                <h4 className="font-bold text-base text-slate-900 leading-snug">{pinnedDistrict.title}</h4>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPinnedDistrict(null)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                                aria-label="Tutup kad daerah"
                            >
                                <X size={15} />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-100 mb-3">
                            <div>
                                <span className="text-[10px] text-slate-400 font-bold uppercase block">Sewa Median</span>
                                <span className="font-bold text-slate-800">
                                    {pinnedDistrict.rawRent ? `RM ${pinnedDistrict.rawRent.toLocaleString()}` : 'N/A'}
                                </span>
                            </div>
                            <div>
                                <span className="text-[10px] text-slate-400 font-bold uppercase block">Penyenaraian</span>
                                <span className="font-bold text-slate-800">{pinnedDistrict.count.toLocaleString()}</span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => navigateToExplorer(pinnedDistrict.parentState || selectedState, pinnedDistrict.cleanDistrict)}
                            className="w-full py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all"
                        >
                            Teroka Daerah Ini <ArrowRight size={14} />
                        </button>
                    </div>
                )}

                {/* ==================== LAPISAN TERAPUNG (EMBEDDED) ==================== */}
                {isEmbedded && (
                    <>
                        {/* Lajur kiri: togol metrik + legenda + butang kembali */}
                        <div className="absolute top-4 left-4 z-10 flex flex-col gap-2.5 pointer-events-none">
                            <div className="pointer-events-auto bg-white/85 backdrop-blur-xl rounded-2xl shadow-2xl shadow-slate-900/10 border border-white/70 p-1.5">
                                <div className="flex items-center justify-between gap-2 px-2.5 pt-1 pb-1.5">
                                    <div className="flex items-center gap-2">
                                        <span className={`h-1.5 w-1.5 rounded-full ${viewState === 'national' ? 'bg-indigo-500' : 'bg-teal-500'}`}></span>
                                        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                                            {viewState === 'national' ? 'Gambaran Keseluruhan Kebangsaan' : selectedState}
                                        </span>
                                    </div>
                                    {viewState === 'state' && (
                                        <button
                                            type="button"
                                            onClick={handleReset}
                                            className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-[9px] font-bold uppercase tracking-wider transition-colors shadow-sm"
                                        >
                                            <RotateCcw size={10} /> Kebangsaan
                                        </button>
                                    )}
                                </div>
                                <div className="flex p-0.5 gap-0.5 bg-slate-100/80 rounded-full">
                                    <MetricButton id="price" icon={<DollarSign size={12} />} label="Harga" compact />
                                    <MetricButton id="income" icon={<Wallet size={12} />} label="Pendapatan" compact />
                                    <MetricButton id="affordability" icon={<Activity size={12} />} label="Nisbah" compact />
                                </div>
                            </div>

                            <div className="pointer-events-auto bg-white/85 backdrop-blur-xl rounded-2xl shadow-2xl shadow-slate-900/10 border border-white/70 px-3.5 py-2.5 w-[230px]">
                                <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                                    {metricLabelShort}
                                </p>
                                <div className={`h-1.5 w-full rounded-full ${legendGradient}`}></div>
                                <div className="flex justify-between text-[9px] font-bold text-slate-600 mt-1.5">
                                    <span>{legendMin}</span>
                                    <span>{legendMax}</span>
                                </div>
                            </div>
                        </div>

                        {/* Lajur kanan: carta bar kedudukan (kaca) */}
                        <div className="hidden md:flex absolute top-4 right-4 z-10 flex-col w-[320px] h-[450px] bg-white/85 backdrop-blur-xl rounded-2xl shadow-2xl shadow-slate-900/10 border border-white/70 overflow-hidden">
                            <div className="flex items-center justify-between px-3.5 pt-3 pb-2 border-b border-slate-200/60">
                                <div className="min-w-0">
                                    <p className="text-[10px] font-bold text-slate-700 uppercase tracking-wider truncate">
                                        {viewState === 'national' ? 'Kedudukan Kebangsaan' : `Daerah di ${selectedState}`}
                                    </p>
                                    <p className="text-[9px] text-slate-500 font-medium mt-0.5">
                                        mengikut {metricLabelShort} • Klik bar untuk pilih
                                    </p>
                                </div>
                                {viewState === 'state' && (
                                    <button
                                        onClick={handleReset}
                                        className="ml-2 shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[9px] font-bold uppercase tracking-wider transition-colors"
                                        title="Kembali ke Kebangsaan"
                                    >
                                        <RotateCcw size={10} /> Kebangsaan
                                    </button>
                                )}
                            </div>

                            <div className="flex-1 min-h-0 px-2 pb-2.5 pt-2">
                                {chartData.length > 0 ? (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart
                                            data={chartData}
                                            layout="vertical"
                                            margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#e2e8f0" strokeOpacity={0.6} />
                                            <XAxis
                                                type="number"
                                                tickFormatter={chartTickFormatter}
                                                tick={{ fontSize: 9, fill: '#64748b' }}
                                                axisLine={false}
                                                tickLine={false}
                                            />
                                            <YAxis
                                                dataKey="name"
                                                type="category"
                                                width={105}
                                                interval={0}
                                                tickFormatter={(v) => truncateLabel(v, 16)}
                                                tick={{ fontSize: 10, fill: '#334155', fontWeight: 600 }}
                                                axisLine={false}
                                                tickLine={false}
                                            />
                                            <RechartsTooltip
                                                cursor={{ fill: 'rgba(148, 163, 184, 0.15)' }}
                                                contentStyle={{
                                                    borderRadius: '8px',
                                                    border: '1px solid #e2e8f0',
                                                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                                                    fontSize: '11px',
                                                    fontWeight: 'bold',
                                                    padding: '6px 10px'
                                                }}
                                                formatter={chartTooltipFormatter}
                                            />
                                            <Bar
                                                dataKey="value"
                                                radius={[0, 4, 4, 0]}
                                                maxBarSize={14}
                                                onClick={handleChartClick}
                                                cursor="pointer"
                                            >
                                                {chartData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={barColorFor(entry)} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <div className="h-full flex items-center justify-center text-gray-400 italic text-xs">
                                        Tiada data tersedia.
                                    </div>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* ==================== LAPISAN TERAPUNG (FULL / ASAL) ==================== */}
                {!isEmbedded && (
                    <div className="absolute top-4 left-4 z-10 flex flex-col gap-3">
                        <div className="bg-white/90 backdrop-blur-md shadow-xl border border-gray-200 p-4 rounded-xl min-w-[300px]">
                            <h2 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                                <Layers size={18} className="text-indigo-500" />
                                {viewState === 'national' ? 'Peta Haba Kebangsaan' : selectedState}
                            </h2>

                            <div className="mt-3 flex p-1 bg-slate-100 rounded-lg">
                                <MetricButton id="price" icon={<DollarSign size={14} />} label="Harga" />
                                <MetricButton id="income" icon={<Wallet size={14} />} label="Pendapatan" />
                                <MetricButton id="affordability" icon={<Activity size={14} />} label="Nisbah" />
                            </div>
                        </div>

                        <div className="bg-white/90 backdrop-blur-md shadow-xl border border-gray-200 p-4 rounded-xl">
                            <p className="text-[10px] font-bold text-slate-500 mb-2 uppercase tracking-wider">
                                {viewState === 'national' ? 'Kebangsaan ' : `${selectedState} `}
                                {metricLabelShort}
                            </p>
                            <div className={`h-3 w-full rounded-full mb-1 ${legendGradient}`}></div>
                            <div className="flex justify-between text-[10px] text-slate-700 font-bold mt-1">
                                <span>{legendMin}</span>
                                <span>{legendMax}</span>
                            </div>
                        </div>

                        {viewState === 'state' && (
                            <button onClick={handleReset} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg p-3 rounded-xl flex items-center justify-center gap-2 text-sm font-bold transition-all hover:scale-105 active:scale-95">
                                <RotateCcw size={16} /> Kembali ke Kebangsaan
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* PANEL SISI — hanya dalam mod penuh */}
            {!isEmbedded && (
                <div className="w-full xl:w-[30%] h-[750px] bg-white rounded-xl shadow-md border border-gray-200 p-5 flex flex-col shrink-0">
                    <div className="flex flex-col border-b border-gray-100 pb-3 mb-4 shrink-0">
                        <div className="flex items-center gap-2 mb-1">
                            <BarChart3 className="text-indigo-500" size={20} />
                            <h3 className="font-bold text-gray-900 text-lg">
                                {viewState === 'national' ? 'Kedudukan Kebangsaan' : `Daerah di ${selectedState}`}
                            </h3>
                        </div>
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                            Disusun mengikut {metricLabelShort}
                        </p>
                    </div>

                    <div className="flex-1 min-h-0 w-full pr-1">
                        {chartData.length > 0 ? (
                            <div className="w-full h-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                                        <XAxis
                                            type="number"
                                            tickFormatter={chartTickFormatter}
                                            tick={{ fontSize: 10, fill: '#64748b' }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            dataKey="name"
                                            type="category"
                                            width={105}
                                            interval={0}
                                            tickFormatter={(v) => truncateLabel(v, 16)}
                                            tick={{ fontSize: 10, fill: '#475569', fontWeight: 600 }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <RechartsTooltip
                                            cursor={{ fill: 'rgba(241, 245, 249, 0.5)' }}
                                            contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '12px', fontWeight: 'bold' }}
                                            formatter={chartTooltipFormatter}
                                        />
                                        <Bar
                                            dataKey="value"
                                            radius={[0, 4, 4, 0]}
                                            maxBarSize={24}
                                            onClick={handleChartClick}
                                            cursor="pointer"
                                        >
                                            {chartData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={barColorFor(entry)} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <div className="h-full flex items-center justify-center text-gray-400 italic text-sm">
                                <p>Tiada data tersedia untuk paparan ini.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TOOLTIP — dipaparkan melalui portal ke document.body */}
            {renderTooltip()}

        </div>
    );
}

export default InteractiveHeatmap;
