// src/pages/DataViewer.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
    Database, Filter, Search, Loader2, FileSpreadsheet,
    ChevronLeft, ChevronRight, CheckSquare,
    ArrowUp, ArrowDown, ArrowUpDown, X, AlertCircle
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import ErrorBanner from '../components/ErrorBanner';

// Single source of truth for CSV export columns
const EXPORT_COLUMNS = [
  { key: 'standard_type',  label: 'Jenis Standard',       text: true  },
  { key: 'property_name',  label: 'Nama Hartanah',        text: true  },
  { key: 'address',        label: 'Alamat',               text: true  },
  { key: 'rent_price',     label: 'Harga Sewa (RM)',      text: false },
  { key: 'size_sqft',      label: 'Saiz (Kaki Persegi)',  text: false },
  { key: 'no_of_bedroom',  label: 'Bil. Bilik Tidur',     text: false },
  { key: 'no_of_bathroom', label: 'Bil. Bilik Air',       text: false },
  { key: 'furnishing',     label: 'Perabot',              text: true  },
  { key: 'state',          label: 'Negeri',               text: true  },
  { key: 'district',       label: 'Daerah',               text: true  },
  { key: 'extract_date',   label: 'Tarikh Ekstrak',       text: true  },
  { key: 'strata',         label: 'Strata',               text: true  },
];

// CSV escaping & injection protection
const csvCell = (value, isText) => {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (isText && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

const slug = (s) => (s || 'Semua').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'Semua';

const parseNumeric = (val) => {
  if (val === null || val === undefined || val === 'N/A') return -1;
  const n = Number(String(val).replace(/[^0-9.-]+/g, ''));
  return isNaN(n) ? -1 : n;
};

export default function DataViewer() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);

  const [dataOptions, setDataOptions] = useState({ allTypes: [], locationTree: {} });
  const [districtList, setDistrictList] = useState([]);
  const [validTypesForArea, setValidTypesForArea] = useState(null);
  const [optionsError, setOptionsError] = useState(null);

  // Track executed query for accurate empty state and export filename
  const [lastQuery, setLastQuery] = useState(null);

  // Client-side quick search filter
  const [searchTerm, setSearchTerm] = useState('');

  const [filters, setFilters] = useState({
      state: '',
      district: '',
      houseType: []
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const loadOptions = () => {
    setOptionsError(null);
    apiFetch('/options')
      .then(d => setDataOptions({ allTypes: d.all_types || [], locationTree: d.location_tree || {} }))
      .catch(err => setOptionsError(err.message));
  };

  useEffect(() => { loadOptions(); }, []);

  const handleStateChange = (e) => {
    const s = e.target.value;
    setFilters(prev => ({ ...prev, state: s, district: '', houseType: [] }));
    setValidTypesForArea(null);
    if (s && dataOptions.locationTree[s]) {
      setDistrictList(Object.keys(dataOptions.locationTree[s]).sort());
    } else {
      setDistrictList([]);
    }
  };

  const handleDistrictChange = (e) => {
    const d = e.target.value;
    setFilters(prev => ({ ...prev, district: d, houseType: [] }));
    if (filters.state && d && dataOptions.locationTree[filters.state]?.[d]) {
      setValidTypesForArea(dataOptions.locationTree[filters.state][d]);
    } else {
      setValidTypesForArea(null);
    }
  };

  const handleTypeToggle = (type) => {
    setFilters(prev => {
        const currentTypes = prev.houseType;
        if (currentTypes.includes(type)) {
            return { ...prev, houseType: currentTypes.filter(t => t !== type) };
        } else {
            return { ...prev, houseType: [...currentTypes, type] };
        }
    });
  };

  const availableTypes = validTypesForArea || [];
  const isAllSelected = availableTypes.length > 0 && filters.houseType.length === availableTypes.length;

  const handleSelectAll = () => {
      if (isAllSelected) {
          setFilters(prev => ({ ...prev, houseType: [] }));
      } else {
          setFilters(prev => ({ ...prev, houseType: [...availableTypes] }));
      }
  };

  const handleSearch = async () => {
      if (!filters.state) return;

      setLoading(true);
      setError(null);
      setData([]);
      setSearchTerm('');
      setCurrentPage(1);
      setSortConfig({ key: null, direction: 'asc' });
      setLastQuery({ state: filters.state, district: filters.district });

      try {
          const queryParams = {
              state: filters.state,
              district: filters.district || undefined,
              houseType: filters.houseType.length > 0 ? filters.houseType.join(',') : undefined
          };
          const result = await apiFetch('/raw-data', { params: queryParams, timeoutMs: 60000 });
          setData(result?.data || []);
      } catch (err) {
          console.error("Failed to fetch raw data:", err);
          setError(err.message || "Tidak dapat memuatkan data. Sila cuba lagi atau hubungi pentadbir.");
      } finally {
          setLoading(false);
      }
  };

  // 1. Client-side full text filter
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return data;
    const q = searchTerm.toLowerCase().trim();
    return data.filter(row => {
      const name = String(row.property_name || '').toLowerCase();
      const addr = String(row.address || '').toLowerCase();
      const type = String(row.standard_type || '').toLowerCase();
      const district = String(row.district || '').toLowerCase();
      const state = String(row.state || '').toLowerCase();
      const furnishing = String(row.furnishing || '').toLowerCase();
      return (
        name.includes(q) ||
        addr.includes(q) ||
        type.includes(q) ||
        district.includes(q) ||
        state.includes(q) ||
        furnishing.includes(q)
      );
    });
  }, [data, searchTerm]);

  // Detect optional columns returned by the active backend table (main_listings vs rental_data_clean)
  const hasPropertyName = useMemo(() => data.some(r => Object.prototype.hasOwnProperty.call(r, 'property_name')), [data]);
  const hasAddress = useMemo(() => data.some(r => Object.prototype.hasOwnProperty.call(r, 'address')), [data]);
  const hasStrata = useMemo(() => data.some(r => Object.prototype.hasOwnProperty.call(r, 'strata')), [data]);

  const activeExportColumns = useMemo(
    () => EXPORT_COLUMNS.filter(c =>
      (c.key !== 'property_name' || hasPropertyName) &&
      (c.key !== 'address' || hasAddress) &&
      (c.key !== 'strata' || hasStrata)
    ),
    [hasPropertyName, hasAddress, hasStrata]
  );

  const visibleColCount = 9 + (hasPropertyName ? 1 : 0) + (hasAddress ? 1 : 0) + (hasStrata ? 1 : 0);

  // 2. Safe numeric & string sorting
  const sortedData = useMemo(() => {
    let sortableItems = [...filteredData];
    if (sortConfig.key !== null) {
      sortableItems.sort((a, b) => {
        const aRaw = a[sortConfig.key];
        const bRaw = b[sortConfig.key];

        if (['rent_price', 'size_sqft', 'no_of_bedroom', 'no_of_bathroom'].includes(sortConfig.key)) {
          const aNum = parseNumeric(aRaw);
          const bNum = parseNumeric(bRaw);
          if (aNum < bNum) return sortConfig.direction === 'asc' ? -1 : 1;
          if (aNum > bNum) return sortConfig.direction === 'asc' ? 1 : -1;
          return 0;
        } else {
          const aStr = String(aRaw ?? '').toLowerCase();
          const bStr = String(bRaw ?? '').toLowerCase();
          if (aStr < bStr) return sortConfig.direction === 'asc' ? -1 : 1;
          if (aStr > bStr) return sortConfig.direction === 'asc' ? 1 : -1;
          return 0;
        }
      });
    }
    return sortableItems;
  }, [filteredData, sortConfig]);

  const totalPages = Math.ceil(sortedData.length / rowsPerPage) || 1;
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const currentTableData = sortedData.slice(startIndex, endIndex);

  const handlePrevPage = () => setCurrentPage(p => Math.max(1, p - 1));
  const handleNextPage = () => setCurrentPage(p => Math.min(totalPages, p + 1));
  const handleRowsChange = (e) => {
      setRowsPerPage(Number(e.target.value));
      setCurrentPage(1);
  };

  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    } else if (sortConfig.key === key && sortConfig.direction === 'desc') {
      key = null;
      direction = 'asc';
    }
    setSortConfig({ key, direction });
  };

  const exportToCSV = () => {
      const rows = sortedData.length > 0 ? sortedData : data;
      if (rows.length === 0) return;

      const header = activeExportColumns.map(c => csvCell(c.label, false)).join(',');
      const body = rows
        .map(r => activeExportColumns.map(c => csvCell(r[c.key], c.text)).join(','))
        .join('\r\n');

      const blob = new Blob(['\uFEFF' + header + '\r\n' + body], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const date = new Date().toISOString().slice(0, 10);

      const link = document.createElement('a');
      link.href = url;
      link.download = `RentVision_${slug(lastQuery?.state)}_${slug(lastQuery?.district)}_${date}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
  };

  const getSortIcon = (columnKey) => {
      if (sortConfig.key !== columnKey) return <ArrowUpDown size={12} className="text-gray-300 dark:text-muted opacity-0 group-hover:opacity-100 transition-opacity" />;
      if (sortConfig.direction === 'asc') return <ArrowUp size={12} className="text-indigo-600 dark:text-brand font-bold" />;
      return <ArrowDown size={12} className="text-indigo-600 dark:text-brand font-bold" />;
  };

  const Th = ({ label, columnKey, align = 'left', className = '' }) => (
      <th
          className={`p-3.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-raised transition-colors group select-none ${className} ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'}`}
          onClick={() => requestSort(columnKey)}
      >
          <div className={`flex items-center gap-1.5 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
              <span className={sortConfig.key === columnKey ? 'text-indigo-700 dark:text-brand font-extrabold' : ''}>{label}</span>
              {getSortIcon(columnKey)}
          </div>
      </th>
  );

  return (
    <div className="flex-1 w-full flex flex-col gap-6 pb-12 animate-in fade-in duration-500">

        {/* Top Header & Export */}
        <div className="bg-white dark:bg-panel p-6 rounded-xl shadow-md border border-gray-200 dark:border-line flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-ink flex items-center gap-2 mb-1">
                    <Database size={20} className="text-indigo-600 dark:text-brand" />
                    Pelihat Data Pasaran
                </h2>
                <p className="text-sm text-gray-500 dark:text-muted">
                    Tapis mengikut negeri dan daerah, cari mengikut kata kunci, serta eksport rekod data sewa rasmi.
                </p>
            </div>

            <button
                type="button"
                onClick={exportToCSV}
                disabled={sortedData.length === 0}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 dark:disabled:bg-raised disabled:text-slate-400 dark:disabled:text-muted text-white px-5 py-2.5 rounded-lg font-semibold transition-all shadow-xs shrink-0 cursor-pointer disabled:cursor-not-allowed"
                title={sortedData.length === 0 ? "Tiada data untuk dieksport" : `Eksport ${sortedData.length.toLocaleString()} rekod ke CSV`}
            >
                <FileSpreadsheet size={18} />
                Eksport ke CSV {sortedData.length > 0 ? `(${sortedData.length.toLocaleString()})` : ''}
            </button>
        </div>

        {/* Main Content: Filter Sidebar + Table */}
        <div className="flex flex-col lg:flex-row gap-6 items-start h-full">

            {/* Filter Sidebar */}
            <div className="w-full lg:w-80 bg-white dark:bg-panel p-5 rounded-xl shadow-md border border-gray-200 dark:border-line shrink-0 sticky top-24">
                <h3 className="text-xs font-bold text-gray-900 dark:text-ink uppercase tracking-wide flex items-center gap-2 mb-4 border-b border-gray-100 dark:border-line pb-3">
                    <Filter size={15} className="text-indigo-600 dark:text-brand" />
                    Penapis Data Penyenaraian
                </h3>

                {optionsError && (
                  <ErrorBanner
                    message={`Tidak dapat memuatkan pilihan penapis: ${optionsError}`}
                    onRetry={loadOptions}
                    className="mb-4"
                  />
                )}

                <div className="space-y-4">
                    {/* Negeri Selector (Required) */}
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-bold text-gray-700 dark:text-copy uppercase">
                                Negeri <span className="text-rose-500 dark:text-rose-300">*</span>
                            </label>
                            {!filters.state && (
                                <span className="text-[10px] text-amber-600 dark:text-amber-300 font-semibold bg-amber-50 dark:bg-amber-950 px-1.5 py-0.5 rounded border border-amber-200/60 dark:border-amber-800/60">
                                    Wajib Dipilih
                                </span>
                            )}
                        </div>
                        <select
                            value={filters.state}
                            onChange={handleStateChange}
                            className="w-full text-sm p-2.5 border border-gray-300 dark:border-line rounded-md bg-white dark:bg-panel focus:ring-2 focus:ring-indigo-500 dark:focus:ring-focus outline-none text-gray-900 dark:text-ink"
                        >
                            <option value="">-- Pilih Negeri --</option>
                            {Object.keys(dataOptions.locationTree).sort().map(s => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                        </select>
                    </div>

                    {/* Daerah Selector */}
                    <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-copy uppercase mb-1">
                            Daerah
                        </label>
                        <select
                            value={filters.district}
                            onChange={handleDistrictChange}
                            disabled={!filters.state}
                            className="w-full text-sm p-2.5 border border-gray-300 dark:border-line rounded-md bg-white dark:bg-panel focus:ring-2 focus:ring-indigo-500 dark:focus:ring-focus outline-none disabled:bg-slate-100 dark:disabled:bg-raised disabled:text-gray-400 dark:disabled:text-muted text-gray-900 dark:text-ink"
                        >
                            <option value="">{filters.state ? "Semua Daerah" : "-- Pilih Negeri Dahulu --"}</option>
                            {districtList.map(d => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>
                    </div>

                    {/* Jenis Hartanah Checkbox List */}
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-bold text-gray-700 dark:text-copy uppercase flex items-center gap-1">
                                <CheckSquare size={12} className="text-gray-500 dark:text-muted" />
                                Jenis Hartanah
                            </label>
                            <span className="text-[10px] text-indigo-600 dark:text-brand font-bold bg-indigo-50 dark:bg-indigo-950 px-1.5 py-0.5 rounded border border-indigo-100 dark:border-indigo-800">
                                {filters.houseType.length} Dipilih
                            </span>
                        </div>

                        <div className={`border border-gray-300 dark:border-line rounded-md bg-slate-50/50 dark:bg-subtle/50 p-2 h-[180px] overflow-y-auto space-y-1 custom-scrollbar ${!filters.district ? 'opacity-60' : ''}`}>
                            {!filters.district && (
                                <p className="text-xs text-gray-400 dark:text-muted text-center mt-14 italic px-2">
                                    Pilih daerah untuk melihat jenis hartanah yang wujud
                                </p>
                            )}

                            {filters.district && availableTypes.length > 0 && (
                                <label className="flex items-start gap-2.5 p-1.5 rounded-md transition-colors hover:bg-indigo-50 dark:hover:bg-indigo-950 cursor-pointer border-b border-gray-200 dark:border-line mb-1 pb-2">
                                    <input
                                        type="checkbox"
                                        checked={isAllSelected}
                                        onChange={handleSelectAll}
                                        className="mt-0.5 rounded border-gray-300 dark:border-line text-indigo-600 dark:text-brand focus:ring-indigo-500 dark:focus:ring-focus w-4 h-4 cursor-pointer"
                                    />
                                    <span className="text-xs font-bold text-indigo-800 dark:text-brand">
                                        Pilih Semua Jenis ({availableTypes.length})
                                    </span>
                                </label>
                            )}

                            {filters.district && dataOptions.allTypes.map(type => {
                                const isAvailable = validTypesForArea ? validTypesForArea.includes(type) : true;
                                if (!isAvailable) return null;
                                const isChecked = filters.houseType.includes(type);
                                return (
                                    <label
                                        key={type}
                                        className="flex items-start gap-2.5 p-1.5 rounded-md transition-colors hover:bg-white dark:hover:bg-raised cursor-pointer"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => handleTypeToggle(type)}
                                            className="mt-0.5 rounded border-gray-300 dark:border-line text-indigo-600 dark:text-brand focus:ring-indigo-500 dark:focus:ring-focus w-4 h-4 cursor-pointer"
                                        />
                                        <span className={`text-xs leading-tight ${isChecked ? 'text-indigo-700 dark:text-brand font-semibold' : 'text-gray-700 dark:text-copy'}`}>
                                            {type}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>

                    {/* Submit Button */}
                    <button
                        type="button"
                        onClick={handleSearch}
                        disabled={loading || !filters.state}
                        className={`w-full mt-3 font-bold py-3 rounded-lg shadow-xs transition-all flex items-center justify-center gap-2 text-sm ${
                            !filters.state
                                ? 'bg-slate-200 dark:bg-raised text-slate-400 dark:text-muted cursor-not-allowed border border-slate-300/60 dark:border-line/60'
                                : loading
                                ? 'bg-indigo-400 text-white cursor-wait'
                                : 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer hover:shadow-md'
                        }`}
                    >
                        {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                        {loading ? 'Mengambil Data...' : !filters.state ? 'Sila Pilih Negeri' : 'Dapatkan Data'}
                    </button>

                    {!filters.state && (
                        <p className="text-[11px] text-slate-400 dark:text-muted text-center leading-tight flex items-center justify-center gap-1">
                            <AlertCircle size={12} className="text-amber-500 dark:text-amber-300 shrink-0" />
                            Pilih Negeri untuk mengelakkan muat turun data tanpa batasan.
                        </p>
                    )}
                </div>
            </div>

            {/* Table & Controls Section */}
            <div className="w-full lg:flex-1 bg-white dark:bg-panel rounded-xl shadow-md border border-gray-200 dark:border-line overflow-hidden flex flex-col min-h-[560px]">

                {/* Instant Search Bar & Records Count */}
                <div className="p-4 bg-slate-50/80 dark:bg-subtle/80 border-b border-gray-200 dark:border-line flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
                    <div className="relative flex-1 max-w-md">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-muted pointer-events-none" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                            placeholder={hasPropertyName || hasAddress ? "Cari nama hartanah, alamat, atau jenis..." : "Cari jenis hartanah, daerah, atau perabot..."}
                            disabled={data.length === 0}
                            className="w-full text-xs sm:text-sm pl-9 pr-8 py-2 border border-gray-300 dark:border-line rounded-lg bg-white dark:bg-panel focus:ring-2 focus:ring-indigo-500 dark:focus:ring-focus outline-none disabled:bg-gray-100 dark:disabled:bg-raised disabled:text-gray-400 dark:disabled:text-muted transition-all"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => { setSearchTerm(''); setCurrentPage(1); }}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-muted hover:text-gray-600 dark:hover:text-copy p-0.5 rounded-full hover:bg-gray-100 dark:hover:bg-raised"
                                title="Padamkan Carian"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 text-xs text-slate-500 dark:text-muted shrink-0">
                        {data.length > 0 && (
                            <span className="font-medium text-slate-700 dark:text-copy bg-white dark:bg-panel px-2.5 py-1 rounded-md border border-slate-200 dark:border-line shadow-2xs">
                                {searchTerm ? (
                                    <>
                                        Menjumpai <strong className="text-indigo-600 dark:text-brand">{sortedData.length.toLocaleString()}</strong> daripada {data.length.toLocaleString()} rekod
                                    </>
                                ) : (
                                    <>
                                        Jumlah: <strong className="text-slate-900 dark:text-ink">{data.length.toLocaleString()}</strong> rekod dimuat turun
                                    </>
                                )}
                            </span>
                        )}

                        <div className="flex items-center gap-1.5">
                            <label htmlFor="rows" className="font-semibold text-slate-500 dark:text-muted uppercase text-[10px] tracking-wider">
                                Baris:
                            </label>
                            <select
                                id="rows"
                                value={rowsPerPage}
                                onChange={handleRowsChange}
                                className="border border-gray-300 dark:border-line rounded-md px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-focus bg-white dark:bg-panel font-medium"
                            >
                                <option value={20}>20</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                                <option value={250}>250</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Main Table */}
                <div className="overflow-x-auto flex-1 max-h-[640px] custom-scrollbar">
                    <table className={`w-full text-left border-collapse ${visibleColCount > 9 ? 'min-w-[1100px]' : 'min-w-[880px]'}`}>
                        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-subtle shadow-2xs">
                            <tr className="border-b border-gray-200 dark:border-line text-[11px] uppercase tracking-wider text-gray-500 dark:text-muted font-bold whitespace-nowrap">
                                <Th label="Tarikh Ekstrak" columnKey="extract_date" />
                                <Th label="Jenis Hartanah" columnKey="standard_type" />
                                {hasPropertyName && <Th label="Nama Hartanah" columnKey="property_name" className="min-w-[180px]" />}
                                {hasAddress && <Th label="Alamat & Lokasi" columnKey="address" className="min-w-[220px]" />}
                                <Th label="Harga Sewa" columnKey="rent_price" align="right" />
                                <Th label="Saiz (kp)" columnKey="size_sqft" align="right" />
                                <Th label="Bilik Tidur" columnKey="no_of_bedroom" align="center" />
                                <Th label="Bilik Air" columnKey="no_of_bathroom" align="center" />
                                <Th label="Perabot" columnKey="furnishing" />
                                <Th label="Negeri" columnKey="state" />
                                <Th label="Daerah" columnKey="district" />
                                {hasStrata && <Th label="Strata" columnKey="strata" />}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-line text-xs sm:text-sm">
                            {/* Error State */}
                            {error && !loading && (
                                <tr>
                                    <td colSpan={visibleColCount} className="p-16 text-center text-rose-600 dark:text-rose-300 bg-rose-50/30 dark:bg-rose-950/30">
                                        <AlertCircle size={44} className="mx-auto mb-3 text-rose-500 dark:text-rose-300" />
                                        <p className="text-base font-bold text-rose-900 dark:text-rose-300">Ralat Memuatkan Data</p>
                                        <p className="text-xs text-rose-700 dark:text-rose-300 mt-1 max-w-md mx-auto">{error}</p>
                                    </td>
                                </tr>
                            )}

                            {/* Initial State (Not Yet Searched) */}
                            {!lastQuery && !loading && !error && (
                                <tr>
                                    <td colSpan={visibleColCount} className="p-16 text-center text-slate-400 dark:text-muted">
                                        <Database size={44} className="mx-auto mb-3 text-slate-300 dark:text-muted" />
                                        <p className="text-base font-bold text-slate-700 dark:text-copy">Pilih Penapis untuk Memulakan</p>
                                        <p className="text-xs text-slate-500 dark:text-muted mt-1 max-w-md mx-auto">
                                            Sila pilih sekurang-kurangnya sebuah <strong>Negeri</strong> pada panel di sebelah kiri, kemudian klik butang <strong>"Dapatkan Data"</strong> untuk mengisi jadual.
                                        </p>
                                    </td>
                                </tr>
                            )}

                            {/* Searched but 0 rows returned from DB */}
                            {lastQuery && data.length === 0 && !loading && !error && (
                                <tr>
                                    <td colSpan={visibleColCount} className="p-16 text-center text-slate-500 dark:text-muted">
                                        <Search size={44} className="mx-auto mb-3 text-amber-400 dark:text-amber-300" />
                                        <p className="text-base font-bold text-slate-800 dark:text-ink">Tiada Rekod Penyenaraian Ditemui</p>
                                        <p className="text-xs text-slate-500 dark:text-muted mt-1 max-w-md mx-auto">
                                            Tiada rekod data yang sepadan dengan pilihan ({lastQuery.state}{lastQuery.district ? ` • ${lastQuery.district}` : ''}). Sila cuba daerah atau jenis hartanah lain.
                                        </p>
                                    </td>
                                </tr>
                            )}

                            {/* Data loaded, but client-side search query returned 0 rows */}
                            {data.length > 0 && sortedData.length === 0 && !loading && !error && (
                                <tr>
                                    <td colSpan={visibleColCount} className="p-16 text-center text-slate-500 dark:text-muted">
                                        <Filter size={44} className="mx-auto mb-3 text-slate-300 dark:text-muted" />
                                        <p className="text-base font-bold text-slate-800 dark:text-ink">Tiada Hasil Padanan Carian</p>
                                        <p className="text-xs text-slate-500 dark:text-muted mt-1">
                                            Tiada rekod sepadan dengan kata kunci <em>"{searchTerm}"</em>.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => { setSearchTerm(''); setCurrentPage(1); }}
                                            className="mt-3 px-3.5 py-1.5 text-xs font-semibold text-indigo-600 dark:text-brand bg-indigo-50 dark:bg-indigo-950 hover:bg-indigo-100 dark:hover:bg-indigo-950 rounded-lg transition-colors border border-indigo-200/60 dark:border-indigo-800/60"
                                        >
                                            Padamkan Carian Teks
                                        </button>
                                    </td>
                                </tr>
                            )}

                            {/* Loading State */}
                            {loading && (
                                <tr>
                                    <td colSpan={visibleColCount} className="p-16 text-center text-indigo-600 dark:text-brand">
                                        <Loader2 size={44} className="mx-auto mb-3 animate-spin text-indigo-500 dark:text-brand" />
                                        <p className="text-base font-bold text-slate-800 dark:text-ink">Mengambil Rekod Pangkalan Data...</p>
                                        <p className="text-xs text-slate-500 dark:text-muted mt-1">Menyusun baris mengikut tarikh terkini.</p>
                                    </td>
                                </tr>
                            )}

                            {/* Data Rows */}
                            {!loading && !error && currentTableData.map((row, idx) => (
                                <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-raised/80 transition-colors">
                                    <td className="p-3.5 whitespace-nowrap text-gray-600 dark:text-copy font-medium text-xs">
                                        {row.extract_date || '-'}
                                    </td>
                                    <td className="p-3.5 whitespace-nowrap text-gray-800 dark:text-ink font-medium">
                                        {row.standard_type || '-'}
                                    </td>
                                    {hasPropertyName && (
                                      <td className="p-3.5 text-gray-900 dark:text-ink min-w-[180px] max-w-[240px]">
                                          <p className="font-semibold line-clamp-2 leading-tight" title={row.property_name}>
                                              {row.property_name || '-'}
                                          </p>
                                      </td>
                                    )}
                                    {hasAddress && (
                                      <td className="p-3.5 text-gray-600 dark:text-copy min-w-[220px] max-w-[280px]">
                                          <p className="line-clamp-2 leading-tight text-xs text-slate-700 dark:text-copy" title={row.address}>
                                              {row.address || '-'}
                                          </p>
                                          <p className="text-[10px] text-slate-400 dark:text-muted font-medium mt-0.5 truncate">
                                              {row.district}, {row.state} {row.strata && row.strata !== 'N/A' ? `• ${row.strata}` : ''}
                                          </p>
                                      </td>
                                    )}
                                    <td className="p-3.5 text-right font-extrabold text-indigo-600 dark:text-brand whitespace-nowrap">
                                        RM {parseNumeric(row.rent_price) > 0 ? parseNumeric(row.rent_price).toLocaleString() : 'N/A'}
                                    </td>
                                    <td className="p-3.5 text-right text-gray-600 dark:text-copy whitespace-nowrap">
                                        {parseNumeric(row.size_sqft) > 0 ? `${parseNumeric(row.size_sqft).toLocaleString()} kp` : 'N/A'}
                                    </td>
                                    <td className="p-3.5 text-center text-gray-700 dark:text-copy whitespace-nowrap font-medium">
                                        {row.no_of_bedroom !== 'N/A' && row.no_of_bedroom !== null ? `${row.no_of_bedroom}` : '-'}
                                    </td>
                                    <td className="p-3.5 text-center text-gray-700 dark:text-copy whitespace-nowrap font-medium">
                                        {row.no_of_bathroom !== 'N/A' && row.no_of_bathroom !== null ? `${row.no_of_bathroom}` : '-'}
                                    </td>
                                    <td className="p-3.5 whitespace-nowrap">
                                        {row.furnishing && row.furnishing !== 'N/A' ? (
                                            <span className="px-2 py-0.5 bg-slate-100 dark:bg-raised text-slate-700 dark:text-copy rounded text-[10px] uppercase font-bold tracking-wide border border-slate-200 dark:border-line">
                                                {row.furnishing}
                                            </span>
                                        ) : (
                                            <span className="text-gray-400 dark:text-muted">-</span>
                                        )}
                                    </td>
                                    <td className="p-3.5 whitespace-nowrap text-gray-600 dark:text-copy text-xs">{row.state || '-'}</td>
                                    <td className="p-3.5 whitespace-nowrap text-gray-600 dark:text-copy text-xs">{row.district || '-'}</td>
                                    {hasStrata && <td className="p-3.5 whitespace-nowrap text-gray-500 dark:text-muted text-xs">{row.strata || '-'}</td>}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination & Footer */}
                {data.length > 0 && !loading && !error && (
                    <div className="bg-slate-50 dark:bg-subtle border-t border-gray-200 dark:border-line p-3.5 sm:px-6 flex flex-col sm:flex-row justify-between items-center gap-3">

                        <div className="text-xs text-slate-600 dark:text-copy font-medium">
                            Menunjukkan <strong className="text-slate-900 dark:text-ink">{sortedData.length === 0 ? 0 : startIndex + 1}</strong> hingga{' '}
                            <strong className="text-slate-900 dark:text-ink">{Math.min(endIndex, sortedData.length)}</strong> daripada{' '}
                            <strong className="text-slate-900 dark:text-ink">{sortedData.length.toLocaleString()}</strong> entri
                            {searchTerm && filteredData.length < data.length && (
                                <span className="text-slate-400 dark:text-muted ml-1">
                                    (ditapis daripada {data.length.toLocaleString()} jumlah rekod)
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handlePrevPage}
                                disabled={currentPage === 1}
                                className="p-1.5 rounded-lg border border-gray-300 dark:border-line bg-white dark:bg-panel text-gray-700 dark:text-copy hover:bg-gray-100 dark:hover:bg-raised disabled:opacity-40 disabled:hover:bg-white dark:disabled:hover:bg-panel transition-colors cursor-pointer disabled:cursor-not-allowed shadow-2xs"
                                title="Halaman Sebelumnya"
                            >
                                <ChevronLeft size={16} />
                            </button>
                            <span className="text-xs font-semibold text-slate-700 dark:text-copy px-2">
                                Halaman {currentPage} / {totalPages}
                            </span>
                            <button
                                type="button"
                                onClick={handleNextPage}
                                disabled={currentPage === totalPages}
                                className="p-1.5 rounded-lg border border-gray-300 dark:border-line bg-white dark:bg-panel text-gray-700 dark:text-copy hover:bg-gray-100 dark:hover:bg-raised disabled:opacity-40 disabled:hover:bg-white dark:disabled:hover:bg-panel transition-colors cursor-pointer disabled:cursor-not-allowed shadow-2xs"
                                title="Halaman Seterusnya"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>

                    </div>
                )}
            </div>

        </div>
    </div>
  );
}
