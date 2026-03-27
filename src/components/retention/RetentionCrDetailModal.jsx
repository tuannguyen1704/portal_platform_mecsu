/**
 * Popup chi tiết ô CUSTOMER RETENTION (CR) — 6 KPI + bảng KH (theo VARIN).
 */

import { createPortal } from "react-dom";
import { formatNumber } from "../../utils/formatters";

export default function RetentionCrDetailModal({
  open,
  onClose,
  lag,
  detail,
  /** (row: { id, name }) => void — mở popup công ty (KPI + biểu đồ theo kỳ CR) */
  onCustomerRowClick,
}) {
  if (!open || !detail) return null;

  const {
    rows,
    baselineLabel,
    retentionLabel,
    periodDesc,
    baselineCustomers,
    retentionCustomers,
    inactiveCustomers,
    retentionPct,
    isBeyondData,
  } = detail;

  const pctRounded = Math.round(retentionPct);
  const title = `Khách Hàng (CR) - T+${lag}`;

  const exportCsv = () => {
    const BOM = "\uFEFF";
    let csv =
      BOM +
      `ID,Tên khách hàng,T0 (${baselineLabel}),T+${lag} (${retentionLabel}),Trạng thái\n`;
    for (const r of rows) {
      const name = String(r.name).replace(/"/g, '""');
      const status = r.isActive ? "Có" : "Không";
      csv += `${r.id},"${name}",${r.baselineCell},${r.retentionCell},${status}\n`;
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `retention_cr_${baselineLabel.replace(/\//g, "-")}_T${lag}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const el = (
    <div
      className="modal-overlay active retention-cr-modal-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-content retention-cr-modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="retention-cr-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="modal-header retention-cr-modal-header"
          style={{
            background: "linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)",
          }}
        >
          <div>
            <h2 id="retention-cr-modal-title" className="text-xl font-bold">
              {title}
            </h2>
            <p className="text-sm text-white/90 mt-1">{periodDesc}</p>
            {isBeyondData ? (
              <p className="text-xs text-white/80 mt-1">
                Kỳ T+{lag} vượt phạm vi dữ liệu — retention hiển thị 0%.
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Đóng"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="modal-body retention-cr-modal-body">
          <div className="retention-cr-kpi-grid">
            <div className="retention-cr-kpi retention-cr-kpi--blue">
              <div className="retention-cr-kpi__label">T0 ({baselineLabel})</div>
              <div className="retention-cr-kpi__value">
                {formatNumber(baselineCustomers, 0)} KH
              </div>
            </div>
            <div className="retention-cr-kpi retention-cr-kpi--green">
              <div className="retention-cr-kpi__label">
                T+{lag} ({retentionLabel})
              </div>
              <div className="retention-cr-kpi__value">
                {formatNumber(retentionCustomers, 0)} KH
              </div>
            </div>
            <div className="retention-cr-kpi retention-cr-kpi--orange">
              <div className="retention-cr-kpi__label">% Retention</div>
              <div className="retention-cr-kpi__value">{pctRounded}%</div>
            </div>
            <div className="retention-cr-kpi retention-cr-kpi--purple">
              <div className="retention-cr-kpi__label">Tổng KH ban đầu</div>
              <div className="retention-cr-kpi__value">
                {formatNumber(baselineCustomers, 0)}
              </div>
            </div>
            <div className="retention-cr-kpi retention-cr-kpi--emerald">
              <div className="retention-cr-kpi__label">Đã mua lại</div>
              <div className="retention-cr-kpi__value">
                {formatNumber(retentionCustomers, 0)}
              </div>
            </div>
            <div className="retention-cr-kpi retention-cr-kpi--red">
              <div className="retention-cr-kpi__label">Chưa mua lại</div>
              <div className="retention-cr-kpi__value">
                {formatNumber(inactiveCustomers, 0)}
              </div>
            </div>
          </div>

          <div className="mt-6">
            <h4 className="text-sm font-semibold text-slate-700 mb-3">
              Danh sách khách hàng
              {onCustomerRowClick ? (
                <span className="ml-2 font-normal text-slate-500">
                  — nhấn dòng để xem chi tiết công ty (theo kỳ CR)
                </span>
              ) : null}
            </h4>
            <div className="retention-cr-table-scroll">
              <table className="retention-cr-customer-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Tên khách hàng</th>
                    <th className="text-right">T0 ({baselineLabel})</th>
                    <th className="text-right">
                      T+{lag} ({retentionLabel})
                    </th>
                    <th className="text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      role={onCustomerRowClick ? "button" : undefined}
                      tabIndex={onCustomerRowClick ? 0 : undefined}
                      className={`${r.isActive ? "" : "retention-cr-row--inactive"}${onCustomerRowClick ? " retention-cr-row--clickable" : ""}`}
                      onClick={
                        onCustomerRowClick
                          ? () => onCustomerRowClick({ id: r.id, name: r.name })
                          : undefined
                      }
                      onKeyDown={
                        onCustomerRowClick
                          ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onCustomerRowClick({ id: r.id, name: r.name });
                              }
                            }
                          : undefined
                      }
                    >
                      <td className="font-mono text-xs">{r.id}</td>
                      <td className="text-slate-800">{r.name}</td>
                      <td className="text-right tabular-nums">{r.baselineCell}</td>
                      <td
                        className={`text-right tabular-nums ${r.isActive ? "" : "text-slate-400"}`}
                      >
                        {r.isActive ? r.retentionCell : "—"}
                      </td>
                      <td className="text-center">
                        <span
                          className={
                            r.isActive
                              ? "retention-cr-badge retention-cr-badge--yes"
                              : "retention-cr-badge retention-cr-badge--no"
                          }
                        >
                          {r.isActive ? "Có" : "Không"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-200">
            <button
              type="button"
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium"
              onClick={exportCsv}
            >
              Export CSV
            </button>
            <button
              type="button"
              className="px-4 py-2 bg-slate-200 text-slate-800 rounded-lg hover:bg-slate-300 text-sm font-medium"
              onClick={onClose}
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(el, document.body);
}
