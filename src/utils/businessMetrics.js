/**
 * Business Metrics Module
 * Higher-level business metric calculations: revenue by dimension, customer stats, etc.
 */

import {
  PERIOD_TYPES,
  STANDARD_PRODUCT_LINES,
  LINE_DONUT_COLORS,
} from "./constants";
import {
  calculateRevenue,
  countUniqueCustomers,
  countUniqueOrders,
} from "./aggregations";

const STANDARD_LINE_BY_UPPER = new Map(
  STANDARD_PRODUCT_LINES.map((code) => [code.toUpperCase(), code]),
);

/**
 * Chuẩn hóa mã line (không phân biệt hoa thường) → M00 | M1 | … hoặc null
 */
export const canonicalStandardLine = (raw) => {
  const u = String(raw ?? "")
    .trim()
    .toUpperCase();
  return STANDARD_LINE_BY_UPPER.get(u) ?? null;
};

/**
 * Build donut series: fixed order M00…MM, only these codes (uses row.line after normalization).
 */
export const buildStandardLineDonutData = (data) => {
  const totals = new Map(STANDARD_PRODUCT_LINES.map((k) => [k, 0]));
  for (const row of data || []) {
    const key = canonicalStandardLine(row.line);
    if (!key) continue;
    totals.set(key, totals.get(key) + (row.total || 0));
  }
  return STANDARD_PRODUCT_LINES.map((name) => ({
    name,
    value: totals.get(name),
    fill: LINE_DONUT_COLORS[name],
  }));
};

/**
 * Calculate revenue by line
 */
export const calculateRevenueByLine = (data) => {
  if (!data || !data.length) return [];

  const lineMap = new Map();

  for (const row of data) {
    const line = row.line || "Unknown";

    if (!lineMap.has(line)) {
      lineMap.set(line, {
        line,
        revenue: 0,
        orders: new Set(),
        customers: new Set(),
        skus: new Set(),
      });
    }

    const stats = lineMap.get(line);
    stats.revenue += row.total || 0;
    if (row.order_id) stats.orders.add(row.order_id);
    if (row.organization_id) stats.customers.add(row.organization_id);
    if (row.part_id) stats.skus.add(row.part_id);
  }

  return Array.from(lineMap.values())
    .map((item) => ({
      line: item.line,
      revenue: item.revenue,
      orders: item.orders.size,
      customers: item.customers.size,
      skus: item.skus.size,
    }))
    .sort((a, b) => b.revenue - a.revenue);
};

/**
 * Calculate revenue by sale person
 */
export const calculateRevenueBySalePerson = (data) => {
  if (!data || !data.length) return [];

  const salePersonMap = new Map();

  for (const row of data) {
    // Prefer email when present (dashboard legend); fall back to name fields
    const raw =
      row.sale_person_email ||
      row.sale_email ||
      row.sale_person ||
      row.main_sale_name ||
      row.sale_person_name;
    if (raw == null || String(raw).trim() === "") continue;
    const salePerson = String(raw).trim();
    if (salePerson.toLowerCase() === "unknown") continue;

    if (!salePersonMap.has(salePerson)) {
      salePersonMap.set(salePerson, {
        salePerson,
        revenue: 0,
        orders: new Set(),
        customers: new Set(),
        skus: new Set(),
      });
    }

    const stats = salePersonMap.get(salePerson);
    stats.revenue += row.total || 0;
    if (row.order_id) stats.orders.add(row.order_id);
    if (row.organization_id) stats.customers.add(row.organization_id);
    if (row.part_id) stats.skus.add(row.part_id);
  }

  return Array.from(salePersonMap.values())
    .map((item) => ({
      salePerson: item.salePerson,
      revenue: item.revenue,
      orders: item.orders.size,
      customers: item.customers.size,
      skus: item.skus.size,
    }))
    .sort((a, b) => b.revenue - a.revenue);
};

/**
 * Calculate revenue by customer (top N)
 */
export const calculateRevenueByCustomer = (data, limit = 20) => {
  if (!data || !data.length) return [];

  const customerMap = new Map();

  for (const row of data) {
    const customerId = row.organization_id || "unknown";
    const customerName =
      row.organization_name || row.customer_name || customerId;

    if (!customerMap.has(customerId)) {
      customerMap.set(customerId, {
        customerId,
        customerName,
        revenue: 0,
        orders: new Set(),
        skus: new Set(),
      });
    }

    const stats = customerMap.get(customerId);
    stats.revenue += row.total || 0;
    if (row.order_id) stats.orders.add(row.order_id);
    if (row.part_id) stats.skus.add(row.part_id);
  }

  return Array.from(customerMap.values())
    .map((item) => ({
      customerId: item.customerId,
      customerName: item.customerName,
      revenue: item.revenue,
      orders: item.orders.size,
      skus: item.skus.size,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
};

/**
 * Calculate orders by customer (top N)
 */
export const calculateOrdersByCustomer = (data, limit = 20) => {
  if (!data || !data.length) return [];

  const customerMap = new Map();

  for (const row of data) {
    const customerId = row.organization_id || "unknown";
    const customerName =
      row.organization_name || row.customer_name || customerId;

    if (!customerMap.has(customerId)) {
      customerMap.set(customerId, {
        customerId,
        customerName,
        revenue: 0,
        orders: new Set(),
        skus: new Set(),
      });
    }

    const stats = customerMap.get(customerId);
    stats.revenue += row.total || 0;
    if (row.order_id) stats.orders.add(row.order_id);
    if (row.part_id) stats.skus.add(row.part_id);
  }

  return Array.from(customerMap.values())
    .map((item) => ({
      customerId: item.customerId,
      customerName: item.customerName,
      orders: item.orders.size,
      revenue: item.revenue,
      skus: item.skus.size,
    }))
    .sort((a, b) => b.orders - a.orders)
    .slice(0, limit);
};

/**
 * Calculate revenue by product (top N)
 * Key: part_number (Ecommerce_Sale.json) / part_id (Ecommerce_Sale_2025.json)
 * Display: part_number (Ecommerce_Sale.json) / part_name (Ecommerce_Sale_2025.json)
 */
export const calculateRevenueByProduct = (data, limit = 20) => {
  if (!data || !data.length) return [];

  const productMap = new Map();

  for (const row of data) {
    const partNumber = row.part_number || row.part_id || "unknown";
    const partDisplay =
      row.part_number || row.part_name || row.product_name || partNumber;

    if (!productMap.has(partNumber)) {
      productMap.set(partNumber, {
        partNumber,
        partDisplay,
        revenue: 0,
        quantity: 0,
        orders: new Set(),
        customers: new Set(),
      });
    }

    const stats = productMap.get(partNumber);
    stats.revenue += row.total || 0;
    const q = Number(row.quantity);
    if (!Number.isNaN(q)) stats.quantity += q;
    if (row.order_id) stats.orders.add(row.order_id);
    if (row.organization_id) stats.customers.add(row.organization_id);
  }

  return Array.from(productMap.values())
    .map((item) => ({
      partNumber: item.partNumber,
      partDisplay: item.partDisplay,
      revenue: item.revenue,
      quantity: item.quantity,
      orders: item.orders.size,
      customers: item.customers.size,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
};

/**
 * Calculate orders by product (top N)
 */
export const calculateOrdersByProduct = (data, limit = 20) => {
  if (!data || !data.length) return [];

  const productMap = new Map();

  for (const row of data) {
    const partNumber = row.part_number || row.part_id || "unknown";
    const partDisplay =
      row.part_number || row.part_name || row.product_name || partNumber;

    if (!productMap.has(partNumber)) {
      productMap.set(partNumber, {
        partNumber,
        partDisplay,
        orders: new Set(),
        revenue: 0,
        customers: new Set(),
      });
    }

    const stats = productMap.get(partNumber);
    if (row.order_id) stats.orders.add(row.order_id);
    stats.revenue += row.total || 0;
    if (row.organization_id) stats.customers.add(row.organization_id);
  }

  return Array.from(productMap.values())
    .map((item) => ({
      partNumber: item.partNumber,
      partDisplay: item.partDisplay,
      orders: item.orders.size,
      revenue: item.revenue,
      customers: item.customers.size,
    }))
    .sort((a, b) => b.orders - a.orders)
    .slice(0, limit);
};

/**
 * Calculate customers by product (top N)
 */
export const calculateCustomersByProduct = (data, limit = 20) => {
  if (!data || !data.length) return [];

  const productMap = new Map();

  for (const row of data) {
    const partNumber = row.part_number || row.part_id || "unknown";
    const partDisplay =
      row.part_number || row.part_name || row.product_name || partNumber;

    if (!productMap.has(partNumber)) {
      productMap.set(partNumber, {
        partNumber,
        partDisplay,
        customers: new Set(),
        orders: new Set(),
        revenue: 0,
      });
    }

    const stats = productMap.get(partNumber);
    if (row.organization_id) stats.customers.add(row.organization_id);
    if (row.order_id) stats.orders.add(row.order_id);
    stats.revenue += row.total || 0;
  }

  return Array.from(productMap.values())
    .map((item) => ({
      partNumber: item.partNumber,
      partDisplay: item.partDisplay,
      customers: item.customers.size,
      orders: item.orders.size,
      revenue: item.revenue,
    }))
    .sort((a, b) => b.customers - a.customers)
    .slice(0, limit);
};

/**
 * Calculate brand revenue (top N)
 * Key: brand_name (Ecommerce_Sale.json) / brand / thuong_hieu (Ecommerce_Sale_2025.json)
 */
export const calculateRevenueByBrand = (data, limit = 20) => {
  if (!data || !data.length) return [];

  const brandMap = new Map();

  for (const row of data) {
    const rawBrand = row.brand_name || row.brand || row.thuong_hieu;
    if (!rawBrand) continue;

    if (!brandMap.has(rawBrand)) {
      brandMap.set(rawBrand, {
        brand: rawBrand,
        revenue: 0,
        quantity: 0,
        orders: new Set(),
        skus: new Set(),
      });
    }

    const stats = brandMap.get(rawBrand);
    stats.revenue += row.total || 0;
    const q = Number(row.quantity);
    if (!Number.isNaN(q)) stats.quantity += q;
    if (row.order_id) stats.orders.add(row.order_id);
    if (row.part_id || row.part_number)
      stats.skus.add(row.part_id || row.part_number);
  }

  return Array.from(brandMap.values())
    .filter((item) => item.brand && item.brand !== "Unknown")
    .map((item) => ({
      brand: item.brand,
      revenue: item.revenue,
      quantity: item.quantity,
      orders: item.orders.size,
      skus: item.skus.size,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
};

/**
 * Calculate brand SKUs (top N) — cùng khóa brand với calculateRevenueByBrand.
 */
export const calculateSkusByBrand = (data, limit = 20) => {
  if (!data || !data.length) return [];

  const brandMap = new Map();

  for (const row of data) {
    const rawBrand = row.brand_name || row.brand || row.thuong_hieu;
    if (!rawBrand) continue;

    if (!brandMap.has(rawBrand)) {
      brandMap.set(rawBrand, {
        brand: rawBrand,
        revenue: 0,
        orders: new Set(),
        skus: new Set(),
      });
    }

    const stats = brandMap.get(rawBrand);
    stats.revenue += row.total || 0;
    if (row.order_id) stats.orders.add(row.order_id);
    const skuKey = row.part_id || row.part_number;
    if (skuKey) stats.skus.add(skuKey);
  }

  return Array.from(brandMap.values())
    .filter((item) => item.brand && item.brand !== "Unknown")
    .map((item) => ({
      brand: item.brand,
      skus: item.skus.size,
      revenue: item.revenue,
      orders: item.orders.size,
    }))
    .sort((a, b) => b.skus - a.skus)
    .slice(0, limit);
};

/**
 * Tổng hợp KPI toàn bộ dòng của một khách hàng (từ combinedData đã lọc theo organization_id).
 */
export const getCustomerDetailMetrics = (rows) => {
  if (!rows?.length) {
    return {
      revenue: 0,
      orders: 0,
      skus: 0,
      avgPerOrder: 0,
    };
  }
  const orderIds = new Set();
  const partIds = new Set();
  let revenue = 0;
  for (const row of rows) {
    revenue += row.total || 0;
    if (row.order_id) orderIds.add(row.order_id);
    const skuKey = row.part_id || row.part_number;
    if (skuKey != null && String(skuKey).trim() !== "") {
      partIds.add(String(skuKey));
    }
  }
  const orders = orderIds.size;
  return {
    revenue,
    orders,
    skus: partIds.size,
    avgPerOrder: orders > 0 ? revenue / orders : 0,
  };
};

/**
 * Min / max order Date objects from an arbitrary row array.
 */
export function getMinMaxOrderDates(rows) {
  let min = null;
  let max = null;
  for (const row of rows || []) {
    if (!row.orderDate) continue;
    const d =
      row.orderDate instanceof Date ? row.orderDate : new Date(row.orderDate);
    if (Number.isNaN(d.getTime())) continue;
    if (!min || d < min) min = d;
    if (!max || d > max) max = d;
  }
  return { min, max };
}

/**
 * Liệt kê đủ các kỳ (tháng / quý / năm / ngày) từ minDate → maxDate (cả hai đầu inclusive).
 */
function periodKeysBetween(minDate, maxDate, periodType) {
  if (!minDate || !maxDate || minDate > maxDate) return [];

  if (periodType === PERIOD_TYPES.YEAR) {
    const y1 = minDate.getFullYear();
    const y2 = maxDate.getFullYear();
    const out = [];
    for (let y = y1; y <= y2; y += 1) out.push(String(y));
    return out;
  }

  if (periodType === PERIOD_TYPES.QUARTER) {
    const y1 = minDate.getFullYear();
    const q1 = Math.ceil((minDate.getMonth() + 1) / 3);
    const y2 = maxDate.getFullYear();
    const q2 = Math.ceil((maxDate.getMonth() + 1) / 3);
    const out = [];
    let y = y1;
    let q = q1;
    while (y < y2 || (y === y2 && q <= q2)) {
      out.push(`${y}-Q${q}`);
      q += 1;
      if (q > 4) {
        q = 1;
        y += 1;
      }
    }
    return out;
  }

  if (periodType === PERIOD_TYPES.DAY) {
    const out = [];
    const cur = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
    const end = new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate());
    while (cur <= end) {
      const m = String(cur.getMonth() + 1).padStart(2, "0");
      const day = String(cur.getDate()).padStart(2, "0");
      out.push(`${cur.getFullYear()}-${m}-${day}`);
      cur.setDate(cur.getDate() + 1);
    }
    return out;
  }

  // MONTH (default)
  const out = [];
  let y = minDate.getFullYear();
  let m = minDate.getMonth();
  const endY = maxDate.getFullYear();
  const endM = maxDate.getMonth();
  while (y < endY || (y === endY && m <= endM)) {
    out.push(`${y}-${String(m + 1).padStart(2, "0")}`);
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  return out;
}

/**
 * Chuỗi thời gian doanh thu & số đơn theo khách (Ngày / Tháng / Quý / Năm).
 * Luôn trả đủ mọi kỳ từ đơn sớm nhất → muộn nhất (kỳ không có dữ liệu = 0).
 * Mỗi điểm: { period, name, revenue, orders } — name = period để hiển thị trục X.
 *
 * @param {Array}  rows           - filtered rows cho 1 khách
 * @param {string} periodType     - MONTH | QUARTER | YEAR | DAY
 * @param {object} opts
 * @param {Date}   opts.companyMin - (optional) min date to anchor the timeline
 * @param {Date}   opts.companyMax - (optional) max date to anchor the timeline
 */
export const aggregateCustomerSalesByPeriod = (
  rows,
  periodType = PERIOD_TYPES.MONTH,
  { companyMin, companyMax } = {},
) => {
  if (!rows?.length) return [];

  const map = new Map();

  for (const row of rows) {
    if (!row.orderDate) continue;
    const d =
      row.orderDate instanceof Date ? row.orderDate : new Date(row.orderDate);
    if (Number.isNaN(d.getTime())) continue;

    let key;
    if (periodType === PERIOD_TYPES.YEAR) {
      key = String(d.getFullYear());
    } else if (periodType === PERIOD_TYPES.QUARTER) {
      const q = Math.ceil((d.getMonth() + 1) / 3);
      key = `${d.getFullYear()}-Q${q}`;
    } else if (periodType === PERIOD_TYPES.DAY) {
      const day = String(d.getDate()).padStart(2, "0");
      const m = String(d.getMonth() + 1).padStart(2, "0");
      key = `${d.getFullYear()}-${m}-${day}`;
    } else {
      const m = String(d.getMonth() + 1).padStart(2, "0");
      key = `${d.getFullYear()}-${m}`;
    }

    if (!map.has(key)) {
      map.set(key, { revenue: 0, orderIds: new Set() });
    }
    const bucket = map.get(key);
    bucket.revenue += row.total || 0;
    if (row.order_id) bucket.orderIds.add(row.order_id);
  }

  // Customer's own data range — used when no company-wide bounds are given
  const { min: custMin, max: custMax } = getMinMaxOrderDates(rows);

  // Company-wide bounds override customer bounds so the timeline always
  // spans the full dataset, independent of header datebox filters.
  const min = companyMin ?? custMin;
  const max = companyMax ?? custMax;
  if (min == null || max == null) return [];

  const allKeys = periodKeysBetween(min, max, periodType);
  return allKeys.map((period) => {
    const v = map.get(period);
    return {
      period,
      name: period,
      revenue: v ? v.revenue : 0,
      orders: v ? v.orderIds.size : 0,
    };
  });
};
