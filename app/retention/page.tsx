"use client";
import React, { useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { useDashboardData } from "@/hooks/useDashboardData";
import { toPeriodKey, numericShort } from "@/lib/utils";
import { RotateCcw, Filter, Users, BarChart3, ShoppingCart, UserRoundCheck } from "lucide-react";

type RetentionType = "NRR" | "OR" | "CR";

function HeatmapTable({
  title,
  subtitle,
  accentClass,
  data,
  type,
}: {
  title: string;
  subtitle: string;
  accentClass: string;
  data: any[];
  type: RetentionType;
}) {
  const [drilldown, setDrilldown] = useState<{
    cohort: string;
    offset: number;
    pct: number;
    baseTotal: number;
    targetTotal: number;
    rows: Array<{ org: string; baseValue: number; targetValue: number; status: "Đã mua lại" | "Chưa mua lại" }>;
  } | null>(null);

  const iconByType = {
    NRR: BarChart3,
    OR: ShoppingCart,
    CR: UserRoundCheck,
  } as const;
  const Icon = iconByType[type];

  const cohorts = useMemo(() => {
    const firstByOrg: Record<string, number> = {};
    data.forEach((r) => {
      const org = String(r.organization_name || "").trim();
      if (!org) return;
      const first = Number(r.FirstOrderDate || r.order_date);
      if (!Number.isFinite(first) || first <= 0) return;
      if (!firstByOrg[org] || first < firstByOrg[org]) firstByOrg[org] = first;
    });

    const monthKey = (t: number) => {
      const d = new Date(t);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    };

    const stats: Record<
      string,
      {
        baseRev: number;
        baseCust: Set<string>;
        byOffset: Record<number, { rev: number; ordSet: Set<number>; cust: Set<string> }>;
      }
    > = {};
    const rowsByCohortOffset: Record<string, Record<number, any[]>> = {};

    data.forEach((r) => {
      const org = String(r.organization_name || "").trim();
      if (!org || !firstByOrg[org]) return;
      const orderDate = Number(r.order_date);
      if (!Number.isFinite(orderDate) || orderDate <= 0) return;

      const c = monthKey(firstByOrg[org]);
      const o = monthKey(orderDate);
      const [cY, cM] = c.split("-").map(Number);
      const [oY, oM] = o.split("-").map(Number);
      const offset = (oY - cY) * 12 + (oM - cM);
      if (offset < 0 || offset > 11) return;

      if (!stats[c]) {
        stats[c] = { baseRev: 0, baseCust: new Set(), byOffset: {} };
      }
      if (!stats[c].byOffset[offset]) {
        stats[c].byOffset[offset] = { rev: 0, ordSet: new Set(), cust: new Set() };
      }
      if (!rowsByCohortOffset[c]) rowsByCohortOffset[c] = {};
      if (!rowsByCohortOffset[c][offset]) rowsByCohortOffset[c][offset] = [];
      rowsByCohortOffset[c][offset].push(r);

      const row = stats[c].byOffset[offset];
      const rev = Number(r.total || 0);
      row.rev += rev;
      if (r.order_id) row.ordSet.add(r.order_id);
      row.cust.add(org);

      if (offset === 0) {
        stats[c].baseRev += rev;
        stats[c].baseCust.add(org);
      }
    });

    const labels = Object.keys(stats).sort().slice(-12);
    const avg = (() => {
      const values: number[] = [];
      labels.forEach((c) => {
        const s = stats[c];
        for (let i = 1; i <= 11; i++) {
          const t = s.byOffset[i];
          if (!t) continue;
          if (type === "NRR" && s.baseRev > 0) values.push((t.rev / s.baseRev) * 100);
          if (type === "OR" && s.baseCust.size > 0) values.push((t.cust.size / s.baseCust.size) * 100);
          if (type === "CR" && s.baseCust.size > 0) values.push((t.cust.size / s.baseCust.size) * 100);
        }
      });
      if (values.length === 0) return 0;
      return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
    })();

    return { labels, stats, avg, rowsByCohortOffset };
  }, [data, type]);

  const openDrilldown = (cohortKey: string, offset: number, pct: number) => {
    const s = cohorts.stats[cohortKey];
    if (!s) return;

    const baseRows = cohorts.rowsByCohortOffset[cohortKey]?.[0] || [];
    const targetRows = cohorts.rowsByCohortOffset[cohortKey]?.[offset] || [];
    const baseByOrg: Record<string, number> = {};
    const targetByOrg: Record<string, number> = {};

    if (type === "NRR") {
      baseRows.forEach((r: any) => {
        const org = String(r.organization_name || "").trim();
        if (!org) return;
        baseByOrg[org] = (baseByOrg[org] || 0) + Number(r.total || 0);
      });
      targetRows.forEach((r: any) => {
        const org = String(r.organization_name || "").trim();
        if (!org) return;
        targetByOrg[org] = (targetByOrg[org] || 0) + Number(r.total || 0);
      });
    } else if (type === "OR") {
      const baseOrdByOrg: Record<string, Set<number>> = {};
      const targetOrdByOrg: Record<string, Set<number>> = {};
      baseRows.forEach((r: any) => {
        const org = String(r.organization_name || "").trim();
        if (!org) return;
        if (!baseOrdByOrg[org]) baseOrdByOrg[org] = new Set<number>();
        if (r.order_id) baseOrdByOrg[org].add(r.order_id);
      });
      targetRows.forEach((r: any) => {
        const org = String(r.organization_name || "").trim();
        if (!org) return;
        if (!targetOrdByOrg[org]) targetOrdByOrg[org] = new Set<number>();
        if (r.order_id) targetOrdByOrg[org].add(r.order_id);
      });
      // OR định nghĩa theo tỷ lệ KH có đơn ở T+n (<=100%)
      Object.keys(baseOrdByOrg).forEach((org) => { baseByOrg[org] = 1; });
      Object.keys(targetOrdByOrg).forEach((org) => { targetByOrg[org] = targetOrdByOrg[org].size > 0 ? 1 : 0; });
    } else {
      baseRows.forEach((r: any) => {
        const org = String(r.organization_name || "").trim();
        if (!org) return;
        baseByOrg[org] = 1;
      });
      targetRows.forEach((r: any) => {
        const org = String(r.organization_name || "").trim();
        if (!org) return;
        targetByOrg[org] = 1;
      });
    }

    const orgs = Object.keys(baseByOrg).sort((a, b) => a.localeCompare(b));
    const rows = orgs.map((org) => {
      const baseValue = Number(baseByOrg[org] || 0);
      const targetValue = Number(targetByOrg[org] || 0);
      return {
        org,
        baseValue,
        targetValue,
        status: targetValue > 0 ? "Đã mua lại" : "Chưa mua lại",
      } as const;
    });

    const target = s.byOffset[offset];
    const baseTotal = type === "NRR" ? s.baseRev : s.baseCust.size;
    const targetTotal = type === "NRR" ? Number(target?.rev || 0) : Number(target?.cust.size || 0);

    setDrilldown({ cohort: cohortKey, offset, pct, baseTotal, targetTotal, rows });
  };

  const exportCsv = () => {
    if (!drilldown) return;
    const header = ["ID", "Tên khách hàng", "T0", `T+${drilldown.offset}`, "Trạng thái"];
    const lines = [header.join(",")];
    drilldown.rows.forEach((r, idx) => {
      const row = [String(idx + 1), `"${r.org.replace(/"/g, '""')}"`, String(r.baseValue), String(r.targetValue), r.status];
      lines.push(row.join(","));
    });
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${type}-T${drilldown.offset}-${drilldown.cohort}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const monthLabel = (key: string) => {
    const [y, m] = key.split("-").map(Number);
    if (!y || !m) return key;
    return `Tháng ${m}/${y}`;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
      <div className={`px-4 py-3 border-b border-slate-100 ${accentClass}`}>
        <div className="font-bold text-sm flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-white/70 border border-white/80">
            <Icon className="w-3.5 h-3.5" />
          </span>
          {title} ~ AVG: {cohorts.avg}%
        </div>
        <div className="text-xs opacity-80">{subtitle}</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs min-w-[980px]">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-3 py-2 text-left">Cohort</th>
              <th className="px-3 py-2 text-right">{type === "NRR" ? "DT (T0)" : "KH (T0)"}</th>
              {Array.from({ length: 12 }).map((_, i) => (
                <th key={i} className="px-2 py-2 text-center">T+{i}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cohorts.labels.map((c) => {
              const s = cohorts.stats[c];
              const [y, m] = c.split("-").map(Number);
              const baseLabel =
                type === "NRR"
                  ? numericShort(s.baseRev)
                  : type === "OR"
                  ? `${s.baseCust.size} KH`
                  : `${s.baseCust.size} KH`;
              return (
                <tr key={c}>
                  <td className="px-3 py-2 font-medium text-slate-700">Th{m}/{y}</td>
                  <td className="px-3 py-2 text-right text-slate-500">{baseLabel}</td>
                  {Array.from({ length: 12 }).map((_, i) => {
                    let pct = 0;
                    const t = s.byOffset[i];
                    if (t) {
                      if (type === "NRR" && s.baseRev > 0) pct = Math.round((t.rev / s.baseRev) * 100);
                      if (type === "OR" && s.baseCust.size > 0) pct = Math.round((t.cust.size / s.baseCust.size) * 100);
                      if (type === "CR" && s.baseCust.size > 0) pct = i === 0 ? 100 : Math.round((t.cust.size / s.baseCust.size) * 100);
                    }
                    if (i === 0 && (type === "NRR" || type === "OR")) pct = 100;

                    let bg = "bg-gray-50 text-gray-400";
                    if (pct >= 100) bg = "bg-blue-900 text-white";
                    else if (pct >= 80) bg = "bg-blue-700 text-white";
                    else if (pct >= 60) bg = "bg-blue-500 text-white";
                    else if (pct >= 40) bg = "bg-cyan-400 text-white";
                    else if (pct > 0) bg = "bg-lime-200 text-slate-700";

                    return (
                      <td key={i} className="px-1 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => openDrilldown(c, i, pct)}
                          className={`rounded-md py-1 font-semibold w-full transition hover:brightness-95 ${bg} ${i > 0 ? "cursor-pointer" : "cursor-default"}`}
                        >
                          {pct}%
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

      {drilldown && (
        <div className="fixed inset-0 z-[60] bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
            <div className={`px-5 py-4 text-white ${type === "NRR" ? "bg-emerald-600" : type === "OR" ? "bg-blue-600" : "bg-violet-600"}`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold">{title} - T+{drilldown.offset}</p>
                  <p className="text-xs text-white/90">
                    {monthLabel(drilldown.cohort)} - {monthLabel(`${Number(drilldown.cohort.split("-")[0]) + Math.floor((Number(drilldown.cohort.split("-")[1]) - 1 + drilldown.offset) / 12)}-${String(((Number(drilldown.cohort.split("-")[1]) - 1 + drilldown.offset) % 12) + 1).padStart(2, "0")}`)}
                  </p>
                </div>
                <button onClick={() => setDrilldown(null)} className="px-2 py-1 rounded-md bg-white/15 hover:bg-white/25 text-sm">✕</button>
              </div>
            </div>

            <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 bg-blue-50 px-4 py-3">
                <p className="text-xs text-slate-500">T0 ({monthLabel(drilldown.cohort).replace("Tháng ", "")})</p>
                <p className="text-lg font-bold text-slate-800">{type === "NRR" ? numericShort(drilldown.baseTotal) : numericShort(drilldown.baseTotal)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-emerald-50 px-4 py-3">
                <p className="text-xs text-slate-500">T+{drilldown.offset}</p>
                <p className="text-lg font-bold text-emerald-700">{type === "NRR" ? numericShort(drilldown.targetTotal) : numericShort(drilldown.targetTotal)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-amber-50 px-4 py-3">
                <p className="text-xs text-slate-500">% Retention</p>
                <p className="text-lg font-bold text-amber-700">{drilldown.pct}%</p>
              </div>
            </div>

            <div className="px-4 pb-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 bg-violet-50 px-4 py-3">
                <p className="text-xs text-slate-500">Tổng KH ban đầu</p>
                <p className="text-xl font-bold text-violet-700">{drilldown.rows.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-emerald-50 px-4 py-3">
                <p className="text-xs text-slate-500">Đã mua lại</p>
                <p className="text-xl font-bold text-emerald-700">{drilldown.rows.filter((r) => r.status === "Đã mua lại").length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-rose-50 px-4 py-3">
                <p className="text-xs text-slate-500">Chưa mua lại</p>
                <p className="text-xl font-bold text-rose-700">{drilldown.rows.filter((r) => r.status === "Chưa mua lại").length}</p>
              </div>
            </div>

            <div className="px-4 pb-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-semibold text-slate-700">Danh sách khách hàng</p>
              </div>
              <div className="max-h-[320px] overflow-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left">ID</th>
                      <th className="px-3 py-2 text-left">Tên khách hàng</th>
                      <th className="px-3 py-2 text-right">T0</th>
                      <th className="px-3 py-2 text-right">T+{drilldown.offset}</th>
                      <th className="px-3 py-2 text-center">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {drilldown.rows.map((r, idx) => (
                      <tr key={`${r.org}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                        <td className="px-3 py-2 font-medium text-slate-700">{r.org}</td>
                        <td className="px-3 py-2 text-right text-slate-600">{numericShort(r.baseValue)}</td>
                        <td className="px-3 py-2 text-right text-slate-600">{numericShort(r.targetValue)}</td>
                        <td className="px-3 py-2 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${r.status === "Đã mua lại" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                            {r.status === "Đã mua lại" ? "Có" : "Không"}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {drilldown.rows.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-slate-400">Không có dữ liệu chi tiết</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end items-center gap-2 mt-3">
                <button onClick={exportCsv} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">Export CSV</button>
                <button onClick={() => setDrilldown(null)} className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200">Đóng</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RetentionPage() {
  const { data, loading, error, retry } = useDashboardData();
  const [customerScope, setCustomerScope] = useState<"all" | "new">("all");
  const [windowSize, setWindowSize] = useState<"12" | "6" | "all">("12");

  const scopedData = useMemo(() => {
    let minTs = 0;
    if (windowSize !== "all") {
      const maxMonths = windowSize === "6" ? 6 : 12;
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const minDate = new Date(monthStart);
      minDate.setMonth(minDate.getMonth() - (maxMonths - 1));
      minTs = minDate.getTime();
    }
    const minTsForNew =
      windowSize === "all"
        ? (() => {
            const now = new Date();
            const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
            const d = new Date(monthStart);
            d.setMonth(d.getMonth() - 11); // mặc định "KH mới" trong 12 tháng gần nhất
            return d.getTime();
          })()
        : minTs;

    // "KH mới": chọn theo cohort tháng đầu mua (FirstOrderDate nằm trong window),
    // nhưng vẫn giữ toàn bộ dòng giao dịch của các KH đó để tính T+n đúng.
    let rows = data;
    if (customerScope === "new") {
      const newCustomerSet = new Set<string>();
      data.forEach((r) => {
        const org = String(r.organization_name || "").trim();
        const first = Number(r.FirstOrderDate);
        if (!org || !Number.isFinite(first) || first <= 0) return;
        if (first >= minTsForNew) newCustomerSet.add(org);
      });
      rows = rows.filter((r) => newCustomerSet.has(String(r.organization_name || "").trim()));
    }

    if (windowSize !== "all") {
      rows = rows.filter((r) => Number(r.order_date) >= minTs);
    }

    return rows;
  }, [data, customerScope, windowSize]);

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[#f1f5f9] text-slate-500 font-medium">Đang tải retention...</div>;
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
      <main className="content w-full overflow-y-auto bg-slate-50 p-4 md:p-6">
        <header className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-800">Phân Tích Retention</h1>
              <p className="text-sm text-slate-500">Cohort analysis - Tỷ lệ giữ chân khách hàng năm 2026</p>
            </div>
          </div>
        </header>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-slate-800 flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100">
                <BarChart3 className="w-4 h-4" />
              </span>
              VARIN - Tổng Hợp - Khách Hàng {customerScope === "new" ? "Mới" : "Toàn Bộ"}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* Lọc KH mới / Toàn bộ — UI dạng nút như ảnh */}
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 shadow-sm">
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 shrink-0">
                  <Filter className="w-3.5 h-3.5 text-slate-500" />
                  Lọc:
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCustomerScope("new")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      customerScope === "new"
                        ? "bg-emerald-500 text-white shadow-sm"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    KH mới
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerScope("all")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      customerScope === "all"
                        ? "bg-emerald-500 text-white shadow-sm"
                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    Toàn bộ
                  </button>
                </div>
              </div>
              <select value={windowSize} onChange={(e) => setWindowSize(e.target.value as any)} className="text-xs border rounded-md px-2 py-1 bg-white">
                <option value="12">12 tháng</option>
                <option value="6">6 tháng</option>
                <option value="all">Tất cả</option>
              </select>
            </div>
          </div>

          <div className="p-4 grid grid-cols-1 lg:grid-cols-[220px,1fr] gap-4">
            <aside className="border border-slate-100 rounded-xl p-3 bg-slate-50/60 h-fit">
              <div className="text-xs font-bold text-slate-500 mb-2 uppercase flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Phạm vi
              </div>
              <div className="space-y-1">
                <div className="w-full text-left px-3 py-2 rounded-md text-sm flex items-center justify-between bg-blue-600 text-white">
                  <span className="inline-flex items-center gap-1.5">Tổng Hợp</span>
                  <span className="text-xs text-blue-100">{scopedData.length}</span>
                </div>
              </div>
            </aside>

            <section className="space-y-4">
              <HeatmapTable
                title="NET REVENUE RETENTION (NRR)"
                subtitle="% Doanh thu so với T0"
                accentClass="bg-emerald-50 text-emerald-700"
                data={scopedData}
                type="NRR"
              />
              <HeatmapTable
                title="ORDER RETENTION (OR)"
                subtitle="% KH có đơn so với T0"
                accentClass="bg-blue-50 text-blue-700"
                data={scopedData}
                type="OR"
              />
              <HeatmapTable
                title="CUSTOMER RETENTION (CR)"
                subtitle="% KH quay lại"
                accentClass="bg-violet-50 text-violet-700"
                data={scopedData}
                type="CR"
              />
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

