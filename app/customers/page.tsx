"use client";
import React, { useEffect, useMemo, useState } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import Sidebar from '@/components/Sidebar';
import CustomerDetailModal from '@/components/CustomerDetailModal';
import { formatCurrency, numericShort, toPeriodKey, formatPeriodLabel, isDisplayCustomerName } from '@/lib/utils';
import { Search, Users, ClipboardList, ChevronDown, ChevronRight } from 'lucide-react';

const normalizeText = (v: unknown) =>
  String(v || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const isSubsequence = (needle: string, haystack: string) => {
  if (!needle) return true;
  let j = 0;
  for (let i = 0; i < haystack.length && j < needle.length; i++) {
    if (haystack[i] === needle[j]) j++;
  }
  return j === needle.length;
};

const fuzzyMatch = (query: string, ...candidates: string[]) => {
  const q = normalizeText(query);
  if (!q) return true;
  const qTokens = q.split(' ').filter(Boolean);
  return candidates.some((raw) => {
    const c = normalizeText(raw);
    if (!c) return false;
    if (c.includes(q)) return true;
    if (qTokens.every((t) => c.includes(t))) return true;
    return isSubsequence(q.replace(/\s+/g, ''), c.replace(/\s+/g, ''));
  });
};

export default function CustomersPage() {
  const { data, loading, error, retry, mode, setMode, filterPk, setFilterPk, periods } = useDashboardData();
  const [activeTab, setActiveTab] = useState<'list' | 'task'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(12);
  const [pageInput, setPageInput] = useState('1');
  const [selectedSale, setSelectedSale] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [expandedTeams, setExpandedTeams] = useState<Record<string, boolean>>({ 'Customer Service': true, 'Business Development': true });

  const isAssigned = (item: any) => {
    const byLine = String(item.ComputedLine || '').trim().length > 0;
    const bySale = String(item.Main_Sale_Name || item.SO_Sale_Name || '').trim().length > 0;
    return byLine || bySale;
  };

  const filteredData = useMemo(() => {
    let result = data;
    if (mode !== 'all' && filterPk !== 'all') {
      result = result.filter(d => toPeriodKey(Number(d.order_date), mode as any) === filterPk);
    }
    if (searchTerm.trim() !== '') {
      result = result.filter(d => {
        return fuzzyMatch(
          searchTerm,
          String(d.organization_name || ''),
          String(d.organization_id || ''),
          String(d.Main_Sale_Name || d.SO_Sale_Name || '')
        );
      });
    }
    return result;
  }, [data, mode, filterPk, searchTerm]);

  const searchSuggestions = useMemo(() => {
    const q = searchTerm.trim();
    if (!q) return [];
    const map = new Map<string, number>();
    data.forEach((d) => {
      const org = String(d.organization_name || '').trim();
      if (!org) return;
      if (fuzzyMatch(q, org)) {
        map.set(org, (map.get(org) || 0) + Number(d.total || 0));
      }
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name);
  }, [data, searchTerm]);

  const { totalCalc, assignedCalc, unassignedCalc, custArr } = useMemo(() => {
    const custMap = new Map();
    const orgAssignedMap = new Map<string, boolean>();
    filteredData.forEach(item => {
      const org = item.organization_name || 'Unknown';
      if (!isDisplayCustomerName(org)) return;
      const currentAssigned = isAssigned(item);
      orgAssignedMap.set(org, (orgAssignedMap.get(org) || false) || currentAssigned);
      if (!custMap.has(org)) {
        custMap.set(org, { ...item, totalAgg: 0, orderSet: new Set<number>(), skuSet: new Set() });
      }
      const state = custMap.get(org);
      state.totalAgg += Number(item.total || 0);
      if (item.order_id) state.orderSet.add(item.order_id);
      if (item.part_number) state.skuSet.add(item.part_number);
    });
    const rows = Array.from(custMap.values()).sort((a, b) => b.totalAgg - a.totalAgg);
    const totalCustomers = orgAssignedMap.size;
    const assigned = Array.from(orgAssignedMap.values()).filter(Boolean).length;
    return { totalCalc: totalCustomers, assignedCalc: assigned, unassignedCalc: totalCustomers - assigned, custArr: rows };
  }, [filteredData]);

  // Task tab: group sales by team
  const taskData = useMemo(() => {
    const saleMap: Record<string, { team: string; custs: Set<string>; rev: number }> = {};
    data.forEach(r => {
      const sale = (r.Main_Sale_Name || r.SO_Sale_Name || '').trim();
      if (!sale) return;
      const team = (r.Main_Team || r.SO_Team || 'Khác').trim();
      if (!saleMap[sale]) saleMap[sale] = { team, custs: new Set(), rev: 0 };
      saleMap[sale].custs.add(r.organization_name || '');
      saleMap[sale].rev += Number(r.total || 0);
    });

    const teamMap: Record<string, { sale: string; custCount: number; rev: number }[]> = {};
    Object.entries(saleMap).forEach(([sale, v]) => {
      if (!teamMap[v.team]) teamMap[v.team] = [];
      teamMap[v.team].push({ sale, custCount: v.custs.size, rev: v.rev });
    });
    Object.values(teamMap).forEach(arr => arr.sort((a, b) => b.rev - a.rev));
    return teamMap;
  }, [data]);

  // Customers of selected sale person
  const saleCustomers = useMemo(() => {
    if (!selectedSale) return [];
    const custMap = new Map<string, { org: string; rev: number; ordSet: Set<number> }>();
    data.forEach(r => {
      const sale = (r.Main_Sale_Name || r.SO_Sale_Name || '').trim();
      if (sale !== selectedSale) return;
      const org = r.organization_name || 'Unknown';
      if (!isDisplayCustomerName(org)) return;
      if (!custMap.has(org)) custMap.set(org, { org, rev: 0, ordSet: new Set<number>() });
      const s = custMap.get(org)!;
      s.rev += Number(r.total || 0);
      if (r.order_id) s.ordSet.add(r.order_id);
    });
    return Array.from(custMap.values()).sort((a, b) => b.rev - a.rev);
  }, [data, selectedSale]);

  useEffect(() => {
    const computeRowsPerPage = () => {
      const reservedHeight = 520;
      const rowHeight = 46;
      const available = Math.max(window.innerHeight - reservedHeight, rowHeight * 5);
      const rows = Math.floor(available / rowHeight);
      setRowsPerPage(Math.min(30, Math.max(5, rows)));
    };
    computeRowsPerPage();
    window.addEventListener('resize', computeRowsPerPage);
    return () => window.removeEventListener('resize', computeRowsPerPage);
  }, []);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, mode, filterPk]);

  const totalPages = Math.max(1, Math.ceil(custArr.length / rowsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pageStart = (safeCurrentPage - 1) * rowsPerPage;
  const pagedCustomers = custArr.slice(pageStart, pageStart + rowsPerPage);

  useEffect(() => { setPageInput(String(safeCurrentPage)); }, [safeCurrentPage]);

  const jumpToPage = () => {
    const n = Number(pageInput);
    if (!Number.isFinite(n)) return;
    setCurrentPage(Math.max(1, Math.min(totalPages, Math.floor(n))));
  };

  const pageList = useMemo(() => {
    const maxButtons = 7;
    if (totalPages <= maxButtons) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const start = Math.max(1, safeCurrentPage - 3);
    const end = Math.min(totalPages, start + maxButtons - 1);
    const normalizedStart = Math.max(1, end - maxButtons + 1);
    return Array.from({ length: end - normalizedStart + 1 }, (_, i) => normalizedStart + i);
  }, [safeCurrentPage, totalPages]);

  const teamIcons: Record<string, string> = {
    'Customer Service': '🤝',
    'Business Development': '🏢',
    'Retention': '🔄',
    'Khác': '👤',
  };
  const teamColors: Record<string, string> = {
    'Customer Service': 'text-amber-600',
    'Business Development': 'text-orange-600',
    'Retention': 'text-blue-600',
    'Khác': 'text-gray-600',
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[#f1f5f9] text-slate-500 font-medium">Đang tải biểu đồ...</div>;
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f1f5f9] p-6">
        <div className="bg-white border border-red-100 text-center rounded-2xl p-6 shadow-sm">
          <p className="text-red-500 font-semibold mb-2">Không tải được dữ liệu</p>
          <p className="text-sm text-slate-500 mb-4">{error}</p>
          <button onClick={retry} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">Thử lại</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="content w-full overflow-y-auto">
        <header className="bg-white rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between shadow-[0_4px_24px_rgba(15,23,42,0.04)] border border-slate-100 mb-8 gap-4 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-purple-50 to-pink-50 rounded-full blur-3xl opacity-50 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none"></div>
          <div className="flex items-center gap-5 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/30 group-hover:scale-105 transition-transform duration-300">
              <Users className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight mb-1">Quản Lý Khách Hàng</h1>
              <p className="text-sm font-medium text-slate-500">Danh sách khách hàng, bộ lọc Cohort và nhiệm vụ năm 2026</p>
            </div>
          </div>
        </header>

        <section className="page-section">
          <div className="bg-white rounded-2xl p-0 overflow-hidden mb-6 shadow-[0_4px_16px_rgba(15,23,42,0.03)] border border-slate-100">

            {/* Top Row: tabs + stats */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-gray-100 px-6 py-4 gap-4">
              <div className="flex gap-1">
                <button
                  onClick={() => setActiveTab('list')}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeTab === 'list' ? 'text-blue-600 bg-blue-50' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 10h16M4 14h16M4 18h16"></path></svg>
                  Danh Sách KH
                </button>
                <button
                  onClick={() => setActiveTab('task')}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeTab === 'task' ? 'text-blue-600 bg-blue-50' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}
                >
                  <ClipboardList className="w-4 h-4" />
                  Nhiệm Vụ
                </button>
              </div>
              <div className="text-sm font-medium text-gray-600">
                KH có phụ trách: <span className="text-green-600 font-bold">{assignedCalc}</span> &nbsp;&nbsp;&nbsp; KH chưa có phụ trách: <span className="text-red-500 font-bold">{unassignedCalc}</span>
              </div>
            </div>

            {/* ===== DANH SÁCH KH TAB ===== */}
            {activeTab === 'list' && (
              <>
                {/* Filters */}
                <div className="flex flex-wrap items-center gap-6 px-6 py-4">
                  <div className="flex bg-gray-100 rounded-md p-1">
                    <button onClick={() => setMode('month')} className={`px-4 py-1.5 text-sm font-medium rounded-md text-gray-600 transition-colors ${mode==='month'?'bg-white shadow-sm text-blue-600':'hover:bg-white'}`}>Tháng</button>
                    <button onClick={() => setMode('quarter')} className={`px-4 py-1.5 text-sm font-medium rounded-md text-gray-600 transition-colors ${mode==='quarter'?'bg-white shadow-sm text-blue-600':'hover:bg-white'}`}>Quý</button>
                    <button onClick={() => setMode('year')} className={`px-4 py-1.5 text-sm font-medium rounded-md text-gray-600 transition-colors ${mode==='year'?'bg-white shadow-sm text-blue-600':'hover:bg-white'}`}>Năm</button>
                    <button onClick={() => setMode('all')} className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${mode==='all'?'bg-blue-600 text-white shadow-sm':'text-gray-600 hover:bg-white'}`}>Tổng</button>
                  </div>
                  {mode !== 'all' && (
                    <select value={filterPk} onChange={e => setFilterPk(e.target.value)} className="bg-white border border-gray-200 text-gray-700 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2 outline-none font-medium shadow-sm cursor-pointer">
                      <option value="all">Toàn thời gian</option>
                      {periods.map(p => <option key={p} value={p}>{formatPeriodLabel(p, mode as any)}</option>)}
                    </select>
                  )}
                </div>

                {/* Search and Pages */}
                <div className="flex flex-wrap items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50 gap-4">
                  <div className="relative w-full max-w-sm">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400"><Search className="w-4 h-4" /></span>
                    <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                      list="customer-search-suggestions"
                      className="w-full pl-10 pr-4 py-2 text-sm border border-gray-200 bg-white rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                      placeholder="Tìm kiếm khách hàng..." />
                    <datalist id="customer-search-suggestions">
                      {searchSuggestions.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                  <div className="text-sm text-gray-500">Tổng: <strong className="text-gray-900">{totalCalc}</strong> khách hàng</div>
                  <div className="text-sm text-gray-500">Trang <strong className="text-gray-900">{safeCurrentPage}</strong> / {totalPages}</div>
                </div>

                {/* Table */}
                <div className="table-responsive w-full overflow-x-auto">
                  <table className="w-full text-sm text-left align-middle whitespace-nowrap">
                    <thead className="bg-white border-b border-gray-100 text-gray-500 font-medium">
                      <tr>
                        <th className="px-6 py-4 font-medium w-12 text-center">#</th>
                        <th className="px-6 py-4 font-medium w-24">ID</th>
                        <th className="px-6 py-4 font-medium">Tên Khách Hàng</th>
                        <th className="px-6 py-4 font-medium text-right cursor-pointer hover:text-gray-700">Doanh Thu ▼</th>
                        <th className="px-6 py-4 font-medium text-center">Đơn</th>
                        <th className="px-6 py-4 font-medium text-center">SKUs</th>
                        <th className="px-6 py-4 font-medium text-center">Phụ Trách</th>
                        <th className="px-6 py-4 font-medium text-center">Tiến độ Nhiệm vụ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedCustomers.map((item, i) => {
                        const saleName = item.Main_Sale_Name || item.SO_Sale_Name || '';
                        return (
                          <tr key={i} className="hover:bg-gray-50 border-b border-gray-50 last:border-0">
                            <td className="px-6 py-4 text-center text-gray-500">{pageStart + i + 1}</td>
                            <td className="px-6 py-4 text-gray-700">{item.organization_id || ''}</td>
                            <td className="px-6 py-4 font-medium text-gray-900">
                              <button
                                type="button"
                                className="hover:text-blue-600 hover:underline underline-offset-2"
                                onClick={() => setSelectedCustomer(String(item.organization_name || 'Unknown'))}
                              >
                                {item.organization_name || 'Unknown'}
                              </button>
                            </td>
                            <td className="px-6 py-4 text-right text-blue-600 font-medium">{numericShort(item.totalAgg)}</td>
                            <td className="px-6 py-4 text-center text-gray-600">{item.orderSet.size}</td>
                            <td className="px-6 py-4 text-center text-gray-600">{item.skuSet.size}</td>
                            <td className="px-6 py-4 text-center">
                              {saleName ? <span className="inline-block bg-blue-50 text-blue-600 text-xs px-2 py-1 rounded border border-blue-100">{saleName}</span> : null}
                            </td>
                            <td className="px-6 py-4 text-center text-red-500 font-medium whitespace-nowrap">
                              0<br/><span className="text-xs text-red-400">(0/22)</span>
                            </td>
                          </tr>
                        );
                      })}
                      {custArr.length === 0 && (
                        <tr><td colSpan={8} className="px-6 py-10 text-center text-slate-500">Không có dữ liệu phù hợp với bộ lọc hiện tại.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {custArr.length > 0 && (
                  <div className="flex items-center justify-center gap-2 px-6 py-4 border-t border-gray-100 bg-gray-50/40">
                    <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={safeCurrentPage === 1}
                      className="px-3 py-1.5 text-sm rounded-md border border-gray-200 bg-white text-gray-600 disabled:opacity-40">Trước</button>
                    {pageList.map(page => (
                      <button key={page} onClick={() => setCurrentPage(page)}
                        className={`px-3 py-1.5 text-sm rounded-md border ${page === safeCurrentPage ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'}`}>
                        {page}
                      </button>
                    ))}
                    <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={safeCurrentPage === totalPages}
                      className="px-3 py-1.5 text-sm rounded-md border border-gray-200 bg-white text-gray-600 disabled:opacity-40">Sau</button>
                    <div className="flex items-center gap-2 ml-3">
                      <span className="text-xs text-gray-500">Tới trang</span>
                      <input type="number" min={1} max={totalPages} value={pageInput}
                        onChange={e => setPageInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') jumpToPage(); }}
                        className="w-20 px-2 py-1.5 text-sm border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-blue-500" />
                      <button onClick={jumpToPage} className="px-3 py-1.5 text-sm rounded-md border border-gray-200 bg-white text-gray-700 hover:bg-gray-100">Đi</button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ===== NHIỆM VỤ TAB ===== */}
            {activeTab === 'task' && (
              <div className="px-6 py-5 flex flex-col gap-4">
                {/* Team groups */}
                {Object.entries(taskData).map(([team, members]) => {
                  const isOpen = expandedTeams[team] !== false;
                  const totalCusts = members.reduce((s, m) => s + m.custCount, 0);
                  return (
                    <div key={team} className="border border-gray-100 rounded-xl overflow-hidden shadow-sm">
                      <button
                        onClick={() => setExpandedTeams(prev => ({ ...prev, [team]: !isOpen }))}
                        className="w-full flex items-center justify-between px-5 py-3 bg-gray-50/80 hover:bg-gray-100/60 transition-colors"
                      >
                        <div className="flex items-center gap-2 text-sm font-bold">
                          <span>{teamIcons[team] || '👤'}</span>
                          <span className={teamColors[team] || 'text-gray-700'}>{team}</span>
                          <span className="font-normal text-gray-500 ml-1">({members.length} nhân viên) — {totalCusts} NV/KH</span>
                        </div>
                        {isOpen ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                      </button>
                      {isOpen && (
                        <div className="px-5 py-3 flex flex-wrap gap-2">
                          {members.map(m => (
                            <button
                              key={m.sale}
                              onClick={() => setSelectedSale(selectedSale === m.sale ? null : m.sale)}
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all ${
                                selectedSale === m.sale
                                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                  : 'bg-white text-gray-700 border-gray-200 hover:border-blue-300 hover:text-blue-600'
                              }`}
                            >
                              <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold shrink-0">
                                {m.sale.charAt(0).toUpperCase()}
                              </span>
                              {m.sale}
                              <span className={`text-xs px-1.5 py-0.5 rounded-full ${selectedSale === m.sale ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-500'}`}>
                                {m.custCount} KH
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Task progress section */}
                <div className="border border-gray-100 rounded-xl overflow-hidden shadow-sm">
                  <div className="px-5 py-3 bg-gray-50/80 flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-green-600" />
                    <span className="font-bold text-sm text-gray-800">Chọn Nhiệm Vụ</span>
                    {selectedSale && <span className="text-xs text-gray-500 ml-1">— {selectedSale}</span>}
                  </div>
                  <div className="px-5 py-6 text-center text-gray-400 text-sm">
                    {selectedSale
                      ? <span className="text-gray-600">Hiện chưa có dữ liệu nhiệm vụ cho <strong>{selectedSale}</strong>.</span>
                      : 'Chọn nhân viên để xem nhiệm vụ tương ứng'
                    }
                  </div>
                </div>

                {/* Customer list of selected sale */}
                <div className="border border-gray-100 rounded-xl overflow-hidden shadow-sm">
                  <div className="px-5 py-3 bg-gray-50/80 flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600" />
                    <span className="font-bold text-sm text-gray-800">Danh Sách Khách Hàng</span>
                    {selectedSale && <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full border border-blue-100 ml-1">{saleCustomers.length} KH</span>}
                  </div>
                  {!selectedSale ? (
                    <div className="px-5 py-10 text-center text-gray-400 text-sm flex flex-col items-center gap-2">
                      <Users className="w-10 h-10 text-gray-200" />
                      Chọn nhân viên để xem danh sách khách hàng
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 font-medium text-xs">
                          <tr>
                            <th className="px-5 py-3 w-10 text-center">#</th>
                            <th className="px-5 py-3">Tên Khách Hàng</th>
                            <th className="px-5 py-3 text-right">Doanh Thu</th>
                            <th className="px-5 py-3 text-center">Đơn Hàng</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {saleCustomers.map((c, idx) => (
                            <tr key={c.org} className="hover:bg-gray-50 transition-colors">
                              <td className="px-5 py-3 text-center text-gray-400 font-bold">{idx + 1}</td>
                              <td className="px-5 py-3 font-medium text-gray-800 max-w-[400px] truncate" title={c.org}>{c.org}</td>
                              <td className="px-5 py-3 text-right font-bold text-blue-600">{numericShort(c.rev)}</td>
                              <td className="px-5 py-3 text-center text-gray-600">{c.ordSet.size}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>
        </section>
      </main>
      <CustomerDetailModal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        customerName={selectedCustomer}
        sourceData={filteredData as any}
        mode={mode as any}
      />
    </div>
  );
}
