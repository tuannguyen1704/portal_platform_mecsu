/**
 * Business Metrics Module
 * Higher-level business metric calculations: revenue by dimension, customer stats, etc.
 */

import { PERIOD_TYPES, STANDARD_PRODUCT_LINES, LINE_DONUT_COLORS } from "./constants";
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
  const u = String(raw ?? "").trim().toUpperCase();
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
 * Calculate brand SKUs (top N)
 */
export const calculateSkusByBrand = (data, limit = 20) => {
  if (!data || !data.length) return [];

  const brandMap = new Map();

  for (const row of data) {
    const brand = row.brand || row.thuong_hieu || "Unknown";

    if (!brandMap.has(brand)) {
      brandMap.set(brand, {
        brand,
        revenue: 0,
        orders: new Set(),
        skus: new Set(),
      });
    }

    const stats = brandMap.get(brand);
    stats.revenue += row.total || 0;
    if (row.order_id) stats.orders.add(row.order_id);
    if (row.part_id) stats.skus.add(row.part_id);
  }

  return Array.from(brandMap.values())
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
    if (row.part_id) partIds.add(row.part_id);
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
 * Chuỗi thời gian doanh thu & số đơn theo khách (Tháng / Quý / Năm).
 * Mỗi điểm: { period, name, revenue, orders } — name = period để hiển thị trục X.
 */
export const aggregateCustomerSalesByPeriod = (rows, periodType = PERIOD_TYPES.MONTH) => {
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

  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([period, v]) => ({
      period,
      name: period,
      revenue: v.revenue,
      orders: v.orderIds.size,
    }));
};
