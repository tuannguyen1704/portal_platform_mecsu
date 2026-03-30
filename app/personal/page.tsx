"use client";
import React, { useEffect, useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import Sidebar from '@/components/Sidebar';
import ExpandableChartCard from '@/components/ExpandableChartCard';
import CustomerDetailModal from '@/components/CustomerDetailModal';
import CohortDrilldownModal, { type CohortMetricType } from '@/components/CohortDrilldownModal';
import { UserSquare, User, DollarSign, ShoppingCart, Users } from 'lucide-react';
import { Chart, Bar } from 'react-chartjs-2';
import { commonOptions } from '@/components/Charts';
import { numericShort, numericShortVi, toPeriodKey, formatPeriodLabel, isDisplayCustomerName } from '@/lib/utils';
import { Search } from 'lucide-react';

const barColumnColor = '#6366f1';
const barColumnHover = '#4f46e5';

// The icons object is updated to use Lucide icons
const icons = {
  nrr: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>,
  or: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>,
  cr: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function isSubsequence(query: string, target: string): boolean {
  if (!query) return true;
  let q = 0;
  for (let i = 0; i < target.length && q < query.length; i += 1) {
    if (target[i] === query[q]) q += 1;
  }
  return q === query.length;
}

function fuzzyMatch(query: string, text: string): boolean {
  const q = normalizeText(query);
  if (!q) return true;
  const t = normalizeText(text);
  return t.includes(q) || isSubsequence(q, t);
}

function CohortTable({
  data,
  type,
  onCellClick,
}: {
  data: any[];
  type: 'NRR' | 'OR' | 'CR';
  onCellClick?: (cohortPk: string, tIndex: number) => void;
}) {
  const cohorts = useMemo(() => {
    const custCohorts: Record<string, string> = {};
    data.forEach(r => {
      const org = r.organization_name;
      if(!org) return;
      const firstDate = Number(r.FirstOrderDate || r.order_date);
      const d = Number.isFinite(firstDate) && firstDate > 0 ? new Date(firstDate) : new Date();
      const mKey = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      if(!custCohorts[org] || mKey < custCohorts[org]) custCohorts[org] = mKey;
    });

    const stats: Record<string, any> = {};
    data.forEach(r => {
      const org = r.organization_name;
      if(!org) return;
      const c = custCohorts[org];
      const d = r.order_date ? new Date(Number(r.order_date)) : new Date();
      const mKey = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;

      const [cY, cM] = c.split('-').map(Number);
      const [oY, oM] = mKey.split('-').map(Number);
      const tDiff = (oY - cY) * 12 + (oM - cM);

      if(!stats[c]) stats[c] = { revT0: 0, ordT0Set: new Set(), custT0: new Set(), T: {} };
      if(tDiff === 0) {
        stats[c].revT0 += Number(r.total||0);
        if (r.order_id) stats[c].ordT0Set.add(r.order_id);
        stats[c].custT0.add(org);
      }
      if(!stats[c].T[tDiff]) stats[c].T[tDiff] = { rev:0, ordSet: new Set(), cust: new Set() };
      stats[c].T[tDiff].rev += Number(r.total||0);
      if (r.order_id) stats[c].T[tDiff].ordSet.add(r.order_id);
      stats[c].T[tDiff].cust.add(org);
    });

    const sorted = Object.keys(stats).sort().slice(-12);
    const avgValues: number[] = [];
    sorted.forEach((c) => {
      const s = stats[c];
      const baseR = s.revT0;
      const baseC = s.custT0.size;
      for (let i = 1; i <= 11; i += 1) {
        const t = s.T[i];
        if (!t) continue;
        if (type === 'NRR' && baseR > 0) avgValues.push((t.rev / baseR) * 100);
        if ((type === 'OR' || type === 'CR') && baseC > 0) avgValues.push((t.cust.size / baseC) * 100);
      }
    });
    const avg = avgValues.length ? Math.round(avgValues.reduce((a, b) => a + b, 0) / avgValues.length) : 0;
    return { sorted, stats, avg };
  }, [data]);

  return (
    <div className="bg-white rounded-xl shadow-sm p-6 mb-6 flex-shrink-0 overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between mb-4 gap-4">
          <h4 className="font-bold text-gray-800 flex items-center gap-2 text-sm sm:text-base">
              <span className="text-emerald-600 bg-emerald-50 p-1 rounded-md">
                {type === 'NRR' ? icons.nrr : type === 'OR' ? icons.or : icons.cr}
              </span>
              {type === 'NRR'
                ? `NET REVENUE RETENTION (NRR) ~ AVG: ${cohorts.avg}%`
                : type === 'OR'
                ? `ORDER RETENTION (OR) ~ AVG: ${cohorts.avg}%`
                : `CUSTOMER RETENTION (CR) ~ AVG: ${cohorts.avg}%`}
          </h4>
          <span className="text-xs border border-emerald-100 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md font-medium whitespace-nowrap">
            {type === 'NRR' ? '% Doanh thu so với T0' : type === 'OR' ? '% KH có đơn so với T0' : '% KH quay lại'}
          </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-center border-collapse min-w-[700px]">
          <thead>
            <tr className="text-gray-900 border-b border-gray-100">
              <td className="text-left font-bold pb-3 w-24">Cohort</td>
              <td className="font-bold pb-3 w-28">{type === 'NRR' ? 'DT (T0)' : 'KH (T0)'}</td>
              {Array.from({length: 12}).map((_, i) => <td key={i} className="pb-3 w-12 text-gray-400">T+{i}</td>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {cohorts.sorted.map(c => {
              const s = cohorts.stats[c];
              const baseR = s.revT0, baseC = s.custT0.size;
              const displayBase = type==='NRR'?numericShort(baseR):`${baseC} KH`;
              const [cY, cM] = c.split('-').map(Number);
              
              return (
                <tr key={c}>
                  <td className="text-left font-medium text-gray-800 py-3 whitespace-nowrap">Th{cM}/{cY}</td>
                  <td className="font-medium text-gray-500 whitespace-nowrap">{displayBase}</td>
                  {Array.from({length: 12}).map((_, i) => {
                    let pct = 0;
                    if(s.T[i]) {
                      if(type==='NRR'&&baseR>0) pct = Math.round((s.T[i].rev/baseR)*100);
                      if(type==='OR'&&baseC>0) pct = Math.round((s.T[i].cust.size/baseC)*100);
                      if(type==='CR'&&baseC>0) pct = i===0?100:Math.round((s.T[i].cust.size/baseC)*100);
                    }
                    if(i===0 && (type==='NRR'||type==='OR')) pct = 100;
                    
                    const now = new Date();
                    const valid = (cY*12+cM+i) <= (now.getFullYear()*12+now.getMonth()+1);
                    
                    let bg = 'bg-transparent text-gray-200';
                    let txt = '0%';
                    if(valid) {
                      txt = pct + '%';
                      if(type==='NRR') bg = pct>=100?'bg-emerald-500 text-white':pct>=70?'bg-emerald-400 text-white':pct>=50?'bg-orange-400 text-white':pct>0?'bg-red-600 text-white':'bg-red-700 text-white';
                      else if(type==='OR') bg = pct>=100?'bg-[#1e3a8a] text-white':pct>=70?'bg-[#1d4ed8] text-white':pct>=50?'bg-[#60a5fa] text-white':pct>0?'bg-green-100 text-green-800':'bg-gray-100 text-gray-400';
                      else bg = pct>=100?'bg-[#1e3a8a] text-white':pct>=70?'bg-[#2563eb] text-white':pct>=50?'bg-[#2dd4bf] text-white':pct>0?'bg-green-100 text-green-800':'bg-gray-100 text-gray-400';
                    }

                    return (
                      <td key={i} className="p-[2px]">
                        <button
                          type="button"
                          disabled={!valid || !onCellClick}
                          onClick={() => valid && onCellClick?.(c, i)}
                          className={`mx-auto w-10 sm:w-12 h-8 flex items-center justify-center rounded-sm font-medium transition-transform hover:scale-105 active:scale-95 disabled:hover:scale-100 disabled:cursor-not-allowed disabled:opacity-60 ${bg}`}
                        >
                          {txt}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function PersonalPage() {
  const { data, loading, error, retry, mode, setMode, filterPk, setFilterPk, periods } = useDashboardData();
  const [seller, setSeller] = useState<string>('Ms Vi Le');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [cohortDrilldown, setCohortDrilldown] = useState<{
    cohortPk: string;
    tIndex: number;
    metricType: CohortMetricType;
  } | null>(null);

  const allSellers = useMemo(() => {
    const s = new Set<string>();
    data.forEach(d => {
      const sn = d.Main_Sale_Name || d.SO_Sale_Name;
      if(sn) s.add(sn);
    });
    return Array.from(s).sort();
  }, [data]);

  useEffect(() => { if(!allSellers.includes(seller) && allSellers.length > 0) setSeller(allSellers[0]); }, [allSellers]);

  const sellerData = useMemo(
    () => data.filter(d => (d.SO_Sale_Name === seller || d.Main_Sale_Name === seller)),
    [data, seller]
  );

  const filtered = useMemo(() => {
    if (filterPk === 'all') return sellerData;
    return sellerData.filter(d => toPeriodKey(Number(d.order_date) || Date.now(), mode) === filterPk);
  }, [sellerData, filterPk, mode]);



  const activePeriod = filterPk !== 'all' ? filterPk : (periods[0] || '');
  const prevPeriod = periods[periods.indexOf(activePeriod)+1] || '';

  const { curr, prev, totalCustCount } = useMemo(() => {
    const pData: Record<string, any> = {};
    const tCusts = new Set();
    sellerData.forEach(r => {
      const pk = toPeriodKey(Number(r.order_date)||Date.now(), mode);
      if(!pData[pk]) pData[pk] = { rev:0, ordSet:new Set(), cust:new Set(), sku:new Set() };
      pData[pk].rev += Number(r.total||0);
      if (r.order_id) pData[pk].ordSet.add(r.order_id);
      if(r.organization_name) { pData[pk].cust.add(r.organization_name); tCusts.add(r.organization_name); }
      if(r.part_number) pData[pk].sku.add(r.part_number);
    });
    return {
      curr: pData[activePeriod] || {rev:0, ordSet:new Set(), cust:new Set(), sku:new Set()},
      prev: pData[prevPeriod] || {rev:0, ordSet:new Set(), cust:new Set(), sku:new Set()},
      totalCustCount: tCusts.size
    };
  }, [sellerData, mode, activePeriod, prevPeriod]);

  const calcGrow = (c: number, p: number) => {
    if(p === 0) return c > 0 ? '+100%' : '0%';
    const g = ((c - p)/p*100).toFixed(1);
    return Number(g) >= 0 ? `+${g}%` : `${g}%`;
  };

  /** So sánh với kỳ liền trước trong báo cáo — nhãn theo độ chi tiết thời gian */
  const comparisonLabel = mode === 'year' ? 'YoY' : mode === 'quarter' ? 'QoQ' : 'MoM';

  const growTone = (s: string) =>
    s.startsWith('-') ? 'text-red-500' : s === '0%' ? 'text-gray-500' : 'text-green-600';

  const chartData = useMemo(() => {
    const chartPks = periods.slice(0, 12).reverse();
    const labelMode = mode === 'all' ? 'month' : mode;
    const revenueByPeriod: number[] = [];
    chartPks.forEach((pk) => {
      let r = 0;
      sellerData.forEach((d) => {
        if (toPeriodKey(Number(d.order_date) || Date.now(), mode) === pk) r += Number(d.total || 0);
      });
      revenueByPeriod.push(r);
    });
    return {
      labels: chartPks.map((pk) => formatPeriodLabel(pk, labelMode as 'month' | 'quarter' | 'year')),
      datasets: [
        {
          label: 'Doanh thu',
          data: revenueByPeriod,
          backgroundColor: barColumnColor,
          hoverBackgroundColor: barColumnHover,
          borderRadius: 8,
          borderSkipped: false as const,
          borderColor: 'rgba(255,255,255,0.25)' as const,
          borderWidth: 1,
          maxBarThickness: 52,
          barPercentage: 0.72,
          categoryPercentage: 0.78,
        },
      ],
    };
  }, [sellerData, periods, mode]);

  const personalRevenueChartOptions = useMemo(
    () => ({
      ...commonOptions,
      maintainAspectRatio: false,
      layout: { padding: { top: 8, left: 4, right: 8, bottom: 4 } },
      interaction: { mode: 'index' as const, intersect: false },
      plugins: {
        ...commonOptions.plugins,
        legend: {
          display: true,
          position: 'bottom' as const,
          align: 'center' as const,
          labels: {
            usePointStyle: true,
            padding: 14,
            boxWidth: 10,
            boxHeight: 10,
            font: { weight: 600 as const, size: 12, family: 'Inter' } as any,
            color: '#64748b',
          },
        },
        tooltip: {
          ...commonOptions.plugins?.tooltip,
          callbacks: {
            label: (ctx: { parsed?: { y?: number | null } }) => {
              const y = ctx.parsed?.y;
              return y != null ? `Doanh thu: ${numericShortVi(Number(y))}` : '';
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: { color: '#64748b', font: { size: 11, weight: 600 as const }, maxRotation: 0 },
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(148,163,184,0.12)', lineWidth: 1 },
          border: { display: false },
          ticks: {
            color: barColumnColor,
            font: { size: 11, weight: 600 as const },
            maxTicksLimit: 6,
            callback: (v: string | number) => numericShortVi(Number(v)),
          },
        },
      },
    }),
    []
  );

  const tableRows = useMemo(() => {
    const sts: Record<string, any> = {};
    filtered.forEach(r => {
      const org = r.organization_name || 'Unknown';
      if(!sts[org]) sts[org] = { rev:0, ordSet:new Set(), skus:new Set(), org_id:r.organization_id||'' };
      sts[org].rev += Number(r.total||0);
      if (r.order_id) sts[org].ordSet.add(r.order_id);
      if(r.part_number) sts[org].skus.add(r.part_number);
    });
    let rows = Object.keys(sts)
      .filter((name) => isDisplayCustomerName(name))
      .sort((a,b)=>sts[b].rev - sts[a].rev);
    if (searchTerm.trim()) {
      rows = rows.filter((o) => {
        const orgName = o || '';
        const orgId = String(sts[o].org_id || '');
        return fuzzyMatch(searchTerm, orgName) || fuzzyMatch(searchTerm, orgId);
      });
    }
    return rows.map(o => ({ org: o, ...sts[o] }));
  }, [filtered, searchTerm]);

  let yearPart = '-', shortLabel = '-';
  if(activePeriod) {
    if(mode==='year') { yearPart=activePeriod; shortLabel='Cả năm'; }
    else if(mode==='quarter') { const [y,q] = activePeriod.split('-Q'); yearPart=y; shortLabel='Quý '+q; }
    else { const [y,m] = activePeriod.split('-'); yearPart=y; shortLabel='Tháng '+parseInt(m); }
  }

  const inactive = totalCustCount - curr.cust.size;

  const gRev = calcGrow(curr.rev, prev.rev);
  const gOrd = calcGrow(curr.ordSet.size, prev.ordSet.size);
  const gCust = calcGrow(curr.cust.size, prev.cust.size);
  const gSku = calcGrow(curr.sku.size, prev.sku.size);

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[#f1f5f9] text-slate-500 font-medium">Đang tải báo cáo cá nhân...</div>;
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
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="bg-slate-50 p-6 flex flex-col gap-6 flex-1 min-w-0">
        
        {/* Header */}
        <header className="bg-[#1e293b] text-white rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between shadow-xl gap-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-slate-700/50 to-slate-800/10 rounded-full blur-3xl opacity-50 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none"></div>
          <div className="flex items-center gap-5 relative z-10 w-full md:w-auto">
            <div className="w-14 h-14 min-w-[56px] rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform duration-300">
              <UserSquare className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight mb-1">Personal Dashboard</h1>
              <p className="text-sm font-medium text-slate-400">Báo cáo hiệu suất kinh doanh cá nhân</p>
            </div>
          </div>
        </header>

        <div className="sticky top-0 z-30 bg-white/95 supports-[backdrop-filter]:bg-white/80 backdrop-blur border border-slate-200 rounded-xl px-4 py-3 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="w-full lg:w-auto lg:min-w-[360px]">
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-600 whitespace-nowrap font-semibold">Chọn CS:</span>
                <div className="relative flex-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
                    <Search className="w-4 h-4" />
                  </span>
                  <select
                    value={seller}
                    onChange={(e) => setSeller(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400/40 appearance-none"
                  >
                    {allSellers.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 pointer-events-none">▾</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end lg:self-auto">
              <span className="text-sm text-slate-500">Thời gian:</span>
              <select value={filterPk} onChange={e=>setFilterPk(e.target.value)} className="border border-slate-300 rounded-md px-3 py-2 text-sm bg-white text-slate-800">
                <option value="all">Mới nhất hiện tại</option>
                {periods.map(p => <option key={p} value={p}>{formatPeriodLabel(p, mode as any)}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Profile */}
        <div className="bg-emerald-500 text-white rounded-xl p-6 flex flex-wrap items-center justify-between shadow-md gap-4">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center shadow-inner">
              <User className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">{seller}</h2>
              <p className="text-emerald-100">{seller.toLowerCase().replace(/\s+/g, '.')}@mecsu.vn</p>
            </div>
          </div>
          <div className="flex gap-8 text-right">
            <div><p className="text-emerald-100 text-sm">Kỳ báo cáo</p><p className="text-3xl font-bold">{yearPart}</p></div>
            <div><p className="text-emerald-100 text-sm">Thời gian</p><p className="text-3xl font-bold">{shortLabel}</p></div>
          </div>
        </div>

        {/* KPIs */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-lg text-gray-800">KPI Cá Nhân</h3>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="border border-gray-100 rounded-xl p-4 relative hover:shadow-md transition-shadow">
               <div className="text-gray-500 text-xs font-medium mb-1">Doanh Thu {shortLabel}</div>
               <div className="text-2xl font-bold text-green-600 mb-2">{curr.rev>=1000000 ? (curr.rev/1000000).toFixed(0)+' Tr' : numericShort(curr.rev)}</div>
               <div className="text-xs text-gray-500">
                 <span className="font-semibold text-gray-700">{comparisonLabel}</span>{' '}
                 <span className={`font-semibold ${growTone(gRev)}`}>{gRev}</span>
               </div>
            </div>
            <div className="border border-gray-100 rounded-xl p-4 relative hover:shadow-md transition-shadow">
               <div className="text-gray-500 text-xs font-medium mb-1">Tổng Đơn {shortLabel}</div>
               <div className="text-2xl font-bold text-blue-600 mb-2">{curr.ordSet.size}</div>
               <div className="text-xs text-gray-500">
                 <span className="font-semibold text-gray-700">{comparisonLabel}</span>{' '}
                 <span className={`font-semibold ${growTone(gOrd)}`}>{gOrd}</span>
               </div>
            </div>
            <div className="border border-gray-100 rounded-xl p-4 relative hover:shadow-md transition-shadow">
               <div className="text-gray-500 text-xs font-medium mb-1">KH Mua Hàng {shortLabel}</div>
               <div className="text-2xl font-bold text-purple-600 mb-2">{curr.cust.size}</div>
               <div className="text-xs text-gray-500">
                 <span className="font-semibold text-gray-700">{comparisonLabel}</span>{' '}
                 <span className={`font-semibold ${growTone(gCust)}`}>{gCust}</span>
               </div>
            </div>
            <div className="border border-gray-100 rounded-xl p-4 relative hover:shadow-md transition-shadow">
               <div className="text-gray-500 text-xs font-medium mb-1">Tổng SKU {shortLabel}</div>
               <div className="text-2xl font-bold text-orange-500 mb-2">{curr.sku.size}</div>
               <div className="text-xs text-gray-500">
                 <span className="font-semibold text-gray-700">{comparisonLabel}</span>{' '}
                 <span className={`font-semibold ${growTone(gSku)}`}>{gSku}</span>
               </div>
            </div>
            <div className="border border-gray-100 rounded-xl p-4 relative hover:shadow-md transition-shadow">
               <div className="text-gray-500 text-xs font-medium mb-1">Tổng KH Quản Lý</div>
               <div className="text-2xl font-bold text-gray-800 mb-2">{totalCustCount}</div>
            </div>
            <div className="border border-gray-100 rounded-xl p-4 relative hover:shadow-md transition-shadow">
               <div className="text-gray-500 text-xs font-medium mb-1">KH Chưa Tương Tác</div>
               <div className="text-2xl font-bold text-red-500 mb-2">{inactive}</div>
            </div>
            <div className="border border-gray-100 rounded-xl p-4 relative hover:shadow-md transition-shadow">
               <div className="text-gray-500 text-xs font-medium mb-1">Nhiệm Vụ Cần Làm</div>
               <div className="text-2xl font-bold text-orange-500 mb-2">{inactive}</div>
            </div>
            <div className="border border-gray-100 rounded-xl p-4 relative hover:shadow-md transition-shadow">
               <div className="text-gray-500 text-xs font-medium mb-1">NV Hoàn Thành</div>
               <div className="text-2xl font-bold text-green-500 mb-2">{curr.cust.size}</div>
            </div>
          </div>
        </div>

        {/* Chart — đồng bộ tông indigo / layout với Tổng quan */}
        <div className="mb-4">
          <ExpandableChartCard
            title="Biểu Đồ Doanh Thu Cá Nhân"
            subtitle={`Dữ liệu theo kỳ đã chọn (${shortLabel})`}
            height="min(48vh, 480px)"
            className="shadow-sm min-h-[400px]"
          >
            <div className="h-full w-full min-h-[340px]">
              <Bar data={chartData} options={personalRevenueChartOptions as any} />
            </div>
          </ExpandableChartCard>
        </div>

        {/* Customer Table - move up for better visibility across zoom levels */}
        <div className="bg-white rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.03)] border border-slate-100 overflow-hidden mb-6">
           <div className="p-6 border-b border-gray-100 flex flex-wrap items-center justify-between gap-4 bg-slate-50/40">
             <div className="flex items-center gap-3">
               <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg></div>
               <div>
                  <h3 className="font-bold text-gray-800">Danh Sách Khách Hàng</h3>
                  <p className="text-sm text-gray-500">Danh sách khách hàng theo bộ lọc hiện tại</p>
               </div>
             </div>
             <div className="relative">
               <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400"><Search className="w-4 h-4"/></span>
               <input type="text" value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} className="pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500" placeholder="Tìm kiếm KH..." />
             </div>
           </div>
           <div className="overflow-x-auto">
             <table className="w-full text-sm text-left align-middle whitespace-nowrap">
               <thead className="bg-white border-b border-gray-100 text-gray-500 font-medium">
                 <tr><th className="px-6 py-4 text-center">#</th><th className="px-6 py-4">Mã KH</th><th className="px-6 py-4">Tên Khách Hàng</th><th className="px-6 py-4 text-right">Doanh Thu</th><th className="px-6 py-4 text-center">Đơn</th><th className="px-6 py-4 text-center">SKU</th><th className="px-6 py-4 text-center">Giao dịch</th><th className="px-6 py-4 text-center">Tiến độ</th></tr>
               </thead>
               <tbody>
                {tableRows.map((tr, i) => (
                   <tr key={tr.org} className="hover:bg-gray-50 border-b border-gray-100 last:border-0">
                     <td className="px-6 py-4 text-center text-gray-500">{i+1}</td>
                     <td className="px-6 py-4 text-gray-600">{tr.org_id}</td>
                    <td className="px-6 py-4 text-gray-800 font-bold max-w-[200px] truncate" title={tr.org}>
                      <button
                        type="button"
                        className="hover:text-blue-600 hover:underline underline-offset-2"
                        onClick={() => setSelectedCustomer(tr.org)}
                      >
                        {tr.org}
                      </button>
                    </td>
                     <td className="px-6 py-4 text-right text-emerald-600 font-bold">{numericShort(tr.rev)} đ</td>
                     <td className="px-6 py-4 text-center text-gray-600 font-medium">{tr.ordSet.size}</td>
                     <td className="px-6 py-4 text-center text-gray-600 font-medium">{tr.skus.size}</td>
                     <td className="px-6 py-4 text-center">{tr.ordSet.size>0 ? <span className="bg-emerald-50 text-emerald-600 font-bold text-xs px-2 py-1 rounded">Đã Mua</span>:<span className="bg-gray-100 text-gray-500 font-bold text-xs px-2 py-1 rounded">Chưa Mua</span>}</td>
                     <td className="px-6 py-4 text-center text-red-500 font-bold"><span className="bg-red-50 px-2 py-1 rounded text-xs opacity-80">0/1</span></td>
                   </tr>
                ))}
                {tableRows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-6 py-10 text-center text-slate-500">
                      Không có dữ liệu khách hàng phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                )}
               </tbody>
             </table>
           </div>
        </div>

        {/* Retention */}
        <CohortTable
          data={sellerData}
          type="NRR"
          onCellClick={(cohortPk, tIndex) =>
            setCohortDrilldown({ cohortPk, tIndex, metricType: 'NRR' })
          }
        />
        <CohortTable
          data={sellerData}
          type="OR"
          onCellClick={(cohortPk, tIndex) =>
            setCohortDrilldown({ cohortPk, tIndex, metricType: 'OR' })
          }
        />
        <CohortTable
          data={sellerData}
          type="CR"
          onCellClick={(cohortPk, tIndex) =>
            setCohortDrilldown({ cohortPk, tIndex, metricType: 'CR' })
          }
        />

      </main>
      <CustomerDetailModal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        customerName={selectedCustomer}
        sourceData={filtered as any}
        mode={mode as any}
      />
      {cohortDrilldown && (
        <CohortDrilldownModal
          open
          onClose={() => setCohortDrilldown(null)}
          cohortPk={cohortDrilldown.cohortPk}
          tIndex={cohortDrilldown.tIndex}
          metricType={cohortDrilldown.metricType}
          sourceData={sellerData as any}
          onCustomerClick={(name) => setSelectedCustomer(name)}
        />
      )}
    </div>
  );
}
