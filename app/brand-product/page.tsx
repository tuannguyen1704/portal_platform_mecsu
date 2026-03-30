"use client";
import React, { useEffect, useMemo, useState } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import Sidebar from '@/components/Sidebar';
import { Chart, Doughnut } from 'react-chartjs-2';
import { numericShortVi, formatPeriodLabel, toPeriodKey, isDisplayCustomerName } from '@/lib/utils';
import ExpandableChartCard from '@/components/ExpandableChartCard';
import CustomerDetailModal from '@/components/CustomerDetailModal';
import { Briefcase } from 'lucide-react';
import { palette, commonOptions } from '@/components/Charts';

/** Format chung B / M / K cho mọi cột số trong bảng */
function fmtNum(value: number): string {
  const v = Number(value);
  if (!Number.isFinite(v)) return '0';
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${(v / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return Math.round(v).toString();
}

/** Alias cho cột doanh thu — dùng cùng format */
const fmtRev = fmtNum;

/** Đồng bộ tông indigo với Tổng quan / Sản phẩm */
const barColumnColor = '#6366f1';
const barColumnHover = '#4f46e5';
const cumLineStroke = '#0d9488';

const SALE_PAGE_SIZE = 10;
const CUSTOMER_PAGE_SIZE = 10;

function buildPageItems(totalPages: number, currentPage: number) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  if (currentPage <= 4) return [1, 2, 3, 4, 5, '...', totalPages];
  if (currentPage >= totalPages - 3) return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
}

const GrowthPill = ({ val, lbl }: { val: number, lbl: string }) => {
  let inner = '0%', cls = 'bg-slate-100 text-slate-500';
  if(val > 0) { inner = `▲ ${val.toFixed(1)}%`; cls = 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100'; }
  else if(val < 0) { inner = `▼ ${Math.abs(val).toFixed(1)}%`; cls = 'bg-red-50 text-red-600 ring-1 ring-red-100'; }
  return (
    <div className="text-right">
      <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${cls}`}>{inner}</span>
      <div className="text-[11px] text-slate-400 mt-1.5">So với {lbl}</div>
    </div>
  );
};

export default function BrandProductPage() {
  const { data, loading, error, retry, mode, setMode, filterPk, setFilterPk, periods } = useDashboardData();
  const [filterBrand, setFilterBrand] = useState('all');
  const [filterTarget, setFilterTarget] = useState('all');
  const [salePage, setSalePage] = useState(1);
  const [customerPage, setCustomerPage] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  
  const getPlatformName = (typeId: any) => {
    if(typeId == 1) return 'MSG_Enterprise';
    if(typeId == 2) return 'E-Commerce';
    if(typeId == 3) return 'Varin_Dealer';
    if(typeId == 4) return 'Type_4';
    return 'Khác';
  };

  const { brands, platforms, teams, sales } = useMemo(() => {
    const bSet = new Set<string>(); const pSet = new Set<string>(); 
    const tSet = new Set<string>(); const sSet = new Set<string>();
    data.forEach(r => {
      if(r.brand_name) bSet.add(r.brand_name.trim());
      const plat = getPlatformName(r.order_system_type);
      if(plat !== 'Khác') pSet.add(plat);
      if(r.Main_Sale_Name || r.SO_Sale_Name) sSet.add((r.Main_Sale_Name || r.SO_Sale_Name).trim());
      if(r.Sale_Team) tSet.add((r.Sale_Team || 'Khác').trim());
    });
    return {
      brands: Array.from(bSet).filter(Boolean).sort(),
      platforms: Array.from(pSet).filter(Boolean).sort(),
      teams: Array.from(tSet).filter(Boolean).sort(),
      sales: Array.from(sSet).filter(Boolean).sort()
    };
  }, [data]);

  const filtered = useMemo(() => {
    let res = data;
    if(filterBrand !== 'all') res = res.filter(r => r.brand_name === filterBrand);
    if(filterTarget !== 'all') {
      const [type, val] = filterTarget.split(':');
      if(type === 'plat') res = res.filter(r => getPlatformName(r.order_system_type) === val);
      else if(type === 'team') res = res.filter(r => (r.Sale_Team || 'Khác').trim() === val);
      else if(type === 'sale') res = res.filter(r => (r.Main_Sale_Name || r.SO_Sale_Name || '').trim() === val);
    }
    return res;
  }, [data, filterBrand, filterTarget]);

  const allPks = useMemo(() => {
    const set = new Set<string>();
    filtered.forEach(r => {
      if (r.order_date) set.add(toPeriodKey(Number(r.order_date), mode));
    });
    return Array.from(set).sort().reverse();
  }, [filtered, mode]);

  // charts: luôn toàn thời gian — không bị giới hạn bởi filterPk
  const charts = useMemo(() => {
    const pData: Record<string, {rev:number, ord:Set<any>, sku:Set<any>, cust:Set<any>}> = {};
    allPks.forEach(p => pData[p] = {rev:0, ord:new Set(), sku:new Set(), cust:new Set()});

    filtered.forEach(r => {
      const pk = toPeriodKey(Number(r.order_date)||Date.now(), mode);
      const cid = r.customer_id || r.organization_id || r.organization_name;
      if(pData[pk]) {
        pData[pk].rev += Number(r.total||0);
        if(r.order_id) pData[pk].ord.add(r.order_id);
        if(r.part_number) pData[pk].sku.add(r.part_number);
        if(cid) pData[pk].cust.add(cid);
      }
    });

    const chartPeriods = [...allPks].reverse();
    let sumR=0, sumO=0, sumS=0, sumC=0;
    return {
      labels: chartPeriods.map(p => formatPeriodLabel(p, mode)),
      revBars: chartPeriods.map(p => pData[p].rev),
      ordBars: chartPeriods.map(p => pData[p].ord.size),
      skuBars: chartPeriods.map(p => pData[p].sku.size),
      custBars: chartPeriods.map(p => pData[p].cust.size),
      revLines: chartPeriods.map(p => sumR+=pData[p].rev),
      ordLines: chartPeriods.map(p => sumO+=pData[p].ord.size),
      skuLines: chartPeriods.map(p => sumS+=pData[p].sku.size),
      custLines: chartPeriods.map(p => sumC+=pData[p].cust.size),
    };
  }, [filtered, allPks, mode]);

  // kpis + activeDateLabel: theo filterPk (kỳ được chọn)
  const { kpis, activeDateLabel } = useMemo(() => {
    const currPk = filterPk === 'all' ? (allPks[allPks.length - 1] || '') : filterPk;
    const prevPk = allPks.indexOf(currPk) > 0 ? allPks[allPks.indexOf(currPk)-1] : '';

    let currRev=0, prevRev=0;
    const currOrd=new Set(), prevOrd=new Set();
    const currSku=new Set(), prevSku=new Set();
    const currCust=new Set(), prevCust=new Set();
    const currNew=new Set(), prevNew=new Set();

    filtered.forEach(r => {
      const pk = toPeriodKey(Number(r.order_date)||Date.now(), mode);
      const cid = r.customer_id || r.organization_id || r.organization_name;

      if(pk === currPk || pk === prevPk) {
        const isCurr = pk === currPk;
        const revT = Number(r.total||0);
        if(isCurr) currRev+=revT; else prevRev+=revT;
        if(r.order_id) { if(isCurr) currOrd.add(r.order_id); else prevOrd.add(r.order_id); }
        if(r.part_number) { if(isCurr) currSku.add(r.part_number); else prevSku.add(r.part_number); }
        if(cid) {
          if(isCurr) currCust.add(cid); else prevCust.add(cid);
          const firstDate = Number(r.FirstOrderDate);
          if (Number.isFinite(firstDate) && firstDate > 0) {
            const firstPk = toPeriodKey(firstDate, mode);
            if(firstPk === pk) { if(isCurr) currNew.add(cid); else prevNew.add(cid); }
          }
        }
      }
    });

    const calcG = (c:number,p:number) => {
      if(filterPk==='all') return {grow:0, lbl:''};
      return { grow: p ? ((c-p)/p)*100 : 0, lbl: prevPk ? formatPeriodLabel(prevPk, mode) : 'kỳ trước' };
    };

    return {
      activeDateLabel: currPk ? formatPeriodLabel(currPk, mode) : '',
      kpis: {
        rev: { val: currRev, ...calcG(currRev, prevRev) },
        ord: { val: currOrd.size, ...calcG(currOrd.size, prevOrd.size) },
        sku: { val: currSku.size, ...calcG(currSku.size, prevSku.size) },
        cust: { val: currCust.size, ...calcG(currCust.size, prevCust.size) },
        newCust: { val: currNew.size, ...calcG(currNew.size, prevNew.size) }
      },
    };
  }, [filtered, allPks, filterPk, mode]);

  const mixScales = {
    x: { grid: { display: false }, ticks: { color: '#64748b', font: { size: 11, weight: 600 as const } }, border: { display: false } },
    y: {
      type: 'linear' as const,
      display: true,
      position: 'left' as const,
      grid: { color: 'rgba(148,163,184,0.12)', lineWidth: 1 },
      border: { display: false },
      ticks: { color: barColumnColor, font: { size: 11, weight: 600 as const } },
    },
    y1: {
      type: 'linear' as const,
      display: true,
      position: 'right' as const,
      grid: { drawOnChartArea: false },
      border: { display: false },
      ticks: { color: cumLineStroke, font: { size: 11, weight: 600 as const } },
    },
  };

  const mixChartOptions = {
    ...commonOptions,
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index' as const, intersect: false },
    scales: mixScales,
    plugins: {
      ...commonOptions.plugins,
      legend: {
        display: true,
        position: 'bottom' as const,
        align: 'center' as const,
        reverse: true,
        labels: {
          usePointStyle: true,
          padding: 14,
          boxWidth: 10,
          boxHeight: 10,
          font: { weight: 600 as const, size: 12, family: 'Inter' } as any,
          color: '#64748b',
        },
      },
    },
  };

  /** Trục doanh thu + tích lũy (cùng đơn vị tiền): hiển thị gọn như KPI (3.8B, 1.2M, …) */
  const mixScalesRevenue = {
    ...mixScales,
    y: {
      ...mixScales.y,
      ticks: {
        ...mixScales.y.ticks,
        maxTicksLimit: 6,
        callback: (v: string | number) => numericShortVi(Number(v)),
      },
    },
    y1: {
      ...mixScales.y1,
      ticks: {
        ...mixScales.y1.ticks,
        maxTicksLimit: 6,
        callback: (v: string | number) => numericShortVi(Number(v)),
      },
    },
  };

  const mixChartOptionsRevenue = {
    ...mixChartOptions,
    scales: mixScalesRevenue,
    plugins: {
      ...mixChartOptions.plugins,
      tooltip: {
        ...commonOptions.plugins?.tooltip,
        callbacks: {
          label: (ctx: { dataset?: { label?: string }; parsed?: { y?: number | null } }) => {
            const label = ctx.dataset?.label ? `${ctx.dataset.label}: ` : '';
            const y = ctx.parsed?.y;
            return `${label}${y != null ? numericShortVi(Number(y)) : ''}`;
          },
        },
      },
    },
  };

  const buildMix = (lbl: string, barDat: number[], lineDat: number[]) => ({
    labels: charts.labels,
    datasets: [
      {
        type: 'line' as const,
        label: 'Tích lũy',
        data: lineDat,
        borderColor: cumLineStroke,
        backgroundColor: 'transparent',
        borderWidth: 2.5,
        tension: 0.35,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: '#ffffff',
        pointBorderColor: '#0f766e',
        pointBorderWidth: 2,
        yAxisID: 'y1',
        order: 1,
      },
      {
        type: 'bar' as const,
        label: lbl,
        data: barDat,
        backgroundColor: barColumnColor,
        hoverBackgroundColor: barColumnHover,
        borderRadius: 8,
        borderSkipped: false as const,
        borderColor: 'rgba(255,255,255,0.25)',
        borderWidth: 1,
        maxBarThickness: 52,
        barPercentage: 0.72,
        categoryPercentage: 0.78,
        yAxisID: 'y',
        order: 2,
      },
    ],
  });

  const saleRankRows = useMemo(() => {
    const scoped = filterPk === 'all'
      ? filtered
      : filtered.filter(r => toPeriodKey(Number(r.order_date) || Date.now(), mode) === filterPk);

    const map: Record<string, { rev: number; ords: Set<any>; custs: Set<string> }> = {};
    let total = 0;
    scoped.forEach(r => {
      const sale = (r.Main_Sale_Name || r.SO_Sale_Name || 'Chưa gán').trim();
      if (!map[sale]) map[sale] = { rev: 0, ords: new Set(), custs: new Set() };
      const v = Number(r.total || 0);
      map[sale].rev += v;
      total += v;
      if (r.order_id) map[sale].ords.add(r.order_id);
      if (r.organization_name) map[sale].custs.add(r.organization_name);
    });

    return {
      rows: Object.keys(map)
        .map(sale => ({ sale, rev: map[sale].rev, ordCount: map[sale].ords.size, custCount: map[sale].custs.size }))
        .filter((row) => row.rev > 0)
        .sort((a, b) => b.rev - a.rev),
      total
    };
  }, [filtered, filterPk, mode]);

  const customerScopedData = useMemo(() => {
    return filterPk === 'all'
      ? filtered
      : filtered.filter(r => toPeriodKey(Number(r.order_date) || Date.now(), mode) === filterPk);
  }, [filtered, filterPk, mode]);

  const customerRows = useMemo(() => {
    const scoped = customerScopedData;

    const map: Record<string, { rev: number; ords: Set<any>; skus: Set<any> }> = {};
    scoped.forEach(r => {
      const org = (r.organization_name || 'Unknown').trim();
      if (!map[org]) map[org] = { rev: 0, ords: new Set(), skus: new Set() };
      map[org].rev += Number(r.total || 0);
      if (r.order_id) map[org].ords.add(r.order_id);
      if (r.part_number) map[org].skus.add(r.part_number);
    });

    return Object.keys(map)
      .map(org => ({ org, rev: map[org].rev, ordCount: map[org].ords.size, skuCount: map[org].skus.size }))
      .filter((row) => isDisplayCustomerName(row.org))
      .filter((row) => row.rev > 0)
      .sort((a, b) => b.rev - a.rev);
  }, [customerScopedData]);

  const saleTotalPages = Math.max(1, Math.ceil(saleRankRows.rows.length / SALE_PAGE_SIZE));
  const customerTotalPages = Math.max(1, Math.ceil(customerRows.length / CUSTOMER_PAGE_SIZE));

  useEffect(() => {
    setSalePage(1);
    setCustomerPage(1);
  }, [filterBrand, filterTarget, filterPk, mode]);

  useEffect(() => {
    if (salePage > saleTotalPages) setSalePage(saleTotalPages);
  }, [salePage, saleTotalPages]);

  useEffect(() => {
    if (customerPage > customerTotalPages) setCustomerPage(customerTotalPages);
  }, [customerPage, customerTotalPages]);

  const pagedSaleRows = useMemo(() => {
    const start = (salePage - 1) * SALE_PAGE_SIZE;
    return saleRankRows.rows.slice(start, start + SALE_PAGE_SIZE);
  }, [saleRankRows.rows, salePage]);

  const pagedCustomerRows = useMemo(() => {
    const start = (customerPage - 1) * CUSTOMER_PAGE_SIZE;
    return customerRows.slice(start, start + CUSTOMER_PAGE_SIZE);
  }, [customerRows, customerPage]);

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 font-medium">Đang tải báo cáo Brand...</div>;
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white border border-slate-100/80 text-center rounded-2xl p-8 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
          <p className="text-red-600 font-semibold mb-2">Không tải được dữ liệu</p>
          <p className="text-sm text-slate-500 mb-5">{error}</p>
          <button onClick={retry} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/20">Thử lại</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="bg-slate-50 p-4 md:p-6 flex flex-col gap-6 w-full flex-1 min-w-0">
        <div className="sticky top-0 z-30 bg-white/95 supports-[backdrop-filter]:bg-white/85 backdrop-blur rounded-2xl shadow-[0_2px_10px_rgba(15,23,42,0.04)] px-6 py-5 border border-slate-100/80 flex flex-wrap items-center justify-between gap-5">
          {/* Title */}
          <div className="flex items-center gap-4 shrink-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-[0_8px_24px_rgba(79,70,229,0.25)]">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-black text-slate-800 tracking-tight leading-tight">Báo Cáo Sản Phẩm Theo Brand</h1>
              <p className="text-xs text-slate-400 uppercase tracking-wider mt-1">Doanh thu, khách hàng và hiệu suất theo thương hiệu</p>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center flex-wrap gap-3">
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Brand</span>
            <select value={filterBrand} onChange={e=>setFilterBrand(e.target.value)} className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white outline-none w-40 focus:ring-2 focus:ring-blue-500/20 focus:border-indigo-300 hover:bg-slate-50/80 transition-colors">
              <option value="all">Tất cả Brand</option>
              {brands.map(b => <option key={b} value={b}>{b}</option>)}
            </select>

            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Thời gian</span>
            <div className="flex bg-slate-100/80 p-1 rounded-xl border border-slate-100/80">
              <button
                onClick={() => {
                  setMode('month');
                  const latestMonthPk = filtered
                    .map((d) => (d.order_date ? toPeriodKey(Number(d.order_date), 'month') : ''))
                    .filter(Boolean)
                    .sort()
                    .reverse()[0];
                  setFilterPk(latestMonthPk || 'all');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${mode==='month'?'bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-indigo-600':'text-slate-500 hover:bg-white/80 hover:text-slate-800'}`}
              >
                Tháng
              </button>
              <button
                onClick={() => {
                  setMode('quarter');
                  const latestQuarterPk = filtered
                    .map((d) => (d.order_date ? toPeriodKey(Number(d.order_date), 'quarter') : ''))
                    .filter(Boolean)
                    .sort()
                    .reverse()[0];
                  setFilterPk(latestQuarterPk || 'all');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${mode==='quarter'?'bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-indigo-600':'text-slate-500 hover:bg-white/80 hover:text-slate-800'}`}
              >
                Quý
              </button>
              <button
                onClick={() => {
                  setMode('year');
                  const latestYearPk = filtered
                    .map((d) => (d.order_date ? toPeriodKey(Number(d.order_date), 'year') : ''))
                    .filter(Boolean)
                    .sort()
                    .reverse()[0];
                  setFilterPk(latestYearPk || 'all');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${mode==='year'?'bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-indigo-600':'text-slate-500 hover:bg-white/80 hover:text-slate-800'}`}
              >
                Năm
              </button>
            </div>
            <button
              type="button"
              onClick={() => setFilterPk('all')}
              className={`px-3 py-1.5 text-xs rounded-lg font-semibold border transition-colors ${filterPk === 'all' ? 'bg-white border-indigo-300 text-indigo-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)]' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              Toàn thời gian
            </button>

            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Chọn</span>
            <select value={filterPk} onChange={e=>setFilterPk(e.target.value)} className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-indigo-300 min-w-[140px] hover:bg-slate-50/80 transition-colors">
              {[...allPks].reverse().map(pk => <option key={pk} value={pk}>{formatPeriodLabel(pk, mode)}</option>)}
            </select>

            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Đối tượng</span>
            <select value={filterTarget} onChange={e=>setFilterTarget(e.target.value)} className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-indigo-300 min-w-[160px] hover:bg-slate-50/80 transition-colors">
              <option value="all">Tất cả</option>
              <optgroup label="Nền Tảng">{platforms.map(p=><option key={p} value={`plat:${p}`}>{p}</option>)}</optgroup>
              <optgroup label="Team">{teams.map(t=><option key={t} value={`team:${t}`}>{t}</option>)}</optgroup>
              <optgroup label="Sale Person">{sales.map(s=><option key={s} value={`sale:${s}`}>{s}</option>)}</optgroup>
            </select>
          </div>
        </div>

        {/* KPI cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl border border-slate-100/80 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <div className="flex justify-between items-start mb-3"><div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Tổng Doanh Thu</div><GrowthPill val={kpis.rev.grow} lbl={kpis.rev.lbl} /></div>
            <div className="text-2xl font-black text-slate-800 tracking-tight">{numericShortVi(kpis.rev.val)}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100/80 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <div className="flex justify-between items-start mb-3"><div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Tổng Khách Hàng</div><GrowthPill val={kpis.cust.grow} lbl={kpis.cust.lbl} /></div>
            <div className="text-2xl font-black text-slate-800 tracking-tight">{kpis.cust.val.toLocaleString()}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100/80 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <div className="flex justify-between items-start mb-3"><div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Tổng Đơn Hàng</div><GrowthPill val={kpis.ord.grow} lbl={kpis.ord.lbl} /></div>
            <div className="text-2xl font-black text-slate-800 tracking-tight">{kpis.ord.val.toLocaleString()}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100/80 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <div className="flex justify-between items-start mb-3"><div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Tổng SKUs</div><GrowthPill val={kpis.sku.grow} lbl={kpis.sku.lbl} /></div>
            <div className="text-2xl font-black text-slate-800 tracking-tight">{kpis.sku.val.toLocaleString()}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100/80 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <div className="flex justify-between items-start mb-3"><div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">KH Mới</div><GrowthPill val={kpis.newCust.grow} lbl={kpis.newCust.lbl} /></div>
            <div className="text-2xl font-black text-slate-800 tracking-tight">{kpis.newCust.val.toLocaleString()}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          <ExpandableChartCard
            title="Doanh Thu Theo Thời Gian"
            height="min(48vh, 480px)"
            className="min-h-[400px]"
          >
            <div className="h-full w-full min-h-[340px]">
              <Chart
                type="bar"
                data={buildMix('Doanh thu', charts.revBars, charts.revLines)}
                options={mixChartOptionsRevenue}
              />
            </div>
          </ExpandableChartCard>
          <ExpandableChartCard
            title="Đơn Hàng Theo Thời Gian"
            height="min(48vh, 480px)"
            className="min-h-[400px]"
          >
            <div className="h-full w-full min-h-[340px]">
              <Chart
                type="bar"
                data={buildMix('Đơn hàng', charts.ordBars, charts.ordLines)}
                options={mixChartOptions}
              />
            </div>
          </ExpandableChartCard>
          <ExpandableChartCard
            title="Khách Hàng Theo Thời Gian"
            height="min(48vh, 480px)"
            className="min-h-[400px]"
          >
            <div className="h-full w-full min-h-[340px]">
              <Chart
                type="bar"
                data={buildMix('Khách hàng', charts.custBars, charts.custLines)}
                options={mixChartOptions}
              />
            </div>
          </ExpandableChartCard>
          <ExpandableChartCard title="SKUs Theo Thời Gian" height="min(48vh, 480px)" className="min-h-[400px]">
            <div className="h-full w-full min-h-[340px]">
              <Chart
                type="bar"
                data={buildMix('SKUs', charts.skuBars, charts.skuLines)}
                options={mixChartOptions}
              />
            </div>
          </ExpandableChartCard>
        </div>

        {/* Sale Person Ranking + Pie — like old dashboard */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-2">
          {/* Ranking table */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100/80 shadow-[0_2px_10px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100/80 bg-slate-50/80">
              <h3 className="font-bold text-slate-800 text-base tracking-tight">Xếp Hạng Doanh Thu Theo Sale Person</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3 w-10 text-center">#</th>
                    <th className="px-5 py-3">Sale Person</th>
                    <th className="px-5 py-3 text-right">Doanh Thu</th>
                    <th className="px-5 py-3 text-center">Đơn Hàng</th>
                    <th className="px-5 py-3 text-center">Khách Hàng</th>
                    <th className="px-5 py-3 text-center">Tỉ Lệ DT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {pagedSaleRows.map((r, idx) => {
                    const pct = saleRankRows.total > 0 ? (r.rev / saleRankRows.total * 100) : 0;
                    return (
                      <tr key={r.sale} className="hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-3 text-center font-bold text-blue-600">{(salePage - 1) * SALE_PAGE_SIZE + idx + 1}</td>
                        <td className="px-5 py-3 font-medium text-gray-800">{r.sale}</td>
                        <td className="px-5 py-3 text-right font-bold text-gray-800">{fmtRev(r.rev)}</td>
                        <td className="px-5 py-3 text-center text-gray-600">{fmtNum(r.ordCount)}</td>
                        <td className="px-5 py-3 text-center text-gray-600">{fmtNum(r.custCount)}</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                              <div className="bg-indigo-500 h-1.5 rounded-full" style={{ width: `${pct.toFixed(1)}%` }} />
                            </div>
                            <span className="text-xs font-bold text-gray-600 w-10 text-right">{pct.toFixed(1)}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {saleRankRows.rows.length === 0 && (
                    <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-400">Không có dữ liệu.</td></tr>
                  )}
                  <tr className="bg-slate-50 font-bold border-t border-slate-200">
                    <td />
                    <td className="px-5 py-3 text-gray-700 uppercase text-xs">TỔNG</td>
                    <td className="px-5 py-3 text-right text-gray-800">{fmtRev(saleRankRows.total)}</td>
                    <td className="px-5 py-3 text-center text-gray-700">{fmtNum(saleRankRows.rows.reduce((s,r)=>s+r.ordCount,0))}</td>
                    <td />
                    <td className="px-5 py-3 text-center text-green-700 font-bold">100%</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-gray-500">
                Trang {salePage}/{saleTotalPages}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  onClick={() => setSalePage((p) => Math.max(1, p - 1))}
                  disabled={salePage === 1}
                  className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
                >
                  Trước
                </button>
                {buildPageItems(saleTotalPages, salePage).map((item, idx) =>
                  item === '...' ? (
                    <span key={`sale-ellipsis-${idx}`} className="px-1 text-xs text-gray-400">...</span>
                  ) : (
                    <button
                      key={`sale-page-${item}`}
                      onClick={() => setSalePage(item as number)}
                      className={`min-w-7 px-2.5 py-1 text-xs rounded-lg border ${salePage === item ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-200 hover:bg-slate-50'}`}
                    >
                      {item}
                    </button>
                  )
                )}
                <button
                  onClick={() => setSalePage((p) => Math.min(saleTotalPages, p + 1))}
                  disabled={salePage === saleTotalPages}
                  className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
                >
                  Sau
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">Đi đến:</span>
                <select
                  value={salePage}
                  onChange={(e) => setSalePage(Number(e.target.value))}
                  className="border border-slate-200 rounded-lg px-2.5 py-1 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {Array.from({ length: saleTotalPages }, (_, i) => i + 1).map((p) => (
                    <option key={`sale-go-${p}`} value={p}>Trang {p}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Pie chart */}
          <ExpandableChartCard title="Tỉ Lệ Doanh Thu Sale Person" height="min(42vh, 420px)" className="min-h-[280px]">
            <div className="flex flex-col h-full w-full min-h-[260px]">
              <div className="flex-1 min-h-0 relative w-full">
                {(() => {
                  const sliceRows = saleRankRows.rows.slice(0, 8);
                  const total = sliceRows.reduce((s, r) => s + r.rev, 0);
                  return (
                    <Doughnut
                      data={{
                        labels: sliceRows.map((r) => r.sale),
                        datasets: [
                          {
                            data: sliceRows.map((r) => r.rev),
                            backgroundColor: palette.slice(0, 8),
                            borderWidth: 2,
                            borderColor: '#ffffff',
                            hoverOffset: 4,
                          },
                        ],
                      }}
                      options={{
                        ...commonOptions,
                        maintainAspectRatio: false,
                        cutout: '62%',
                        layout: { padding: { top: 4, bottom: 4, left: 4, right: 4 } },
                        scales: { x: { display: false }, y: { display: false } },
                        plugins: {
                          ...commonOptions.plugins,
                          tooltip: {
                            ...commonOptions.plugins?.tooltip,
                            callbacks: {
                              label: (ctx: any) => {
                                const val = Number(ctx.parsed ?? 0);
                                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                                return ` ${fmtRev(val)}  (${pct}%)`;
                              },
                            },
                          },
                          legend: {
                            display: true,
                            position: 'bottom',
                            align: 'center',
                            labels: {
                              usePointStyle: true,
                              padding: 10,
                              boxWidth: 8,
                              boxHeight: 8,
                              font: { size: 11, weight: 500, family: 'Inter' } as any,
                              color: '#64748b',
                              generateLabels: (chart: any) => {
                                const ds = chart.data.datasets[0];
                                const tot = (ds.data as number[]).reduce((s: number, v: number) => s + v, 0);
                                return (chart.data.labels as string[]).map((label: string, i: number) => {
                                  const val = Number((ds.data as number[])[i] ?? 0);
                                  const pct = tot > 0 ? ((val / tot) * 100).toFixed(1) : '0.0';
                                  return {
                                    text: `${label}  ${pct}%`,
                                    fillStyle: (ds.backgroundColor as string[])[i],
                                    strokeStyle: '#fff',
                                    lineWidth: 1,
                                    pointStyle: 'circle' as const,
                                    hidden: false,
                                    index: i,
                                    datasetIndex: 0,
                                  };
                                });
                              },
                            },
                          },
                        },
                      }}
                    />
                  );
                })()}
              </div>
            </div>
          </ExpandableChartCard>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100/80 shadow-[0_2px_10px_rgba(15,23,42,0.04)] overflow-hidden mt-1 mb-2 w-full">
          <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-black text-slate-900 text-lg leading-tight">📋 Danh Sách Khách Hàng Đã Mua</h3>
              <p className="text-xs text-slate-500 mt-1">Danh sách khách hàng theo bộ lọc hiện tại</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-indigo-700 text-xs font-bold">
              {customerRows.length} KH
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[720px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3 w-10 text-center">#</th>
                  <th className="px-5 py-3">Khách Hàng</th>
                  <th className="px-5 py-3 text-right">Doanh Thu</th>
                  <th className="px-5 py-3 text-center">Đơn Hàng</th>
                  <th className="px-5 py-3 text-center">SKUs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {pagedCustomerRows.map((r, idx) => (
                  <tr key={`${r.org}-${idx}`} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3 text-center text-gray-500">{(customerPage - 1) * CUSTOMER_PAGE_SIZE + idx + 1}</td>
                    <td className="px-5 py-3 font-medium text-gray-800 max-w-[min(100vw,28rem)]">
                      <button
                        type="button"
                        className="text-left w-full hover:text-indigo-600 hover:underline underline-offset-2 rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
                        onClick={() => setSelectedCustomer(r.org)}
                      >
                        {r.org}
                      </button>
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-gray-800">{fmtRev(r.rev)}</td>
                    <td className="px-5 py-3 text-center text-gray-600">{fmtNum(r.ordCount)}</td>
                    <td className="px-5 py-3 text-center text-gray-600">{fmtNum(r.skuCount)}</td>
                  </tr>
                ))}
                {customerRows.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-8 text-center text-gray-400">Không có dữ liệu.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-gray-500">
              Trang {customerPage}/{customerTotalPages}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <button
                onClick={() => setCustomerPage((p) => Math.max(1, p - 1))}
                disabled={customerPage === 1}
                className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
              >
                Trước
              </button>
              {buildPageItems(customerTotalPages, customerPage).map((item, idx) =>
                item === '...' ? (
                  <span key={`cust-ellipsis-${idx}`} className="px-1 text-xs text-gray-400">...</span>
                ) : (
                  <button
                    key={`cust-page-${item}`}
                    onClick={() => setCustomerPage(item as number)}
                    className={`min-w-7 px-2.5 py-1 text-xs rounded-lg border ${customerPage === item ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-200 hover:bg-slate-50'}`}
                  >
                    {item}
                  </button>
                )
              )}
              <button
                onClick={() => setCustomerPage((p) => Math.min(customerTotalPages, p + 1))}
                disabled={customerPage === customerTotalPages}
                className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
              >
                Sau
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">Đi đến:</span>
              <select
                value={customerPage}
                onChange={(e) => setCustomerPage(Number(e.target.value))}
                className="border border-slate-200 rounded-lg px-2.5 py-1 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {Array.from({ length: customerTotalPages }, (_, i) => i + 1).map((p) => (
                  <option key={`cust-go-${p}`} value={p}>Trang {p}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </main>
      <CustomerDetailModal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        customerName={selectedCustomer}
        sourceData={filtered as any}
        mode={mode as any}
      />
    </div>
  );
}
