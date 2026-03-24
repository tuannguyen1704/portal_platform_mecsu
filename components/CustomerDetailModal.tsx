"use client";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Chart } from "react-chartjs-2";
import { X } from "lucide-react";
import { commonOptions } from "@/components/Charts";
import { formatPeriodLabel, numericShort, toPeriodKey } from "@/lib/utils";
import * as XLSX from "xlsx";

type DashboardRow = {
  organization_name?: string;
  organization_id?: string | number;
  Main_Sale_Name?: string;
  SO_Sale_Name?: string;
  total?: number | string;
  order_id?: number | string;
  part_number?: string;
  brand_name?: string;
  order_date?: number | string;
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  customerName: string | null;
  sourceData: DashboardRow[];
  mode?: "month" | "quarter" | "year" | "all";
};

export default function CustomerDetailModal({
  isOpen,
  onClose,
  customerName,
  sourceData,
  mode = "month",
}: Props) {
  const [viewMode, setViewMode] = useState<"month" | "quarter" | "year">("month");

  const handleExportExcel = () => {
    if (!customerName || !detail) return;

    const rows: (string | number)[][] = [
      ["Khach hang", customerName],
      ["Ma KH", detail.orgId],
      ["Sale", detail.saleName],
      ["Tong doanh thu", detail.rev],
      ["So don hang", detail.orderCount],
      ["So ma SP da mua", detail.skuCount],
      [],
      ["LICH SU THEO KY"],
      ["Ky", "Doanh thu", "So don"],
      ...detail.labels.map((label, idx) => [
        formatPeriodLabel(label, viewMode),
        detail.revSeries[idx] || 0,
        detail.ordSeries[idx] || 0,
      ]),
      [],
      ["TOP 10 SAN PHAM THEO DOANH THU"],
      ["STT", "San pham", "Doanh thu", "So luong"],
      ...detail.topProducts.map((p, idx) => [idx + 1, p.name, p.rev, p.qty || 0]),
      [],
      ["TOP 10 THUONG HIEU THEO DOANH THU"],
      ["STT", "Thuong hieu", "Doanh thu", "So ma SP"],
      ...detail.topBrands.map((b, idx) => [idx + 1, b.name, b.rev, b.skuCount || 0]),
    ];

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [{ wch: 10 }, { wch: 45 }, { wch: 18 }, { wch: 14 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `KH ${String(customerName).slice(0, 20)}`);
    XLSX.writeFile(wb, `customer-${customerName}.xlsx`);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onEsc);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === "quarter" || mode === "year") {
      setViewMode(mode);
      return;
    }
    setViewMode("month");
  }, [isOpen, mode, customerName]);

  const detail = useMemo(() => {
    if (!customerName) {
      return null;
    }
    const rows = sourceData.filter(
      (r) => String(r.organization_name || "").trim() === customerName
    );

    const orderSet = new Set<string>();
    const skuSet = new Set<string>();
    const sales = new Set<string>();
    const orgIds = new Set<string>();
    const productMap: Record<string, { rev: number; qty: number }> = {};
    const brandMap: Record<string, { rev: number; skus: Set<string> }> = {};
    const periodMap: Record<string, { rev: number; ords: Set<string> }> = {};

    let rev = 0;
    rows.forEach((r) => {
      const amount = Number(r.total || 0);
      rev += amount;

      if (r.order_id) orderSet.add(String(r.order_id));
      if (r.part_number) {
        skuSet.add(r.part_number);
        if (!productMap[r.part_number]) productMap[r.part_number] = { rev: 0, qty: 0 };
        productMap[r.part_number].rev += amount;
        productMap[r.part_number].qty += 1;
      }
      if (r.brand_name) {
        if (!brandMap[r.brand_name]) brandMap[r.brand_name] = { rev: 0, skus: new Set<string>() };
        brandMap[r.brand_name].rev += amount;
        if (r.part_number) brandMap[r.brand_name].skus.add(r.part_number);
      }
      if (r.organization_id) orgIds.add(String(r.organization_id));

      const sale = String(r.Main_Sale_Name || r.SO_Sale_Name || "").trim();
      if (sale) sales.add(sale);

      const pk = toPeriodKey(Number(r.order_date) || Date.now(), viewMode);
      if (!periodMap[pk]) periodMap[pk] = { rev: 0, ords: new Set<string>() };
      periodMap[pk].rev += amount;
      if (r.order_id) periodMap[pk].ords.add(String(r.order_id));
    });

    const labels = Object.keys(periodMap).sort().slice(-12);
    const topProducts = Object.keys(productMap)
      .map((name) => ({ name, rev: productMap[name].rev, qty: productMap[name].qty }))
      .sort((a, b) => b.rev - a.rev)
      .slice(0, 10);
    const topBrands = Object.keys(brandMap)
      .map((name) => ({ name, rev: brandMap[name].rev, skuCount: brandMap[name].skus.size }))
      .sort((a, b) => b.rev - a.rev)
      .slice(0, 5);

    return {
      rows,
      rev,
      orderCount: orderSet.size,
      skuCount: skuSet.size,
      orgId: Array.from(orgIds)[0] || "--",
      saleName: Array.from(sales)[0] || "--",
      labels,
      revSeries: labels.map((l) => periodMap[l]?.rev || 0),
      ordSeries: labels.map((l) => periodMap[l]?.ords.size || 0),
      topProducts,
      topBrands,
    };
  }, [customerName, sourceData, viewMode]);

  if (!isOpen || !customerName || !detail) return null;

  return (
    <div className="fixed inset-0 z-[960]">
      <button
        onClick={onClose}
        aria-label="Đóng"
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px]"
      />

      <div className="absolute left-1/2 top-1/2 w-[min(980px,96vw)] max-h-[90vh] -translate-x-1/2 -translate-y-1/2 bg-white rounded-2xl shadow-[0_16px_48px_rgba(15,23,42,0.28)] border border-slate-200 overflow-hidden">
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 text-white px-5 py-3 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm md:text-base">{customerName}</h3>
            <p className="text-[11px] text-orange-100 mt-0.5">
              Mã KH: {detail.orgId} • Sale: {detail.saleName}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/customer-detail?id=${encodeURIComponent(detail.orgId)}&name=${encodeURIComponent(customerName)}`}
              className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/35 text-white text-xs font-semibold"
            >
              Chi tiết KH
            </Link>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 md:p-5 overflow-y-auto max-h-[calc(90vh-64px)] space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] text-slate-500">Doanh Thu</div>
              <div className="text-lg font-black text-slate-800">{numericShort(detail.rev)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-emerald-50 p-3">
              <div className="text-[11px] text-emerald-700">Đơn Hàng</div>
              <div className="text-lg font-black text-emerald-700">{detail.orderCount}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-violet-50 p-3">
              <div className="text-[11px] text-violet-700">Mã SP</div>
              <div className="text-lg font-black text-violet-700">{detail.skuCount}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-amber-50 p-3">
              <div className="text-[11px] text-amber-700">TB/Đơn</div>
              <div className="text-lg font-black text-amber-700">
                {detail.orderCount > 0 ? numericShort(detail.rev / detail.orderCount) : "0"}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 p-3 md:p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="text-xs font-semibold text-slate-600">Biểu Đồ Doanh Số</div>
              <div className="inline-flex items-center rounded-xl border border-slate-100/80 bg-slate-100/80 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("month")}
                  className={`px-3 py-1.5 text-xs rounded-lg font-semibold transition-colors ${viewMode === "month" ? "bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-indigo-600" : "text-slate-500 hover:bg-white/80 hover:text-slate-800"}`}
                >
                  Tháng
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("quarter")}
                  className={`px-3 py-1.5 text-xs rounded-lg font-semibold transition-colors ${viewMode === "quarter" ? "bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-indigo-600" : "text-slate-500 hover:bg-white/80 hover:text-slate-800"}`}
                >
                  Quý
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("year")}
                  className={`px-3 py-1.5 text-xs rounded-lg font-semibold transition-colors ${viewMode === "year" ? "bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-indigo-600" : "text-slate-500 hover:bg-white/80 hover:text-slate-800"}`}
                >
                  Năm
                </button>
              </div>
            </div>
            <div className="h-[240px]">
              <Chart
                type="bar"
                data={{
                  labels: detail.labels.map((l) => formatPeriodLabel(l, viewMode)),
                  datasets: [
                    {
                      type: "line" as const,
                      label: "Đơn hàng",
                      data: detail.ordSeries,
                      borderColor: "#0d9488",
                      backgroundColor: "transparent",
                      pointBackgroundColor: "#ffffff",
                      pointBorderColor: "#0f766e",
                      pointBorderWidth: 2,
                      pointRadius: 4,
                      pointHoverRadius: 6,
                      borderWidth: 2.5,
                      tension: 0.35,
                      yAxisID: "y1",
                      order: 1,
                    },
                    {
                      type: "bar" as const,
                      label: "Doanh thu",
                      data: detail.revSeries,
                      backgroundColor: "#6366f1",
                      hoverBackgroundColor: "#4f46e5",
                      borderRadius: 8,
                      borderSkipped: false,
                      maxBarThickness: 52,
                      barPercentage: 0.68,
                      categoryPercentage: 0.72,
                      borderColor: "rgba(255,255,255,0.25)",
                      borderWidth: 1,
                      yAxisID: "y",
                      order: 2,
                    },
                  ],
                }}
                options={{
                  ...commonOptions,
                  maintainAspectRatio: false,
                  interaction: { mode: "index" as const, intersect: false },
                  plugins: {
                    ...commonOptions.plugins,
                    legend: {
                      display: true,
                      position: "bottom" as const,
                      align: "center" as const,
                      labels: {
                        usePointStyle: true,
                        padding: 14,
                        boxWidth: 10,
                        boxHeight: 10,
                        font: { weight: 600, size: 11, family: "Inter" } as any,
                        color: "#64748b",
                      },
                    },
                  },
                  scales: {
                    x: {
                      grid: { display: false },
                      border: { display: false },
                      ticks: { color: "#64748b", font: { size: 10, weight: 600 } },
                    },
                    y: {
                      type: "linear" as const,
                      position: "left" as const,
                      beginAtZero: true,
                      grid: { color: "rgba(148,163,184,0.12)", lineWidth: 1 },
                      border: { display: false },
                      ticks: { color: "#6366f1", font: { size: 10, weight: 600 }, callback: (v: any) => numericShort(v) },
                    },
                    y1: {
                      type: "linear" as const,
                      position: "right" as const,
                      beginAtZero: true,
                      grid: { drawOnChartArea: false },
                      border: { display: false },
                      ticks: { color: "#0d9488", font: { size: 10, weight: 600 } },
                    },
                  },
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-100 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 text-xs font-semibold text-slate-600">Top 10 Sản Phẩm</div>
              <div className="max-h-[220px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-white border-b border-slate-100 text-slate-500">
                    <tr>
                      <th className="px-4 py-2 text-left">Sản phẩm</th>
                      <th className="px-4 py-2 text-right">Doanh thu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.topProducts.map((p) => (
                      <tr key={p.name}>
                        <td className="px-4 py-2 text-slate-700">{p.name}</td>
                        <td className="px-4 py-2 text-right text-blue-600 font-semibold">{numericShort(p.rev)}</td>
                      </tr>
                    ))}
                    {detail.topProducts.length === 0 && (
                      <tr>
                        <td className="px-4 py-3 text-slate-400" colSpan={2}>Không có dữ liệu.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 text-xs font-semibold text-slate-600">Top Thương Hiệu</div>
              <div className="max-h-[220px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-white border-b border-slate-100 text-slate-500">
                    <tr>
                      <th className="px-4 py-2 text-left">Thương hiệu</th>
                      <th className="px-4 py-2 text-right">Doanh thu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.topBrands.map((b) => (
                      <tr key={b.name}>
                        <td className="px-4 py-2 text-slate-700">{b.name}</td>
                        <td className="px-4 py-2 text-right text-violet-600 font-semibold">{numericShort(b.rev)}</td>
                      </tr>
                    ))}
                    {detail.topBrands.length === 0 && (
                      <tr>
                        <td className="px-4 py-3 text-slate-400" colSpan={2}>Không có dữ liệu.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              Xuat file Excel
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
            >
              Dong
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
