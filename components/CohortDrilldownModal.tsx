"use client";

import React, { useMemo } from "react";
import { X, Download } from "lucide-react";
import {
  addMonthsToPeriodKey,
  formatPeriodLabel,
  isDisplayCustomerName,
} from "@/lib/utils";

type Row = {
  organization_name?: string;
  organization_id?: string | number;
  FirstOrderDate?: number;
  order_date?: number;
  total?: number | string;
  order_id?: number | string;
};

export type CohortMetricType = "NRR" | "OR" | "CR";

function orderMonthKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatTr(value: number): string {
  if (!Number.isFinite(value) || value === 0) return "0 tr";
  return `${(value / 1e6).toFixed(1)} tr`;
}

function buildCustFirstMonth(data: Row[]): Record<string, string> {
  const custCohorts: Record<string, string> = {};
  data.forEach((r) => {
    const org = r.organization_name;
    if (!org) return;
    const firstDate = Number(r.FirstOrderDate || r.order_date);
    const d =
      Number.isFinite(firstDate) && firstDate > 0
        ? new Date(firstDate)
        : new Date();
    const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (!custCohorts[org] || mKey < custCohorts[org]) custCohorts[org] = mKey;
  });
  return custCohorts;
}

type DrilldownResult = {
  targetPk: string;
  pct: number;
  sumT0: number;
  sumTn: number;
  initialCustomers: number;
  activeTn: number;
  inactiveTn: number;
  tableRows: {
    orgId: string;
    name: string;
    v0: number;
    vn: number;
    display0: string;
    displayN: string;
    status: boolean;
  }[];
};

function computeDrilldown(
  data: Row[],
  cohortPk: string,
  tIndex: number,
  type: CohortMetricType
): DrilldownResult | null {
  const custFirst = buildCustFirstMonth(data);
  const orgs = Object.keys(custFirst).filter(
    (o) => custFirst[o] === cohortPk && isDisplayCustomerName(o)
  );
  if (orgs.length === 0) {
    return {
      targetPk: addMonthsToPeriodKey(cohortPk, tIndex),
      pct: 0,
      sumT0: 0,
      sumTn: 0,
      initialCustomers: 0,
      activeTn: 0,
      inactiveTn: 0,
      tableRows: [],
    };
  }

  const targetPk = addMonthsToPeriodKey(cohortPk, tIndex);

  const byOrg: Record<
    string,
    { rev0: number; revN: number; ord0: Set<string | number>; ordN: Set<string | number> }
  > = {};
  orgs.forEach((o) => {
    byOrg[o] = { rev0: 0, revN: 0, ord0: new Set(), ordN: new Set() };
  });

  data.forEach((r) => {
    const org = r.organization_name;
    if (!org || !byOrg[org]) return;
    const od = Number(r.order_date);
    if (!Number.isFinite(od)) return;
    const mk = orderMonthKey(od);
    const t = Number(r.total || 0);
    const oid = r.order_id;
    if (mk === cohortPk) {
      byOrg[org].rev0 += t;
      if (oid !== undefined && oid !== null) byOrg[org].ord0.add(oid);
    }
    if (mk === targetPk) {
      byOrg[org].revN += t;
      if (oid !== undefined && oid !== null) byOrg[org].ordN.add(oid);
    }
  });

  let baseR = 0,
    baseO = 0;
  orgs.forEach((o) => {
    baseR += byOrg[o].rev0;
    baseO += byOrg[o].ord0.size;
  });

  const baseC = orgs.length;

  let sumT0 = 0,
    sumTn = 0,
    pct = 0;
  if (type === "NRR") {
    sumT0 = baseR;
    orgs.forEach((o) => (sumTn += byOrg[o].revN));
    pct = baseR > 0 ? Math.round((sumTn / baseR) * 100) : 0;
    if (tIndex === 0) pct = 100;
  } else if (type === "OR") {
    sumT0 = baseO;
    orgs.forEach((o) => (sumTn += byOrg[o].ordN.size));
    pct = baseO > 0 ? Math.round((sumTn / baseO) * 100) : 0;
    if (tIndex === 0) pct = 100;
  } else {
    sumT0 = baseC;
    let active = 0;
    orgs.forEach((o) => {
      if (tIndex === 0) active += 1;
      else if (byOrg[o].revN > 0 || byOrg[o].ordN.size > 0) active += 1;
    });
    sumTn = active;
    pct = baseC > 0 ? Math.round((active / baseC) * 100) : 0;
    if (tIndex === 0) pct = 100;
  }

  let activeTn = 0;
  orgs.forEach((o) => {
    const row = byOrg[o];
    if (type === "CR") {
      if (tIndex === 0) activeTn += 1;
      else if (row.revN > 0 || row.ordN.size > 0) activeTn += 1;
    } else if (type === "NRR") {
      if (row.revN > 0) activeTn += 1;
    } else {
      if (row.ordN.size > 0) activeTn += 1;
    }
  });

  const inactiveTn = orgs.length - activeTn;

  const tableRows = orgs
    .map((name) => {
      const row = byOrg[name];
      const orgId = String(
        data.find((r) => r.organization_name === name)?.organization_id ?? ""
      );
      let v0 = 0,
        vn = 0,
        display0 = "",
        displayN = "",
        status = false;

      if (type === "NRR") {
        v0 = row.rev0;
        vn = row.revN;
        display0 = formatTr(v0);
        displayN = formatTr(vn);
        status = vn > 0;
      } else if (type === "OR") {
        v0 = row.ord0.size;
        vn = row.ordN.size;
        display0 = `${v0}`;
        displayN = `${vn}`;
        status = vn > 0;
      } else {
        v0 = row.rev0 > 0 || row.ord0.size > 0 ? 1 : 0;
        vn =
          tIndex === 0
            ? v0
            : row.revN > 0 || row.ordN.size > 0
              ? 1
              : 0;
        display0 = v0 ? "Có" : "Không";
        displayN = vn ? "Có" : "Không";
        status = vn > 0;
      }

      return { orgId, name, v0, vn, display0, displayN, status };
    })
    .sort((a, b) => b.v0 - a.v0);

  return {
    targetPk,
    pct,
    sumT0,
    sumTn,
    initialCustomers: orgs.length,
    activeTn,
    inactiveTn,
    tableRows,
  };
}

function exportCsv(
  type: CohortMetricType,
  rows: DrilldownResult["tableRows"]
) {
  const h0 =
    type === "NRR" ? "T0 (tr)" : type === "OR" ? "Đơn T0" : "T0";
  const hn =
    type === "NRR" ? `T+n (tr)` : type === "OR" ? "Đơn T+n" : "T+n";
  const header = ["STT", "Mã KH", "Tên khách hàng", h0, hn, "Trạng thái"];
  const lines = [header.join(",")];
  rows.forEach((r, i) => {
    const status = r.status ? "Có" : "Không";
    const name = `"${String(r.name).replace(/"/g, '""')}"`;
    lines.push(
      [i + 1, r.orgId, name, r.display0, r.displayN, status].join(",")
    );
  });
  const blob = new Blob(["\ufeff" + lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cohort-drilldown.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

type Props = {
  open: boolean;
  onClose: () => void;
  cohortPk: string;
  tIndex: number;
  metricType: CohortMetricType;
  sourceData: Row[];
  onCustomerClick: (customerName: string) => void;
};

export default function CohortDrilldownModal({
  open,
  onClose,
  cohortPk,
  tIndex,
  metricType,
  sourceData,
  onCustomerClick,
}: Props) {
  const detail = useMemo(
    () => computeDrilldown(sourceData, cohortPk, tIndex, metricType),
    [sourceData, cohortPk, tIndex, metricType]
  );

  if (!open || !detail) return null;

  const modeMonth = "month" as const;
  const labelC = formatPeriodLabel(cohortPk, modeMonth);
  const labelT = formatPeriodLabel(detail.targetPk, modeMonth);
  const shortC = labelC.replace(/^Tháng\s+/i, "");
  const shortT = labelT.replace(/^Tháng\s+/i, "");

  const titleBase =
    metricType === "NRR"
      ? "Doanh Thu (NRR)"
      : metricType === "OR"
        ? "Đơn hàng (OR)"
        : "Khách hàng (CR)";

  const cardT0 =
    metricType === "NRR"
      ? formatTr(detail.sumT0)
      : metricType === "OR"
        ? `${Math.round(detail.sumT0)}`
        : `${detail.initialCustomers}`;
  const cardTn =
    metricType === "NRR"
      ? formatTr(detail.sumTn)
      : metricType === "OR"
        ? `${Math.round(detail.sumTn)}`
        : `${Math.round(detail.sumTn)}`;

  return (
    <div className="fixed inset-0 z-[950] flex items-center justify-center p-4 sm:p-6">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        aria-label="Đóng"
        onClick={onClose}
      />
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[min(92vh,900px)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="bg-emerald-600 text-white px-5 py-4 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-lg sm:text-xl font-bold">
              {titleBase} - T+{tIndex}
            </h2>
            <p className="text-sm text-emerald-100 mt-1">
              {labelC} → {labelT}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/15 transition-colors"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
              <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                T0 ({shortC})
              </div>
              <div className="text-xl font-bold text-blue-600 mt-1">
                {cardT0}
                {metricType === "OR" ? " đơn" : metricType === "NRR" ? "" : " KH"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
              <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                T+{tIndex} ({shortT})
              </div>
              <div className="text-xl font-bold text-emerald-600 mt-1">
                {cardTn}
                {metricType === "OR" ? " đơn" : metricType === "NRR" ? "" : " KH"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
              <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                % Retention
              </div>
              <div className="text-xl font-bold text-orange-500 mt-1">
                {detail.pct}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
              <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                Tổng KH ban đầu
              </div>
              <div className="text-xl font-bold text-violet-600 mt-1">
                {detail.initialCustomers}
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
              <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                Đã mua lại
              </div>
              <div className="text-xl font-bold text-emerald-600 mt-1">
                {detail.activeTn}
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
              <div className="text-xs text-slate-500 font-semibold uppercase tracking-wide">
                Chưa mua lại
              </div>
              <div className="text-xl font-bold text-red-500 mt-1">
                {detail.inactiveTn}
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-bold text-slate-800 mb-3">Danh sách khách hàng</h3>
            <div className="border border-slate-200 rounded-xl overflow-hidden overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[640px]">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 w-12">#</th>
                    <th className="px-4 py-3">Mã KH</th>
                    <th className="px-4 py-3 min-w-[200px]">Tên khách hàng</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      T0 ({shortC})
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      T+{tIndex} ({shortT})
                    </th>
                    <th className="px-4 py-3 text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.tableRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        Không có khách hàng trong cohort này.
                      </td>
                    </tr>
                  ) : (
                    detail.tableRows.map((r, i) => (
                      <tr key={r.name} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 text-slate-500">{i + 1}</td>
                        <td className="px-4 py-3 text-slate-600">{r.orgId || "—"}</td>
                        <td className="px-4 py-3 font-medium text-slate-800 max-w-xs">
                          <button
                            type="button"
                            className="text-left text-indigo-600 hover:underline underline-offset-2"
                            onClick={() => {
                              onClose();
                              onCustomerClick(r.name);
                            }}
                          >
                            {r.name}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-800">
                          {r.display0}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-800">
                          {r.displayN}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {r.status ? (
                            <span className="inline-block bg-emerald-50 text-emerald-700 text-xs font-semibold px-2.5 py-1 rounded-lg border border-emerald-100">
                              Có
                            </span>
                          ) : (
                            <span className="inline-block bg-slate-100 text-slate-500 text-xs font-semibold px-2.5 py-1 rounded-lg">
                              Không
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={() => exportCsv(metricType, detail.tableRows)}
            disabled={detail.tableRows.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:pointer-events-none"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
