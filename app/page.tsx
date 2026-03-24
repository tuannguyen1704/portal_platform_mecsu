"use client";
import React, { useEffect, useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import Sidebar from '@/components/Sidebar';
import KPICard from '@/components/KPICard';
import ExpandableChartCard from '@/components/ExpandableChartCard';
import CustomerDetailModal from '@/components/CustomerDetailModal';
import { LayoutDashboard } from 'lucide-react';
import { Chart, Doughnut, Bar } from 'react-chartjs-2';
import { commonOptions, palette, chartTheme } from '@/components/Charts';
import { numericShort, toPeriodKey, formatPeriodLabel, isDisplayCustomerName } from '@/lib/utils';

function formatRevenueCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${(value / 1e9).toFixed(1)} Tỷ`;
  if (abs >= 1e6) return `${(value / 1e6).toFixed(1)} Tr`;
  if (abs >= 1e3) return `${(value / 1e3).toFixed(1)} K`;
  return `${Math.round(value)}`;
}

function formatPct(value?: number): string {
  if (value === undefined || Number.isNaN(value)) return '--';
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
}

export default function Dashboard() {
  const { data, loading, error, retry, mode, setMode, filterPk, setFilterPk, periods, filteredData } = useDashboardData();
  const [customerType, setCustomerType] = useState<string>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);

  // custTypedData: dùng cho KPI cards + bảng — filter theo filterPk
  const custTypedData = useMemo(() => {
    const baseData = filterPk === 'all' ? data : filteredData;
    if (customerType === 'all') return baseData;
    return baseData.filter(row => {
      const org = row.organization_name;
      const firstDate = row.FirstOrderDate;
      if (!org || !firstDate) return false;
      return toPeriodKey(firstDate, mode) === toPeriodKey(Number(row.order_date), mode);
    });
  }, [data, filteredData, customerType, filterPk, mode]);

  // chartBaseData: "Toàn thời gian" thì full timeline, chọn kỳ cụ thể thì chỉ lấy kỳ đó
  const chartBaseData = useMemo(() => {
    const baseData = filterPk === 'all' ? data : filteredData;
    if (customerType === 'all') return baseData;
    return baseData.filter(row => {
      const org = row.organization_name;
      const firstDate = row.FirstOrderDate;
      if (!org || !firstDate) return false;
      return toPeriodKey(firstDate, mode) === toPeriodKey(Number(row.order_date), mode);
    });
  }, [data, filteredData, filterPk, customerType, mode]);

  // grouped: dùng cho biểu đồ — toàn thời gian
  const grouped = useMemo(() => {
    const map: Record<string, {rev:number, ords:Set<number>, custs:Set<string>, skus:Set<string>}> = {};
    chartBaseData.forEach(r => {
      const pk = toPeriodKey(Number(r.order_date), mode);
      if(!map[pk]) map[pk] = {rev:0, ords:new Set(), custs:new Set(), skus:new Set()};
      map[pk].rev += (Number(r.total)||0);
      if(r.order_id) map[pk].ords.add(r.order_id);
      if(r.organization_name) map[pk].custs.add(r.organization_name);
      if(r.part_number) map[pk].skus.add(r.part_number);
    });
    const labels = Array.from(new Set(Object.keys(map))).sort();
    return {
      labels,
      revenue: labels.map(l => map[l].rev),
      orders: labels.map(l => map[l].ords.size),
      customers: labels.map(l => map[l].custs.size),
      skus: labels.map(l => map[l].skus.size),
    };
  }, [chartBaseData, mode]);

  // Build full timeline (not sliced by filterPk) for YoY/MoM/QoQ KPI comparison
  const groupedForKpi = useMemo(() => {
    const sourceData = customerType === 'all'
      ? data
      : data.filter((row) => {
          const org = row.organization_name;
          const firstDate = row.FirstOrderDate;
          if (!org || !firstDate) return false;
          return toPeriodKey(firstDate, mode) === toPeriodKey(Number(row.order_date), mode);
        });

    const map: Record<string, { rev: number; ords: Set<number>; custs: Set<string>; skus: Set<string> }> = {};
    sourceData.forEach((r) => {
      const pk = toPeriodKey(Number(r.order_date), mode);
      if (!map[pk]) map[pk] = { rev: 0, ords: new Set(), custs: new Set(), skus: new Set() };
      map[pk].rev += (Number(r.total) || 0);
      if (r.order_id) map[pk].ords.add(r.order_id);
      if (r.organization_name) map[pk].custs.add(r.organization_name);
      if (r.part_number) map[pk].skus.add(r.part_number);
    });

    const labels = Array.from(new Set(Object.keys(map))).sort();
    return {
      labels,
      revenue: labels.map((l) => map[l].rev),
      orders: labels.map((l) => map[l].ords.size),
      customers: labels.map((l) => map[l].custs.size),
      skus: labels.map((l) => map[l].skus.size),
    };
  }, [data, customerType, mode]);

  // Calculate current KPIs based on selected period
  const kpiData = useMemo(() => {
    if (filterPk === 'all') {
      const ordSet = new Set<number>();
      const custSet = new Set<string>();
      const skuSet = new Set<string>();
      let totalRev = 0;

      custTypedData.forEach((r) => {
        totalRev += Number(r.total || 0);
        if (r.order_id) ordSet.add(r.order_id);
        if (r.organization_name) custSet.add(r.organization_name);
        if (r.part_number) skuSet.add(r.part_number);
      });

      return {
        currRev: totalRev,
        currCust: custSet.size,
        currOrd: ordSet.size,
        currSku: skuSet.size,
        yoyRev: undefined,
        momRev: undefined,
        yoyCust: undefined,
        momCust: undefined,
        yoyOrd: undefined,
        momOrd: undefined,
        yoySku: undefined,
        momSku: undefined,
      };
    }

    const labelIdx = groupedForKpi.labels.indexOf(filterPk);
    const targetIdx = labelIdx >= 0 ? labelIdx : groupedForKpi.labels.length - 1;

    if (targetIdx < 0) {
      return { currRev:0, currCust:0, currOrd:0, currSku:0, yoyRev:0, momRev:0, yoyCust:0, momCust:0, yoyOrd:0, momOrd:0, yoySku:0, momSku:0 };
    }

    const currRev = groupedForKpi.revenue[targetIdx];
    const currCust = groupedForKpi.customers[targetIdx];
    const currOrd = groupedForKpi.orders[targetIdx];
    const currSku = groupedForKpi.skus[targetIdx];

    const yoyOffset = mode === 'month' ? 12 : (mode === 'quarter' ? 4 : 1);
    const prevOffset = mode === 'year' ? undefined : 1;
    
    const calcPct = (curr: number, prev: number | undefined) => {
      if (!prev) return undefined;
      return ((curr - prev) / prev) * 100;
    };

    return {
      currRev, currCust, currOrd, currSku,
      yoyRev: calcPct(currRev, groupedForKpi.revenue[targetIdx - yoyOffset]),
      momRev: prevOffset ? calcPct(currRev, groupedForKpi.revenue[targetIdx - prevOffset]) : undefined,
      yoyCust: calcPct(currCust, groupedForKpi.customers[targetIdx - yoyOffset]),
      momCust: prevOffset ? calcPct(currCust, groupedForKpi.customers[targetIdx - prevOffset]) : undefined,
      yoyOrd: calcPct(currOrd, groupedForKpi.orders[targetIdx - yoyOffset]),
      momOrd: prevOffset ? calcPct(currOrd, groupedForKpi.orders[targetIdx - prevOffset]) : undefined,
      yoySku: calcPct(currSku, groupedForKpi.skus[targetIdx - yoyOffset]),
      momSku: prevOffset ? calcPct(currSku, groupedForKpi.skus[targetIdx - prevOffset]) : undefined,
    };
  }, [groupedForKpi, filterPk, mode, custTypedData]);

  // Doughnut cũng dùng toàn thời gian như biểu đồ
  const filteredDataForDoughnuts = useMemo(() => {
    return chartBaseData;
  }, [chartBaseData]);

  // Doughnut aggregations
  const lineRev: Record<string, number> = {};
  const saleRev: Record<string, number> = {};
  filteredDataForDoughnuts.forEach(r => {
    const saleKey = r.Main_Sale_Name || r.SO_Sale_Name || 'Unknown';
    const lineKey = 'Tổng Hợp';
    const amt = Number(r.total) || 0;
    lineRev[lineKey] = (lineRev[lineKey] || 0) + amt;
    saleRev[saleKey] = (saleRev[saleKey] || 0) + amt;
  });

  const topLineKeys = Object.keys(lineRev).sort((a,b)=>lineRev[b]-lineRev[a]).slice(0, 8);
  const topSaleKeys = Object.keys(saleRev).sort((a,b)=>saleRev[b]-saleRev[a]).slice(0, 8);

  // Chart configs
  /** Màu cột thống nhất cho mọi biểu đồ cột trên Tổng quan */
  const barColumnColor = '#6366f1';
  const barColumnHover = '#4f46e5';
  const mixedLabels = grouped.labels.slice(-14);
  const mixedRevenue = grouped.revenue.slice(-14);
  const mixedCustomers = grouped.customers.slice(-14);
  /** Đường Khách hàng — màu khác cột để dễ đọc */
  const custLineStroke = '#0d9488';
  const custLineFillTop = 'rgba(13, 148, 136, 0.22)';
  const custLineFillBottom = 'rgba(13, 148, 136, 0.03)';
  const mixedChartData = {
    labels: mixedLabels,
    datasets: [
      {
        type: 'line' as const,
        label: 'Khách hàng',
        data: mixedCustomers,
        borderColor: custLineStroke,
        backgroundColor: (context: { chart: { ctx: CanvasRenderingContext2D; chartArea?: { top: number; bottom: number } } }) => {
          const chart = context.chart;
          const { ctx, chartArea } = chart;
          if (!chartArea) return custLineFillTop;
          const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          g.addColorStop(0, custLineFillTop);
          g.addColorStop(1, custLineFillBottom);
          return g;
        },
        borderWidth: 3,
        tension: 0.4,
        fill: true,
        pointRadius: 5,
        pointHoverRadius: 8,
        pointBackgroundColor: '#ffffff',
        pointBorderColor: '#0f766e',
        pointBorderWidth: 2.5,
        pointHoverBorderWidth: 3,
        yAxisID: 'y1',
        order: 1
      },
      {
        type: 'bar' as const,
        label: 'Doanh thu',
        data: mixedRevenue,
        backgroundColor: barColumnColor,
        hoverBackgroundColor: barColumnHover,
        borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 4, bottomRight: 4 },
        borderSkipped: false,
        maxBarThickness: 56,
        barPercentage: 0.68,
        categoryPercentage: 0.72,
        borderColor: 'rgba(255,255,255,0.35)',
        borderWidth: 1,
        yAxisID: 'y',
        order: 2
      }
    ]
  };

  const sharedBarStyle = {
    backgroundColor: barColumnColor,
    hoverBackgroundColor: barColumnHover,
    borderRadius: 8,
    borderSkipped: false as const,
    maxBarThickness: 48,
    borderColor: 'rgba(255,255,255,0.25)' as const,
    borderWidth: 1,
  };

  const custChartData = {
    labels: grouped.labels.slice(-14),
    datasets: [{ label: 'Khách hàng', data: grouped.customers.slice(-14), ...sharedBarStyle }]
  };

  const orderChartData = {
    labels: grouped.labels.slice(-14),
    datasets: [{ label: 'Số đơn hàng', data: grouped.orders.slice(-14), ...sharedBarStyle }]
  };

  const skuChartData = {
    labels: grouped.labels.slice(-14),
    datasets: [{ label: 'Số mã sản phẩm', data: grouped.skus.slice(-14), ...sharedBarStyle }]
  };
  
  const lineDoughnutData = {
    labels: topLineKeys,
    datasets: [{ data: topLineKeys.map(k => lineRev[k]), backgroundColor: palette, borderWidth: 2, borderColor: '#ffffff', hoverOffset: 4 }]
  };
  const saleDoughnutData = {
    labels: topSaleKeys,
    datasets: [{ data: topSaleKeys.map(k => saleRev[k]), backgroundColor: palette, borderWidth: 2, borderColor: '#ffffff', hoverOffset: 4 }]
  };

  const leaderboard = useMemo(() => {
    const saleMap: Record<string, { rev: number; ordSet: Set<number>; custSet: Set<string> }> = {};
    const custMap: Record<string, { rev: number; ordSet: Set<number> }> = {};

    custTypedData.forEach((r) => {
      const sale = String(r.Main_Sale_Name || r.SO_Sale_Name || 'Unknown').trim();
      const org = String(r.organization_name || 'Unknown').trim();
      const rev = Number(r.total || 0);
      const orderId = r.order_id;

      if (!saleMap[sale]) saleMap[sale] = { rev: 0, ordSet: new Set<number>(), custSet: new Set<string>() };
      saleMap[sale].rev += rev;
      if (orderId) saleMap[sale].ordSet.add(orderId);
      if (org) saleMap[sale].custSet.add(org);

      if (!custMap[org]) custMap[org] = { rev: 0, ordSet: new Set<number>() };
      custMap[org].rev += rev;
      if (orderId) custMap[org].ordSet.add(orderId);
    });

    const saleRevenue = Object.keys(saleMap)
      .map((key) => ({ key, revenue: saleMap[key].rev, orders: saleMap[key].ordSet.size, customers: saleMap[key].custSet.size }))
      .filter((r) => r.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue);

    const saleCustomers = [...saleRevenue].sort((a, b) => b.customers - a.customers);

    const topCustomerRevenue = Object.keys(custMap)
      .map((key) => ({ key, revenue: custMap[key].rev, orders: custMap[key].ordSet.size }))
      .filter((r) => isDisplayCustomerName(r.key))
      .filter((r) => r.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 20);

    const topCustomerOrders = Object.keys(custMap)
      .map((key) => ({ key, revenue: custMap[key].rev, orders: custMap[key].ordSet.size }))
      .filter((r) => isDisplayCustomerName(r.key))
      .filter((r) => r.revenue > 0)
      .sort((a, b) => b.orders - a.orders)
      .slice(0, 20);

    return { saleRevenue, saleCustomers, topCustomerRevenue, topCustomerOrders };
  }, [custTypedData]);

  const doughnutOpts = {
    ...commonOptions,
    maintainAspectRatio: false,
    cutout: '70%',
    scales: { x: { display: false }, y: { display: false } },
    plugins: { 
      legend: { 
        display: true, 
        position: 'right' as const, 
        labels: { usePointStyle: true, padding: 18, boxWidth: 8, boxHeight: 8, font: { weight: 500, size: 11, family: 'Inter' } as any, color: '#64748b' } 
      } 
    }
  };

  const saleDoughnutOpts = {
    ...doughnutOpts,
    cutout: '62%',
    radius: '90%',
    layout: { padding: { top: 4, right: 4, bottom: 4, left: 4 } },
    plugins: {
      ...(doughnutOpts.plugins || {}),
      legend: {
        display: true,
        position: 'right' as const,
        align: 'center' as const,
        labels: {
          usePointStyle: true,
          padding: 10,
          boxWidth: 8,
          boxHeight: 8,
          font: { size: 11, weight: 500, family: 'Inter' } as any,
          color: '#64748b',
          generateLabels: (chart: any) => {
            const labels = (chart.data.labels || []) as string[];
            const ds = chart.data.datasets?.[0];
            const values = ((ds?.data || []) as number[]).map((v) => Number(v || 0));
            const total = values.reduce((s, v) => s + v, 0);
            const colors = (ds?.backgroundColor || []) as string[];
            return labels.map((name, i) => {
              const pct = total > 0 ? ((values[i] / total) * 100).toFixed(1) : '0.0';
              return {
                text: `${name} ${pct}%`,
                fillStyle: colors[i] || '#94a3b8',
                strokeStyle: '#ffffff',
                lineWidth: 1,
                pointStyle: 'circle' as const,
                hidden: false,
                datasetIndex: 0,
                index: i,
              };
            });
          },
        },
      }
    }
  };

  const topSkuOrderData = useMemo(() => {
    const skuOrderMap: Record<string, Set<string>> = {};
    chartBaseData.forEach((r) => {
      const sku = String(r.part_number || '').trim();
      if (!sku) return;
      if (!skuOrderMap[sku]) skuOrderMap[sku] = new Set<string>();
      if (r.order_id) skuOrderMap[sku].add(String(r.order_id));
    });

    const topSku = Object.keys(skuOrderMap)
      .map((sku) => ({ sku, orderCount: skuOrderMap[sku].size }))
      .filter((x) => x.orderCount > 0)
      .sort((a, b) => b.orderCount - a.orderCount)
      .slice(0, 10);

    return {
      labels: topSku.map((x) => x.sku),
      datasets: [
        {
          label: 'Số lượng đơn hàng',
          data: topSku.map((x) => x.orderCount),
          backgroundColor: topSku.map((_, i) => ['#4f46e5', '#6366f1', '#818cf8', '#a5b4fc', '#c7d2fe'][i % 5]),
          borderRadius: 8,
          barThickness: 14,
          maxBarThickness: 16,
        },
      ],
    };
  }, [chartBaseData]);

  const topSkuOrderOpts = {
    ...commonOptions,
    maintainAspectRatio: false,
    indexAxis: 'y' as const,
    scales: {
      x: {
        ...(commonOptions.scales?.y || {}),
        ticks: { color: '#94a3b8', font: { size: 11 } },
        grid: { color: 'rgba(148,163,184,0.12)', lineWidth: 1 },
        border: { display: false },
      },
      y: {
        ...(commonOptions.scales?.x || {}),
        ticks: { color: '#64748b', font: { size: 11, weight: 600 } },
        grid: { display: false },
        border: { display: false },
      },
    },
    plugins: {
      ...(commonOptions.plugins || {}),
      legend: { display: false },
    },
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 font-medium">Đang tải biểu đồ...</div>;
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white border border-slate-100/80 text-center rounded-2xl p-8 shadow-[0_2px_10px_rgba(15,23,42,0.04)] max-w-md w-full">
          <p className="text-red-600 font-semibold mb-2">Không tải được dữ liệu</p>
          <p className="text-sm text-slate-500 mb-6">{error}</p>
          <button onClick={retry} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/25">Thử lại</button>
        </div>
      </div>
    );
  }

  const tbDoanhThu = kpiData.currCust > 0 ? Math.floor(kpiData.currRev / kpiData.currCust / 1000000) : 0;
  const secondaryLabel = mode === 'month' ? 'MoM' : mode === 'quarter' ? 'QoQ' : '';
  const showSecondary = mode !== 'year';

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="content w-full overflow-y-auto bg-slate-50/90">
        <header className="bg-white rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between shadow-[0_2px_10px_rgba(15,23,42,0.04)] border border-slate-100/80 mb-8 gap-6 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-72 h-72 bg-gradient-to-br from-indigo-50/90 via-slate-50 to-blue-50/80 rounded-full blur-3xl opacity-70 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
          <div className="flex items-center gap-5 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white shadow-[0_8px_24px_rgba(79,70,229,0.25)] group-hover:scale-[1.02] transition-transform duration-300 ring-1 ring-white/20">
              <LayoutDashboard className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight mb-1">Tổng Quan Kinh Doanh</h1>
              <p className="text-sm font-medium text-slate-500">Doanh thu, khách hàng và hiệu suất bán hàng tổng quan</p>
            </div>
          </div>
        </header>

        <section className="page-section">
          {custTypedData.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-100/80 shadow-[0_2px_10px_rgba(15,23,42,0.04)] p-10 mb-8 text-center text-slate-500 text-sm">
              Không có dữ liệu phù hợp với bộ lọc hiện tại.
            </div>
          )}
          
          <div className="sticky top-0 z-30 bg-white/95 supports-[backdrop-filter]:bg-white/85 backdrop-blur rounded-2xl shadow-[0_2px_10px_rgba(15,23,42,0.04)] border border-slate-100/80 mb-8 flex flex-col xl:flex-row xl:items-center justify-between gap-6 px-6 py-5">
            <div className="flex items-center gap-3">
                <div className="w-1 h-8 bg-gradient-to-b from-indigo-500 to-blue-600 rounded-full shrink-0" />
                <div>
                  <h2 className="text-lg font-bold text-slate-800 tracking-tight m-0">Bộ Lọc Báo Cáo</h2>
                  <p className="text-xs text-slate-400 mt-0.5 m-0 font-medium uppercase tracking-wider">Điều chỉnh kỳ báo cáo & phân khúc</p>
                </div>
            </div>
            
            <div className="top-controls flex items-center flex-wrap gap-3">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider shrink-0">Báo cáo theo</span>
              <div className="flex bg-slate-100/80 p-1 rounded-xl border border-slate-100/80">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('month');
                      const latestMonthPk = data
                        .map((d) => (d.order_date ? toPeriodKey(Number(d.order_date), 'month') : ''))
                        .filter(Boolean)
                        .sort()
                        .reverse()[0];
                      setFilterPk(latestMonthPk || 'all');
                    }}
                    className={`pill ${mode === 'month' ? 'active' : ''}`}
                  >
                    Tháng
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('quarter');
                      const latestQuarterPk = data
                        .map((d) => (d.order_date ? toPeriodKey(Number(d.order_date), 'quarter') : ''))
                        .filter(Boolean)
                        .sort()
                        .reverse()[0];
                      setFilterPk(latestQuarterPk || 'all');
                    }}
                    className={`pill ${mode === 'quarter' ? 'active' : ''}`}
                  >
                    Quý
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('year');
                      const latestYearPk = data
                        .map((d) => (d.order_date ? toPeriodKey(Number(d.order_date), 'year') : ''))
                        .filter(Boolean)
                        .sort()
                        .reverse()[0];
                      setFilterPk(latestYearPk || 'all');
                    }}
                    className={`pill ${mode === 'year' ? 'active' : ''}`}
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
              
              <select
                value={filterPk}
                onChange={e => {
                  setFilterPk(e.target.value);
                }}
                className="bg-white border border-slate-200/90 text-slate-700 text-sm rounded-xl px-3 py-2.5 outline-none font-semibold shadow-[0_1px_2px_rgba(15,23,42,0.04)] cursor-pointer hover:border-slate-300 hover:bg-slate-50/80 focus:ring-2 focus:ring-blue-500/20 focus:border-indigo-300 transition-colors min-w-[160px]"
              >
                {periods.map(p => (
                  <option key={p} value={p}>{formatPeriodLabel(p, mode)}</option>
                ))}
              </select>

              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider shrink-0 hidden sm:inline">Loại KH</span>
              <select value={customerType} onChange={e => setCustomerType(e.target.value)} className="bg-white border border-slate-200/90 text-slate-700 text-sm rounded-xl px-3 py-2.5 outline-none font-semibold shadow-[0_1px_2px_rgba(15,23,42,0.04)] cursor-pointer hover:border-slate-300 hover:bg-slate-50/80 focus:ring-2 focus:ring-blue-500/20 focus:border-indigo-300 transition-colors min-w-[200px]">
                <option value="all">Toàn bộ khách hàng</option>
                <option value="new">Khách hàng mới</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <KPICard
              title="Doanh Thu"
              value={formatRevenueCompact(kpiData.currRev)}
              growth={kpiData.yoyRev}
              periodLabel="YoY"
              subPeriodLabel={secondaryLabel}
              subValue={showSecondary ? formatPct(kpiData.momRev) : '--'}
            />
            <KPICard
              title="Khách Hàng"
              value={numericShort(kpiData.currCust)}
              growth={kpiData.yoyCust}
              periodLabel="YoY"
              subPeriodLabel={secondaryLabel}
              subValue={showSecondary ? formatPct(kpiData.momCust) : '--'}
            />
            <KPICard
              title="Đơn Hàng"
              value={numericShort(kpiData.currOrd)}
              growth={kpiData.yoyOrd}
              periodLabel="YoY"
              subPeriodLabel={secondaryLabel}
              subValue={showSecondary ? formatPct(kpiData.momOrd) : '--'}
            />
            <KPICard
              title="SKUs"
              value={numericShort(kpiData.currSku)}
              growth={kpiData.yoySku}
              periodLabel="YoY"
              subPeriodLabel={secondaryLabel}
              subValue={showSecondary ? formatPct(kpiData.momSku) : '--'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
            <ExpandableChartCard 
              title="Doanh Thu & Khách Hàng"
              subtitle={<>TB Doanh thu/KH: <strong className="text-slate-700">{tbDoanhThu} Tr</strong></>}
              height="min(56vh, 580px)"
              className="col-span-1 lg:col-span-1 min-h-[480px]"
            >
                <Chart type="bar" data={mixedChartData} options={{
                  ...commonOptions,
                  maintainAspectRatio: false,
                  layout: { padding: { top: 8, left: 4, right: 8, bottom: 2 } },
                  plugins: {
                     ...commonOptions.plugins,
                     legend: {
                       display: true,
                       position: 'bottom',
                       labels: {
                         usePointStyle: true,
                         padding: 12,
                         boxWidth: 10,
                         boxHeight: 10,
                         font: { weight: 600, size: 12, family: 'Inter' },
                         color: '#475569',
                         generateLabels: (chart) => {
                           const ds = chart.data.datasets;
                           return ds.map((dataset, i) => {
                             const meta = chart.getDatasetMeta(i);
                             const isLine = dataset.type === 'line' || (dataset as { type?: string }).type === 'line';
                             const base = {
                               text: String(dataset.label || ''),
                               hidden: meta.hidden === true,
                               lineDash: [] as number[],
                               datasetIndex: i,
                             };
                             if (isLine) {
                               return {
                                 ...base,
                                 fillStyle: custLineStroke,
                                 strokeStyle: '#0f766e',
                                 lineWidth: 3,
                                 pointStyle: 'line' as const,
                               };
                             }
                             return {
                               ...base,
                               fillStyle: barColumnColor,
                               strokeStyle: '#4338ca',
                               lineWidth: 0,
                               pointStyle: 'rectRounded' as const,
                             };
                           });
                         },
                       },
                     },
                  },
                  scales: {
                    ...commonOptions.scales,
                    x: {
                      ...commonOptions.scales?.x,
                      grid: { display: false },
                      ticks: { color: '#64748b', font: { size: 11, weight: 600 } },
                    },
                    y: {
                      type: 'linear' as const,
                      display: true,
                      position: 'left' as const,
                      title: { display: true, text: 'Doanh thu', color: '#6366f1', font: { size: 11, weight: 700 } },
                      ticks: { callback: (v:any)=>numericShort(v), color: '#64748b', font: { weight: 500 } },
                      grid: { color: 'rgba(148, 163, 184, 0.12)', lineWidth: 1 },
                      border: { display: false }
                    },
                    y1: {
                      type: 'linear' as const,
                      display: true,
                      position: 'right' as const,
                      title: { display: true, text: 'Số khách hàng', color: custLineStroke, font: { size: 11, weight: 700 } },
                      grid: { drawOnChartArea: false },
                      border: { display: false },
                      beginAtZero: true,
                      ticks: { color: custLineStroke, font: { weight: 600 } }
                    }
                  }
                }} />
            </ExpandableChartCard>

            <ExpandableChartCard title="Số Khách Hàng theo Thời Gian" height="min(56vh, 580px)" className="min-h-[480px]">
                <Bar data={custChartData} options={{
                  ...commonOptions, 
                  maintainAspectRatio: false,
                  scales: { x: { grid: { display: false }, border: { display: false } }, y: { beginAtZero:true, grid: { color: '#f1f5f9', lineWidth: 1 }, border: { display: false }, ticks: { color: '#94a3b8' } } }
                }} />
            </ExpandableChartCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
            <ExpandableChartCard title="Số Đơn Hàng theo Thời Gian" height="min(48vh, 500px)" className="min-h-[420px]">
              <Bar
                data={orderChartData}
                options={{
                  ...commonOptions,
                  maintainAspectRatio: false,
                  scales: { x: { grid: { display: false }, border: { display: false } }, y: { beginAtZero: true, grid: { color: '#f1f5f9', lineWidth: 1 }, border: { display: false }, ticks: { color: '#94a3b8' } } }
                }}
              />
            </ExpandableChartCard>
            <ExpandableChartCard title="Số Mã Sản Phẩm theo Thời Gian" height="min(48vh, 500px)" className="min-h-[420px]">
              <Bar
                data={skuChartData}
                options={{
                  ...commonOptions,
                  maintainAspectRatio: false,
                  scales: { x: { grid: { display: false }, border: { display: false } }, y: { beginAtZero: true, grid: { color: '#f1f5f9', lineWidth: 1 }, border: { display: false }, ticks: { color: '#94a3b8' } } }
                }}
              />
            </ExpandableChartCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
            <ExpandableChartCard
              title="Phân bổ Doanh thu theo Sale"
              height="min(44vh, 440px)"
              className="!rounded-2xl !p-6 shadow-[0_6px_24px_rgba(15,23,42,0.06)] min-h-[380px]"
            >
              <div className="h-full w-full min-h-[280px]">
                <Doughnut data={saleDoughnutData} options={saleDoughnutOpts} />
              </div>
            </ExpandableChartCard>

            <ExpandableChartCard
              title="Top 10 SKU theo Số lượng Đơn hàng"
              height="min(44vh, 440px)"
              className="!rounded-2xl !p-6 shadow-[0_6px_24px_rgba(15,23,42,0.06)] min-h-[380px]"
            >
              <div className="h-full">
                <Bar data={topSkuOrderData} options={topSkuOrderOpts} />
              </div>
            </ExpandableChartCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <div className="bg-white border border-slate-100/80 rounded-3xl shadow-[0_6px_24px_rgba(15,23,42,0.06)] overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100/80">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider m-0">Bảng xếp hạng</p>
                <p className="text-base font-bold text-slate-800 m-0 mt-0.5">Sale Person — Doanh thu</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500">
                      <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">Sale Person</th>
                      <th className="px-6 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">Doanh thu</th>
                      <th className="px-6 py-3.5 text-center text-xs font-semibold uppercase tracking-wider">Đơn hàng</th>
                      <th className="px-6 py-3.5 text-center text-xs font-semibold uppercase tracking-wider">KH</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaderboard.saleRevenue.slice(0, 12).map((r) => (
                      <tr key={r.key} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-3.5 font-medium text-slate-700">{r.key}</td>
                        <td className="px-6 py-3.5 text-right text-indigo-600 font-semibold tabular-nums">{numericShort(r.revenue)}</td>
                        <td className="px-6 py-3.5 text-center text-slate-600 tabular-nums">{r.orders}</td>
                        <td className="px-6 py-3.5 text-center text-slate-600 tabular-nums">{r.customers}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-100/80 rounded-3xl shadow-[0_6px_24px_rgba(15,23,42,0.06)] overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100/80">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider m-0">Bảng xếp hạng</p>
                <p className="text-base font-bold text-slate-800 m-0 mt-0.5">Sale Person — Số khách hàng</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500">
                      <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">Sale Person</th>
                      <th className="px-6 py-3.5 text-center text-xs font-semibold uppercase tracking-wider">KH</th>
                      <th className="px-6 py-3.5 text-center text-xs font-semibold uppercase tracking-wider">Đơn hàng</th>
                      <th className="px-6 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">Doanh thu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaderboard.saleCustomers.slice(0, 12).map((r) => (
                      <tr key={r.key} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-3.5 font-medium text-slate-700">{r.key}</td>
                        <td className="px-6 py-3.5 text-center text-teal-600 font-semibold tabular-nums">{r.customers}</td>
                        <td className="px-6 py-3.5 text-center text-slate-600 tabular-nums">{r.orders}</td>
                        <td className="px-6 py-3.5 text-right text-slate-600 tabular-nums">{numericShort(r.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
            <div className="bg-white border border-slate-100/80 rounded-3xl shadow-[0_6px_24px_rgba(15,23,42,0.06)] overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100/80">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider m-0">Top 20</p>
                <p className="text-base font-bold text-slate-800 m-0 mt-0.5">Khách hàng — Doanh thu</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500">
                      <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">Khách hàng</th>
                      <th className="px-6 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">Doanh thu</th>
                      <th className="px-6 py-3.5 text-center text-xs font-semibold uppercase tracking-wider">Đơn hàng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaderboard.topCustomerRevenue.map((r) => (
                      <tr key={r.key} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-3.5 font-medium text-slate-700 text-left">
                          <button
                            type="button"
                            className="block w-full text-left hover:text-indigo-600 hover:underline underline-offset-2"
                            onClick={() => setSelectedCustomer(r.key)}
                          >
                            {r.key}
                          </button>
                        </td>
                        <td className="px-6 py-3.5 text-right text-indigo-600 font-semibold tabular-nums">{numericShort(r.revenue)}</td>
                        <td className="px-6 py-3.5 text-center text-slate-600 tabular-nums">{r.orders}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-slate-100/80 rounded-3xl shadow-[0_6px_24px_rgba(15,23,42,0.06)] overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100/80">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider m-0">Top 20</p>
                <p className="text-base font-bold text-slate-800 m-0 mt-0.5">Khách hàng — Số đơn</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500">
                      <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider">Khách hàng</th>
                      <th className="px-6 py-3.5 text-center text-xs font-semibold uppercase tracking-wider">Đơn hàng</th>
                      <th className="px-6 py-3.5 text-right text-xs font-semibold uppercase tracking-wider">Doanh thu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaderboard.topCustomerOrders.map((r) => (
                      <tr key={r.key} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-3.5 font-medium text-slate-700 text-left">
                          <button
                            type="button"
                            className="block w-full text-left hover:text-indigo-600 hover:underline underline-offset-2"
                            onClick={() => setSelectedCustomer(r.key)}
                          >
                            {r.key}
                          </button>
                        </td>
                        <td className="px-6 py-3.5 text-center text-teal-600 font-semibold tabular-nums">{r.orders}</td>
                        <td className="px-6 py-3.5 text-right text-slate-600 tabular-nums">{numericShort(r.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

        </section>
      </main>
      <CustomerDetailModal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        customerName={selectedCustomer}
        sourceData={custTypedData as any}
        mode={mode as any}
      />
    </div>
  );
}
