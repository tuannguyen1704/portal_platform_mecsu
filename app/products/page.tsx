"use client";
import React, { useMemo, useState } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import Sidebar from '@/components/Sidebar';
import ExpandableChartCard from '@/components/ExpandableChartCard';
import CustomerDetailModal from '@/components/CustomerDetailModal';
import { commonOptions, palette } from '@/components/Charts';
import { numericShort, formatPeriodLabel, toPeriodKey } from '@/lib/utils';
import { Package } from 'lucide-react';
import { Chart, Bar, Doughnut } from 'react-chartjs-2';
import * as XLSX from 'xlsx';

/** Đồng bộ với Tổng quan: cột indigo, đường (đơn hàng) teal; donut dùng palette đa màu */
const barColumnColor = '#6366f1';
const barColumnHover = '#4f46e5';
const orderLineStroke = '#0d9488';
const orderLineFillTop = 'rgba(13, 148, 136, 0.22)';
const orderLineFillBottom = 'rgba(13, 148, 136, 0.03)';

export default function ProductsPage() {
  const { data, loading, error, retry, mode, setMode, filterPk, setFilterPk, periods, filteredData } = useDashboardData();
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);

  // Biểu đồ dọc: luôn hiển thị timeline mặc định theo mode (không bó theo filterPk)
  const verticalChartData = useMemo(() => data, [data]);
  // Bảng + donut + bar ngang: theo kỳ chọn (mặc định tháng/quý/năm mới nhất)
  const scopedData = useMemo(() => (filterPk === 'all' ? data : filteredData), [data, filteredData, filterPk]);

  // Mixed chart
  const mixedChartData = useMemo(() => {
    const pData: Record<string, {ords: Set<number>, skus: Set<string>}> = {};
    verticalChartData.forEach(r => {
      const pk = toPeriodKey(Number(r.order_date)||Date.now(), mode);
      if(!pData[pk]) pData[pk] = { ords: new Set(), skus: new Set() };
      if(r.order_id) pData[pk].ords.add(r.order_id);
      if(r.part_number) pData[pk].skus.add(r.part_number);
    });

    const allLabels = Object.keys(pData).sort();
    const timelineWindow = mode === 'month' ? 13 : mode === 'quarter' ? 5 : 5;
    const lbls = allLabels.slice(-timelineWindow);
    const skuData = lbls.map(pk => pData[pk].skus.size);
    const ordData = lbls.map(pk => pData[pk].ords.size);

    const totalS = skuData.reduce((a,b)=>a+b, 0);
    const totalO = ordData.reduce((a,b)=>a+b, 0);
    const avg = totalO > 0 ? (totalS / totalO).toFixed(2) : '0.00';

    return {
      labels: lbls,
      avg,
      datasets: [
        {
          type: 'line' as const,
          label: 'Đơn hàng',
          data: ordData,
          borderColor: orderLineStroke,
          backgroundColor: (context: { chart: { ctx: CanvasRenderingContext2D; chartArea?: { top: number; bottom: number } } }) => {
            const { chart } = context;
            const { ctx, chartArea } = chart;
            if (!chartArea) return orderLineFillTop;
            const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            g.addColorStop(0, orderLineFillTop);
            g.addColorStop(1, orderLineFillBottom);
            return g;
          },
          borderWidth: 2.5,
          tension: 0.38,
          fill: true,
          pointBackgroundColor: '#ffffff',
          pointBorderColor: '#0f766e',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
          yAxisID: 'y1',
          order: 1,
        },
        {
          type: 'bar' as const,
          label: 'Mã sản phẩm',
          data: skuData,
          backgroundColor: barColumnColor,
          hoverBackgroundColor: barColumnHover,
          borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 4, bottomRight: 4 },
          borderSkipped: false,
          maxBarThickness: 52,
          barPercentage: 0.62,
          categoryPercentage: 0.78,
          borderColor: 'rgba(255,255,255,0.35)',
          borderWidth: 1,
          yAxisID: 'y',
          order: 2,
        }
      ]
    };
  }, [verticalChartData, mode]);

  // chartStats: donut + bar brand
  const chartStats = useMemo(() => {
    const brandRev: Record<string, number> = {};
    const brandSkuSet: Record<string, Set<string>> = {};
    const catOrderSet: Record<string, Set<number>> = {};
    const catDetailRev: Record<string, number> = {};

    scopedData.forEach(row => {
      if(!row.part_number) return;
      const sku = row.part_number;
      const brand = row.brand_name || 'Khác';
      const cat = row.level1_category_name || 'Khác';
      const catDetail = row.level2_category_name || row.level3_category_name || cat;
      const tot = Number(row.total)||0;

      brandRev[brand] = (brandRev[brand]||0) + tot;
      if (!brandSkuSet[brand]) brandSkuSet[brand] = new Set<string>();
      if (sku) brandSkuSet[brand].add(sku);
      if (!catOrderSet[cat]) catOrderSet[cat] = new Set<number>();
      if (row.order_id) catOrderSet[cat].add(row.order_id);
      catDetailRev[catDetail] = (catDetailRev[catDetail] || 0) + tot;
    });

    const topBrands = Object.entries(brandRev).filter(([name]) => name !== 'Khác').sort((a,b)=>b[1]-a[1]).slice(0, 10);
    const topCatByOrder = Object.entries(catOrderSet).map(([name, ordSet]) => ({ name, ordCount: ordSet.size })).sort((a,b)=>b.ordCount-a.ordCount).slice(0, 15);
    const topCatDetails = Object.entries(catDetailRev).sort((a,b)=>b[1]-a[1]).slice(0, 15);
    const topBrandSkuCount = Object.entries(brandSkuSet).map(([name, skuSet]) => ({ name, skuCount: skuSet.size })).filter((x) => x.name !== 'Khác').sort((a, b) => b.skuCount - a.skuCount).slice(0, 10);

    return {
      brandLabels: topBrands.map(x=>x[0]), brandData: topBrands.map(x=>x[1]),
      catOrderLabels: topCatByOrder.map(x => x.name), catOrderData: topCatByOrder.map(x => x.ordCount),
      catDetailLabels: topCatDetails.map(x=>x[0]), catDetailData: topCatDetails.map(x=>x[1]),
      brandSkuLabels: topBrandSkuCount.map(x => x.name), brandSkuData: topBrandSkuCount.map(x => x.skuCount),
    };
  }, [scopedData]);

  // tableStats: bảng Top 20 SP — theo filterPk (kỳ được chọn)
  const tableStats = useMemo(() => {
    const prodStats: Record<string, {rev:number, custs:Set<string>, ords:Set<number>}> = {};

    filteredData.forEach(row => {
      if(!row.part_number) return;
      const sku = row.part_number;
      const tot = Number(row.total)||0;
      if(!prodStats[sku]) prodStats[sku] = {rev:0, custs:new Set(), ords:new Set()};
      prodStats[sku].rev += tot;
      if(row.organization_name) prodStats[sku].custs.add(row.organization_name);
      if(row.order_id) prodStats[sku].ords.add(row.order_id);
    });

    const prodArr = Object.keys(prodStats).map(sku => ({
      sku, rev: prodStats[sku].rev, custCount: prodStats[sku].custs.size, ordCount: prodStats[sku].ords.size
    })).filter((p) => !(p.rev <= 0 && p.ordCount > 0));

    return {
      byRev: [...prodArr].sort((a,b)=>b.rev-a.rev).slice(0, 20),
      byOrd: [...prodArr].sort((a,b)=>b.ordCount-a.ordCount).slice(0, 20),
      byCust: [...prodArr].sort((a,b)=>b.custCount-a.custCount).slice(0, 20),
    };
  }, [filteredData]);

  // bottomStats: alias gộp cho các nơi vẫn dùng tên cũ
  const bottomStats = useMemo(() => ({
    ...chartStats,
    ...tableStats,
  }), [chartStats, tableStats]);

  const mixedOpts = {
    ...commonOptions,
    layout: { padding: { top: 10, left: 4, right: 8, bottom: 4 } },
    scales: {
      x: { ...commonOptions.scales?.x, ticks: { ...commonOptions.scales?.x?.ticks, color: '#64748b', font: { size: 11, weight: 600 } } },
      y: {
        type: 'linear' as const,
        display: true,
        position: 'left' as const,
        title: { display: true, text: 'Mã sản phẩm (SKU)', color: barColumnColor, font: { size: 11, weight: 700 } },
        grid: { color: 'rgba(148,163,184,0.12)', lineWidth: 1 },
        border: { display: false },
        ticks: { color: '#64748b', font: { size: 11, weight: 500 }, maxTicksLimit: 6 },
      },
      y1: {
        type: 'linear' as const,
        display: true,
        position: 'right' as const,
        title: { display: true, text: 'Số đơn hàng', color: orderLineStroke, font: { size: 11, weight: 700 } },
        grid: { color: 'rgba(148,163,184,0.08)', drawBorder: false },
        border: { display: false },
        ticks: { color: orderLineStroke, font: { size: 11, weight: 600 }, maxTicksLimit: 6 },
        beginAtZero: true,
      },
    },
  };

  const catPieOpts = { 
    ...commonOptions, 
    maintainAspectRatio: false, 
    cutout: '62%',
    radius: '94%',
    layout: { padding: { top: 6, right: 6, bottom: 6, left: 6 } },
    scales: { x: { display: false }, y: { display: false } },
    plugins: { 
      legend: { 
        display: false
      }
    }
  };

  const catOrderDonutData = useMemo(() => {
    const labels = bottomStats.catOrderLabels.slice(0, 7);
    const data = bottomStats.catOrderData.slice(0, 7);
    const otherValue = bottomStats.catOrderData.slice(7).reduce((s, v) => s + Number(v || 0), 0);
    if (otherValue > 0) {
      labels.push('Khác');
      data.push(otherValue);
    }
    return {
      labels,
      datasets: [
        {
          data,
          backgroundColor: labels.map((_, i) => palette[i % palette.length]),
          borderWidth: 2,
          borderColor: '#ffffff',
          hoverOffset: 4
        }
      ]
    };
  }, [bottomStats.catOrderLabels, bottomStats.catOrderData]);
  const catOrderLegendItems = useMemo(() => {
    const labels = (catOrderDonutData.labels || []) as string[];
    const values = (catOrderDonutData.datasets?.[0]?.data || []) as number[];
    const total = values.reduce((s, v) => s + Number(v || 0), 0);
    return labels.map((name, idx) => ({
      name,
      color: palette[idx % palette.length],
      pct: total > 0 ? ((Number(values[idx] || 0) / total) * 100) : 0
    }));
  }, [catOrderDonutData]);

  const catDetailDonutData = useMemo(() => {
    const labels = bottomStats.catDetailLabels.slice(0, 7);
    const data = bottomStats.catDetailData.slice(0, 7);
    const otherValue = bottomStats.catDetailData.slice(7).reduce((s, v) => s + Number(v || 0), 0);
    if (otherValue > 0) {
      labels.push('Khác');
      data.push(otherValue);
    }
    return {
      labels,
      datasets: [
        {
          data,
          backgroundColor: labels.map((_, i) => palette[i % palette.length]),
          borderWidth: 2,
          borderColor: '#ffffff',
          hoverOffset: 4
        }
      ]
    };
  }, [bottomStats.catDetailLabels, bottomStats.catDetailData]);

  const catDetailLegendItems = useMemo(() => {
    const labels = (catDetailDonutData.labels || []) as string[];
    const values = (catDetailDonutData.datasets?.[0]?.data || []) as number[];
    const total = values.reduce((s, v) => s + Number(v || 0), 0);
    return labels.map((name, idx) => ({
      name,
      color: palette[idx % palette.length],
      pct: total > 0 ? ((Number(values[idx] || 0) / total) * 100) : 0
    }));
  }, [catDetailDonutData]);
  /** Bar ngang: dùng gần hết chiều dọc của canvas (tránh thanh mỏng + khoảng trắng lớn) */
  const brandHBarDatasetStyle = {
    categoryPercentage: 0.92,
    barPercentage: 0.9,
    borderRadius: 8,
  };

  const brandBarOpts = {
    ...commonOptions,
    maintainAspectRatio: false,
    indexAxis: 'y' as const,
    layout: { padding: { top: 6, right: 12, bottom: 6, left: 12 } },
    scales: {
      x: {
        ...(commonOptions.scales?.y || {}),
        ticks: { callback: (v:any)=>numericShort(v), color: '#94a3b8', font: { size: 11, weight: 500 }, maxTicksLimit: 5 },
        grid: { color: 'rgba(148,163,184,0.14)' },
        border: { display: false },
      },
      y: {
        ...(commonOptions.scales?.x || {}),
        ticks: {
          color: '#64748b',
          font: { size: 12, weight: 700 },
          autoSkip: true,
          maxTicksLimit: 10,
          padding: 4,
          callback: function (value: any) {
            const text = String((this as any).getLabelForValue?.(value) ?? value ?? '');
            return text.length > 14 ? `${text.slice(0, 14)}...` : text;
          }
        },
        grid: { display: false },
        border: { display: false },
        offset: true,
      }
    },
    plugins: {
      ...(commonOptions.plugins || {}),
      legend: { display: false },
    }
  };

  const brandDetail = useMemo(() => {
    if (!selectedBrand) return null;
    const rows = filteredData.filter((r) => (r.brand_name || 'Khác') === selectedBrand);
    const customerMap: Record<string, { revenue: number; orders: Set<number>; skus: Set<string> }> = {};
    let totalRevenue = 0;
    const totalOrders = new Set<number>();
    const totalSkus = new Set<string>();

    rows.forEach((r) => {
      const org = String(r.organization_name || 'Unknown').trim();
      const revenue = Number(r.total || 0);
      const orderId = r.order_id;
      const sku = r.part_number;

      totalRevenue += revenue;
      if (orderId) totalOrders.add(orderId);
      if (sku) totalSkus.add(sku);

      if (!customerMap[org]) customerMap[org] = { revenue: 0, orders: new Set<number>(), skus: new Set<string>() };
      customerMap[org].revenue += revenue;
      if (orderId) customerMap[org].orders.add(orderId);
      if (sku) customerMap[org].skus.add(sku);
    });

    const allCustomerRows = Object.keys(customerMap)
      .map((name) => ({
        name,
        revenue: customerMap[name].revenue,
        orders: customerMap[name].orders.size,
        skus: customerMap[name].skus.size,
      }))
      .sort((a, b) => b.revenue - a.revenue);
    const tableRows = allCustomerRows.slice(0, 20);

    return {
      totalRevenue,
      totalCustomers: Object.keys(customerMap).length,
      totalOrders: totalOrders.size,
      totalSkus: totalSkus.size,
      tableRows,
      allCustomerRows,
    };
  }, [selectedBrand, filteredData]);

  const handleExportBrandExcel = () => {
    if (!selectedBrand || !brandDetail) return;
    const periodLabel =
      filterPk === 'all' ? 'Toàn thời gian' : formatPeriodLabel(filterPk, mode);
    const periodFile = filterPk === 'all' ? 'all' : String(filterPk).replace(/[^\w-]/g, '-');
    const rows: (string | number)[][] = [
      ['Thương hiệu', selectedBrand],
      ['Kỳ', periodLabel],
      [],
      ['Tổng doanh thu', brandDetail.totalRevenue],
      ['Số khách hàng', brandDetail.totalCustomers],
      ['Số mã SP', brandDetail.totalSkus],
      ['Số đơn hàng', brandDetail.totalOrders],
      [],
      ['STT', 'Khách hàng', 'Doanh thu', 'Số đơn', 'Số mã SP'],
      ...brandDetail.allCustomerRows.map((row, idx) => [
        idx + 1,
        row.name,
        row.revenue,
        row.orders,
        row.skus,
      ]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 6 }, { wch: 52 }, { wch: 18 }, { wch: 10 }, { wch: 12 }];
    const wb = XLSX.utils.book_new();
    const sheetName = `${selectedBrand} ${periodLabel}`
      .replace(/[/\\?*[\]]/g, '-')
      .slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `brand-${selectedBrand}-${periodFile}.xlsx`);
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
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-indigo-50 to-blue-50 rounded-full blur-3xl opacity-50 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none"></div>
          <div className="flex items-center gap-5 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30 group-hover:scale-105 transition-transform duration-300">
              <Package className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-slate-800 tracking-tight mb-1">Phân Tích Sản Phẩm</h1>
              <p className="text-sm font-medium text-slate-500">Xem nhanh hiệu suất SKU và doanh thu theo nhóm sản phẩm.</p>
            </div>
          </div>
        </header>

        <section className="page-section">
          
          <div className="sticky top-0 z-30 bg-white/95 supports-[backdrop-filter]:bg-white/85 backdrop-blur rounded-2xl shadow-[0_4px_16px_rgba(15,23,42,0.03)] p-4 border border-slate-100 mb-8 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
                <div className="w-1.5 h-6 bg-gradient-to-b from-indigo-500 to-blue-600 rounded-full"></div>
                <h2 className="text-xl font-bold text-slate-800 tracking-tight m-0">Bộ Lọc Phân Tích</h2>
            </div>
            
            <div className="top-controls">
              <span className="text-sm text-gray-500 font-medium whitespace-nowrap">Báo cáo theo:</span>
              <div className="flex bg-gray-100 p-1 rounded-lg">
                  <button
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
                onChange={e => setFilterPk(e.target.value)}
              >
                {periods.map(p => (
                  <option key={p} value={p}>{formatPeriodLabel(p, mode)}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mb-12">
            <ExpandableChartCard 
               title="Số Lượng Mã Sản Phẩm & Đơn Hàng" 
               subtitle={`TB Mã SP/Đơn: ${mixedChartData.avg}`}
               height="min(52vh, 560px)"
               className="shadow-sm min-h-[460px]"
            >
              <Chart type="bar" data={mixedChartData as any} options={{...mixedOpts, maintainAspectRatio: false}} />
            </ExpandableChartCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 mb-14">
            <ExpandableChartCard title="Top 15 Nhóm Ngành - Số Đơn" height="560px" className="shadow-sm">
                <div className="h-full grid grid-cols-1 xl:grid-cols-[minmax(0,1fr),minmax(0,250px)] gap-4 items-center">
                  <div className="min-h-[320px] h-full flex items-center justify-center">
                    <Doughnut data={catOrderDonutData} options={catPieOpts} />
                  </div>
                  <div className="self-stretch min-w-0 overflow-y-auto overflow-x-hidden pr-1">
                    <div className="space-y-1.5">
                      {catOrderLegendItems.map((item) => (
                        <div key={item.name} className="flex items-center gap-2 text-[11px] text-slate-600">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="truncate flex-1" title={item.name}>{item.name}</span>
                          <span className="text-slate-400 shrink-0">{item.pct.toFixed(1)}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
            </ExpandableChartCard>

            <ExpandableChartCard title="Danh Mục Chi Tiết (Top 15)" height="560px" className="shadow-sm">
              <div className="h-full grid grid-cols-1 xl:grid-cols-[minmax(0,1fr),minmax(0,250px)] gap-4 items-center">
                <div className="min-h-[320px] h-full flex items-center justify-center">
                  <Doughnut data={catDetailDonutData} options={catPieOpts} />
                </div>
                <div className="self-stretch min-w-0 overflow-y-auto overflow-x-hidden pr-1">
                  <div className="space-y-1.5">
                    {catDetailLegendItems.map((item) => (
                      <div key={item.name} className="flex items-center gap-2 text-[11px] text-slate-600">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="truncate flex-1" title={item.name}>{item.name}</span>
                        <span className="text-slate-400 shrink-0">{item.pct.toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </ExpandableChartCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 mb-16">
            <ExpandableChartCard
              title="Top 10 Thương Hiệu - Doanh Thu"
              height="min(72vh, 820px)"
              className="shadow-sm min-h-[640px]"
            >
              <div className="h-full w-full min-h-[520px]">
                <Bar
                  data={{
                    labels: bottomStats.brandLabels,
                    datasets: [
                      {
                        label: 'Doanh thu',
                        data: bottomStats.brandData,
                        backgroundColor: '#4f46e5',
                        ...brandHBarDatasetStyle,
                      },
                    ],
                  }}
                  options={{
                    ...brandBarOpts,
                    onHover: (event: any, elements: any[]) => {
                      const target = event?.native?.target as HTMLElement | undefined;
                      if (target) target.style.cursor = elements?.length ? 'pointer' : 'default';
                    },
                    onClick: (_event: any, elements: any[]) => {
                      if (!elements?.length) return;
                      const idx = elements[0].index;
                      const brand = bottomStats.brandLabels[idx];
                      if (brand) setSelectedBrand(brand);
                    },
                  }}
                />
              </div>
            </ExpandableChartCard>

            <ExpandableChartCard
              title="Top 10 Thương Hiệu - Số Mã SP"
              height="min(72vh, 820px)"
              className="shadow-sm min-h-[640px]"
            >
              <div className="h-full w-full min-h-[520px]">
                <Bar
                  data={{
                    labels: bottomStats.brandSkuLabels,
                    datasets: [
                      {
                        label: 'Số mã SP',
                        data: bottomStats.brandSkuData,
                        backgroundColor: '#818cf8',
                        ...brandHBarDatasetStyle,
                      },
                    ],
                  }}
                  options={{
                    ...brandBarOpts,
                    onHover: (event: any, elements: any[]) => {
                      const target = event?.native?.target as HTMLElement | undefined;
                      if (target) target.style.cursor = elements?.length ? 'pointer' : 'default';
                    },
                    onClick: (_event: any, elements: any[]) => {
                      if (!elements?.length) return;
                      const idx = elements[0].index;
                      const brand = bottomStats.brandSkuLabels[idx];
                      if (brand) setSelectedBrand(brand);
                    },
                  }}
                />
              </div>
            </ExpandableChartCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-2 mb-8">
            <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-x-auto">
              <div className="bg-indigo-50 text-indigo-800 font-bold border-b border-indigo-100 p-4 flex items-center gap-2">🏆 Top 20 SP - Doanh Thu</div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-semibold border-b border-slate-200">
                  <tr><th className="w-12 text-center py-3.5">#</th><th className="py-3.5 px-2">Sản phẩm</th><th className="text-right py-3.5 pr-4">Doanh thu</th><th className="text-center py-3.5">Đơn</th><th className="text-center py-3.5">KH</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bottomStats.byRev.map((r, i) => (
                    <tr key={r.sku} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="text-center text-slate-400 font-bold py-3.5">{i+1}</td>
                      <td className="font-semibold text-slate-800 break-all py-3.5 px-2 max-w-[120px] truncate" title={r.sku}>{r.sku}</td>
                      <td className="text-right font-bold text-indigo-600 py-3.5 pr-4">{numericShort(r.rev)}</td>
                      <td className="text-center text-slate-600 py-3.5">{r.ordCount}</td>
                      <td className="text-center text-slate-600 py-3.5">{r.custCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-x-auto">
              <div className="bg-indigo-50 text-indigo-800 font-bold border-b border-indigo-100 p-4 flex items-center gap-2">📦 Top 20 SP - Số Đơn</div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-semibold border-b border-slate-200">
                  <tr><th className="w-12 text-center py-3.5">#</th><th className="py-3.5 px-2">Sản phẩm</th><th className="text-center py-3.5">Đơn</th><th className="text-right py-3.5 pr-4">Doanh thu</th><th className="text-center py-3.5">KH</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bottomStats.byOrd.map((r, i) => (
                    <tr key={r.sku} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="text-center text-slate-400 font-bold py-3.5">{i+1}</td>
                      <td className="font-semibold text-slate-800 break-all py-3.5 px-2 max-w-[120px] truncate" title={r.sku}>{r.sku}</td>
                      <td className="text-center font-bold text-indigo-600 py-3.5">{r.ordCount}</td>
                      <td className="text-right text-slate-600 py-3.5 pr-4">{numericShort(r.rev)}</td>
                      <td className="text-center text-slate-600 py-3.5">{r.custCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-200 shadow-sm rounded-xl overflow-x-auto">
               <div className="bg-indigo-50 text-indigo-800 font-bold border-b border-indigo-100 p-4 flex items-center gap-2">👥 Top 20 SP - Số KH</div>
               <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-semibold border-b border-slate-200">
                  <tr><th className="w-12 text-center py-3.5">#</th><th className="py-3.5 px-2">Sản phẩm</th><th className="text-center py-3.5">KH</th><th className="text-right py-3.5 pr-4">Doanh thu</th><th className="text-center py-3.5">Đơn</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bottomStats.byCust.map((r, i) => (
                    <tr key={r.sku} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="text-center text-slate-400 font-bold py-3.5">{i+1}</td>
                      <td className="font-semibold text-slate-800 break-all py-3.5 px-2 max-w-[120px] truncate" title={r.sku}>{r.sku}</td>
                      <td className="text-center font-bold text-indigo-600 py-3.5">{r.custCount}</td>
                      <td className="text-right text-slate-600 py-3.5 pr-4">{numericShort(r.rev)}</td>
                      <td className="text-center text-slate-600 py-3.5">{r.ordCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </section>
      </main>

      {selectedBrand && brandDetail && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px]" onClick={() => setSelectedBrand(null)} />
          <div className="relative z-10 w-full max-w-4xl rounded-2xl border border-slate-200 bg-white shadow-[0_24px_64px_rgba(15,23,42,0.24)] overflow-hidden">
            <div className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-5 py-3 flex items-center justify-between">
              <div className="font-semibold">{selectedBrand} - {mode === 'month' ? 'Tháng' : mode === 'quarter' ? 'Quý' : 'Năm'}: {filterPk === 'all' ? 'Toàn thời gian' : formatPeriodLabel(filterPk, mode)}</div>
              <button onClick={() => setSelectedBrand(null)} className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25">×</button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-[11px] text-slate-500 mb-1">Tổng Doanh Thu</p>
                  <p className="text-base font-bold text-indigo-700">{numericShort(brandDetail.totalRevenue)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-[11px] text-slate-500 mb-1">Số Khách Hàng</p>
                  <p className="text-base font-bold text-slate-800">{brandDetail.totalCustomers}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-[11px] text-slate-500 mb-1">Số Mã SP</p>
                  <p className="text-base font-bold text-emerald-700">{brandDetail.totalSkus}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-[11px] text-slate-500 mb-1">Số Đơn Hàng</p>
                  <p className="text-base font-bold text-violet-700">{brandDetail.totalOrders}</p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-sm font-semibold text-slate-700 flex items-center justify-between gap-3">
                  <span>Danh sách khách hàng đã mua</span>
                  <button
                    type="button"
                    onClick={handleExportBrandExcel}
                    className="inline-flex items-center rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5"
                  >
                    Xuat Excel
                  </button>
                </div>
                <div className="max-h-[340px] overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-white text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase">#</th>
                        <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase">Khách hàng</th>
                        <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase">Doanh thu</th>
                        <th className="px-4 py-2.5 text-center text-xs font-semibold uppercase">Số đơn</th>
                        <th className="px-4 py-2.5 text-center text-xs font-semibold uppercase">Số mã SP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {brandDetail.tableRows.map((r, idx) => (
                        <tr key={`${r.name}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 text-slate-500">{idx + 1}</td>
                          <td className="px-4 py-2.5 font-medium text-slate-700 max-w-[380px] truncate" title={r.name}>
                            <button
                              type="button"
                              className="text-left hover:text-indigo-600 hover:underline underline-offset-2"
                              onClick={() => {
                                setSelectedBrand(null);
                                setSelectedCustomer(r.name);
                              }}
                            >
                              {r.name}
                            </button>
                          </td>
                          <td className="px-4 py-2.5 text-right text-indigo-600 font-semibold">{numericShort(r.revenue)}</td>
                          <td className="px-4 py-2.5 text-center text-slate-600">{r.orders}</td>
                          <td className="px-4 py-2.5 text-center text-slate-600">{r.skus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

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
