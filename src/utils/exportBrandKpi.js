import * as XLSX from "xlsx";

/** Format period string from filters for the report header */
function periodLabelForExport(filters) {
  const { periodType, periodValue, year } = filters;
  if (periodType === "year") return `Năm: ${year ?? ""}`;
  if (periodType === "month" && periodValue) return `Tháng: ${periodValue}`;
  if (periodType === "quarter" && periodValue) return `Quý: ${periodValue}`;
  if (periodType === "day" && periodValue) return `Ngày: ${periodValue}`;
  return `Năm: ${year ?? ""}`;
}

/** Format revenue for Excel — plain number (stored as number, not string) */
function formatRevenueNum(v) {
  return Math.round(Number(v) || 0);
}

/**
 * Export brand KPI modal data as a formatted Excel file.
 *
 * Sheet 1 – "Báo Cáo": header + customer table (mirrors the CSV the user shared).
 * Sheet 2 – "Chi Tiết Đơn Hàng": raw rows for the brand (SKU-level).
 *
 * @param {object} opts
 * @param {string}   opts.brandName
 * @param {object}   opts.filters      — global filters (for period label)
 * @param {object}   opts.metrics     — { revenue, customers, orders, skus }
 * @param {Array}    opts.customerRows — result of buildCustomerRowsForBrandSubset
 * @param {Array}    opts.brandRows   — raw rows filtered by brand (for sheet 2)
 */
export function exportBrandKpiExcel({ brandName, filters, metrics, customerRows, brandRows }) {
  const period = periodLabelForExport(filters);

  // ── Sheet 1: Báo Cáo ─────────────────────────────────────────────────────────
  const reportRows = [
    [`Thương hiệu: ${brandName ?? ""}`],
    [`Kỳ: ${period.replace("Tháng: ", "").replace("Quý: ", "").replace("Năm: ", "").replace("Ngày: ", "")}`],
    [],
    [`Tổng doanh thu: ${formatRevenueNum(metrics.revenue)}`],
    [`Số khách hàng: ${metrics.customers}`],
    [`Số mã SP: ${metrics.skus}`],
    [`Số đơn hàng: ${metrics.orders}`],
    [],
    ["STT", "Khách hàng", "Doanh thu", "Số đơn", "Số mã SP"],
    ...customerRows.map((r, i) => [
      i + 1,
      r.name,
      formatRevenueNum(r.revenue),
      r.orders,
      r.skus,
    ]),
  ];

  const ws1 = XLSX.utils.aoa_to_sheet(reportRows);

  // Column widths for sheet 1
  ws1["!cols"] = [
    { wch: 5 },   // STT
    { wch: 50 },  // Khách hàng
    { wch: 18 },  // Doanh thu
    { wch: 10 },  // Số đơn
    { wch: 12 },  // Số mã SP
  ];

  // Number format for Doanh thu column (column C = index 2)
  const revenueCol = "C";
  customerRows.forEach((_, i) => {
    const cellAddr = `${revenueCol}${i + 10}`; // header is row 9, data starts row 10
    if (ws1[cellAddr]) {
      ws1[cellAddr].z = "#,##0";
    }
  });

  // ── Sheet 2: Chi Tiết Đơn Hàng (raw rows) ───────────────────────────────────
  const detailRows = brandRows.map((r) => ({
    "Mã đơn":      r.order_id    ?? "",
    "Khách hàng":  r.organization_name ?? "",
    "Ngày đặt":    r.order_date  ?? "",
    "Mã SP":       r.part_id     ?? r.part_number ?? "",
    "Tên SP":      r.product_name ?? "",
    "Thương hiệu": r.brand_name  ?? brandName ?? "",
    "Số lượng":    r.quantity    ?? 0,
    "Đơn giá":    r.unit_price  ?? 0,
    "Thành tiền": r.total       ?? 0,
  }));

  const ws2 = XLSX.utils.json_to_sheet(detailRows);

  // ── Combine into workbook ───────────────────────────────────────────────────
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws1, "Báo Cáo");
  XLSX.utils.book_append_sheet(wb, ws2, "Chi Tiết Đơn Hàng");

  // Filename
  const safeName = (brandName ?? "Brand").replace(/[^a-zA-Z0-9À-ỹ\-_ ]/g, "").trim().replace(/\s+/g, "_");
  const periodPart = period.replace(/[^a-zA-Z0-9]/g, "");
  const filename = `Sata_${safeName}_${periodPart}.xlsx`;

  XLSX.writeFile(wb, filename);
}
