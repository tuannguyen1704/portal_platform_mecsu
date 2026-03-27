/**
 * Cohort retention metrics (NRR / OR / CR) — logic aligned with VARIN process_retention.py.
 *
 * - "new": cohort = KH có đơn đầu tiên trong kỳ cohort (first order month/quarter/year).
 * - "all": cohort = mọi KH có đơn trong kỳ cohort.
 *
 * T+n: doanh thu (hoặc đơn / KH) ở kỳ (cohort + n) chia cho baseline T0 cùng cohort × 100.
 */

/** @param {string} ym YYYY-MM */
function monthKeyToOrderBounds(ym) {
  const parts = String(ym).split("-");
  if (parts.length < 2) return null;
  const y = Number(parts[0]);
  const mo = Number(parts[1]);
  if (!Number.isFinite(y) || !Number.isFinite(mo) || mo < 1 || mo > 12) {
    return null;
  }
  const minDate = new Date(y, mo - 1, 1, 0, 0, 0, 0);
  const maxDate = new Date(y, mo, 0, 23, 59, 59, 999);
  return { minDate, maxDate };
}

/** @param {string} qKey YYYY-Q[1-4] */
function quarterKeyToOrderBounds(qKey) {
  const m = /^(\d{4})-Q([1-4])$/.exec(String(qKey));
  if (!m) return null;
  const y = Number(m[1]);
  const q = Number(m[2]);
  const startMonth = (q - 1) * 3;
  const minDate = new Date(y, startMonth, 1, 0, 0, 0, 0);
  const maxDate = new Date(y, startMonth + 3, 0, 23, 59, 59, 999);
  return { minDate, maxDate };
}

/**
 * Cửa sổ [min, max] theo ngày đặt hàng cho KPI / biểu đồ KH khi mở từ ô CR
 * (từ đầu kỳ cohort T0 → cuối kỳ T+n).
 *
 * @returns {{ min: Date; max: Date } | null}
 */
export function getCrOrderDateWindow({ displayMode, cohortKey, retentionKey }) {
  if (displayMode === "month") {
    const start = monthKeyToOrderBounds(cohortKey);
    const end = monthKeyToOrderBounds(retentionKey);
    if (!start || !end) return null;
    return { min: start.minDate, max: end.maxDate };
  }
  if (displayMode === "quarter") {
    const start = quarterKeyToOrderBounds(cohortKey);
    const end = quarterKeyToOrderBounds(retentionKey);
    if (!start || !end) return null;
    return { min: start.minDate, max: end.maxDate };
  }
  if (displayMode === "year") {
    const y0 = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
    const y1 =
      typeof retentionKey === "number" ? retentionKey : Number(retentionKey);
    if (!Number.isFinite(y0) || !Number.isFinite(y1)) return null;
    return {
      min: new Date(y0, 0, 1, 0, 0, 0, 0),
      max: new Date(y1, 11, 31, 23, 59, 59, 999),
    };
  }
  return null;
}

/** @param {string} ym YYYY-MM */
export function addMonths(ym, delta) {
  const [y, m] = ym.split("-").map(Number);
  let month = m - 1 + delta;
  const year = y + Math.floor(month / 12);
  month = ((month % 12) + 12) % 12;
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

/** @param {string} qKey YYYY-Q[1-4] */
export function addQuarters(qKey, delta) {
  const m = /^(\d{4})-Q([1-4])$/.exec(qKey);
  if (!m) return qKey;
  let y = Number(m[1]);
  let q = Number(m[2]) + delta;
  while (q > 4) {
    q -= 4;
    y += 1;
  }
  while (q < 1) {
    q += 4;
    y -= 1;
  }
  return `${y}-Q${q}`;
}

export function addYears(yearNum, delta) {
  return yearNum + delta;
}

export function monthKeyToQuarterKey(ym) {
  const [y, m] = ym.split("-").map(Number);
  const q = Math.ceil(m / 3);
  return `${y}-Q${q}`;
}

/**
 * Cohort keys theo khung thời gian — neo vào tháng/quý/năm có dữ liệu sau khi lọc line/salePerson.
 *
 * @param {import('../services/dataIndexer').IndexManager} indexManager
 * @param {{ dataByMonth?: Map; dataByQuarter?: Map; dataByYear?: Map }} [filteredMaps]
 */
export function getCohortKeys(indexManager, timeRange, filteredMaps = {}) {
  const { dataByMonth, dataByQuarter, dataByYear } = filteredMaps;
  const allMonthsGlobal = indexManager.getAllMonths().sort();
  const monthsFiltered = dataByMonth
    ? Array.from(dataByMonth.keys()).sort()
    : [];
  const effectiveMonths =
    monthsFiltered.length > 0 ? monthsFiltered : allMonthsGlobal;

  if (effectiveMonths.length === 0) {
    return { displayMode: "month", cohortKeys: [] };
  }

  const end = effectiveMonths[effectiveMonths.length - 1];

  switch (timeRange) {
    case "12months": {
      const keys = [];
      let cur = end;
      for (let i = 0; i < 12; i++) {
        keys.unshift(cur);
        cur = addMonths(cur, -1);
      }
      return { displayMode: "month", cohortKeys: keys };
    }
    case "6months": {
      const keys = [];
      let cur = end;
      for (let i = 0; i < 6; i++) {
        keys.unshift(cur);
        cur = addMonths(cur, -1);
      }
      return { displayMode: "month", cohortKeys: keys };
    }
    case "quarter": {
      const qKeys = dataByQuarter
        ? Array.from(dataByQuarter.keys()).sort()
        : indexManager.getAllQuarters().sort();
      return { displayMode: "quarter", cohortKeys: qKeys };
    }
    case "year": {
      const yKeys = dataByYear
        ? Array.from(dataByYear.keys())
            .map((k) => (typeof k === "number" ? k : Number(k)))
            .filter((n) => !Number.isNaN(n))
            .sort((a, b) => a - b)
        : [...indexManager.getYears()].sort((a, b) => a - b);
      return { displayMode: "year", cohortKeys: yKeys };
    }
    case "all":
    default:
      return { displayMode: "month", cohortKeys: effectiveMonths };
  }
}

/**
 * @param {Array} combinedData
 * @param {{ line: string; salePerson: string }} filters
 */
export function filterRowsForRetention(combinedData, { line, salePerson }) {
  if (!combinedData?.length) return [];
  return combinedData.filter((row) => {
    if (line && line !== "all") {
      if (String(row.line ?? "").trim() !== String(line).trim()) return false;
    }
    if (salePerson && salePerson !== "all") {
      const sp = String(row.sale_person ?? row.main_sale_name ?? "").trim();
      if (sp !== String(salePerson).trim()) return false;
    }
    return true;
  });
}

/**
 * @param {Array} rows
 * @returns {Map<string, Array>}
 */
export function buildDataByMonth(rows) {
  const map = new Map();
  for (const row of rows) {
    const d = row.orderDate instanceof Date ? row.orderDate : new Date(row.orderDate);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
  }
  return map;
}

/**
 * @param {Map<string, Array>} dataByMonth
 * @returns {Map<string, Array>} — mỗi quý gom rows tháng thuộc quý
 */
export function buildDataByQuarterFromMonthMap(dataByMonth) {
  const qMap = new Map();
  for (const [mk, monthRows] of dataByMonth) {
    const qk = monthKeyToQuarterKey(mk);
    if (!qMap.has(qk)) qMap.set(qk, []);
    qMap.get(qk).push(...monthRows);
  }
  return qMap;
}

/**
 * @param {Array} rows
 * @returns {Map<number, Array>}
 */
export function buildDataByYear(rows) {
  const map = new Map();
  for (const row of rows) {
    const d = row.orderDate instanceof Date ? row.orderDate : new Date(row.orderDate);
    if (Number.isNaN(d.getTime())) continue;
    const y = d.getFullYear();
    if (!map.has(y)) map.set(y, []);
    map.get(y).push(row);
  }
  return map;
}

/**
 * orgId -> YYYY-MM đơn đầu (từ index toàn cục)
 * @param {Object} indexes
 */
export function buildFirstOrderMonthMap(indexes) {
  const map = new Map();
  const firstDay = indexes?.firstAppearanceDay;
  if (!firstDay) return map;
  for (const [orgId, dayStr] of firstDay) {
    if (typeof dayStr === "string" && dayStr.length >= 7) {
      map.set(orgId, dayStr.slice(0, 7));
    }
  }
  return map;
}

function sumRevenue(rows) {
  let s = 0;
  for (const r of rows || []) s += r.total || 0;
  return s;
}

function countOrders(rows) {
  const ids = new Set();
  for (const r of rows || []) {
    if (r.order_id) ids.add(r.order_id);
  }
  return ids.size;
}

function countCustomers(rows) {
  const ids = new Set();
  for (const r of rows || []) {
    if (r.organization_id) ids.add(r.organization_id);
  }
  return ids.size;
}

/**
 * @param {Map<string, Array>} dataByMonth
 * @param {string} monthKey
 * @param {Set<string>} orgSet
 */
function sumMetricInMonth(dataByMonth, monthKey, orgSet, metric) {
  const rows = dataByMonth.get(monthKey) || [];
  const filtered = rows.filter((r) => orgSet.has(String(r.organization_id)));
  if (metric === "revenue") return sumRevenue(filtered);
  if (metric === "orders") return countOrders(filtered);
  return countCustomers(filtered);
}

function sumMetricInQuarter(dataByQuarter, qKey, orgSet, metric) {
  const rows = dataByQuarter.get(qKey) || [];
  const filtered = rows.filter((r) => orgSet.has(String(r.organization_id)));
  if (metric === "revenue") return sumRevenue(filtered);
  if (metric === "orders") return countOrders(filtered);
  return countCustomers(filtered);
}

function sumMetricInYear(dataByYear, yearNum, orgSet, metric) {
  const rows = dataByYear.get(yearNum) || dataByYear.get(Number(yearNum)) || [];
  const filtered = rows.filter((r) => orgSet.has(String(r.organization_id)));
  if (metric === "revenue") return sumRevenue(filtered);
  if (metric === "orders") return countOrders(filtered);
  return countCustomers(filtered);
}

function getCohortOrgSetMonth(
  cohortMonth,
  customerType,
  dataByMonth,
  firstOrderMonth,
) {
  if (customerType === "new") {
    const set = new Set();
    for (const [orgId, fm] of firstOrderMonth) {
      if (fm === cohortMonth) set.add(String(orgId));
    }
    return set;
  }
  const rows = dataByMonth.get(cohortMonth) || [];
  const set = new Set();
  for (const r of rows) {
    if (r.organization_id) set.add(String(r.organization_id));
  }
  return set;
}

function getCohortOrgSetQuarter(
  cohortQ,
  customerType,
  dataByQuarter,
  firstOrderMonth,
) {
  if (customerType === "new") {
    const set = new Set();
    for (const [orgId, fm] of firstOrderMonth) {
      if (monthKeyToQuarterKey(fm) === cohortQ) set.add(String(orgId));
    }
    return set;
  }
  const rows = dataByQuarter.get(cohortQ) || [];
  const set = new Set();
  for (const r of rows) {
    if (r.organization_id) set.add(String(r.organization_id));
  }
  return set;
}

function getCohortOrgSetYear(
  yearNum,
  customerType,
  dataByYear,
  firstOrderMonth,
) {
  if (customerType === "new") {
    const set = new Set();
    for (const [orgId, fm] of firstOrderMonth) {
      const y = Number(fm.slice(0, 4));
      if (y === yearNum) set.add(String(orgId));
    }
    return set;
  }
  const rows =
    dataByYear.get(yearNum) ??
    dataByYear.get(Number(yearNum)) ??
    [];
  const set = new Set();
  for (const r of rows) {
    if (r.organization_id) set.add(String(r.organization_id));
  }
  return set;
}

function pct(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return (numerator / denominator) * 100;
}

/**
 * @param {Object} params
 * @param {Map<string, Array>} params.dataByMonth
 * @param {Map<string, Array>} [params.dataByQuarter]
 * @param {Map} [params.dataByYear]
 * @param {Map<string, string>} params.firstOrderMonth — org -> YYYY-MM
 * @param {'new'|'all'} params.customerType
 * @param {'month'|'quarter'|'year'} params.displayMode
 * @param {string[]} params.cohortKeys
 * @param {'revenue'|'orders'|'customers'} params.metric
 * @param {string} [params.maxMonthKey] — tháng cuối có dữ liệu (month mode)
 * @param {string} [params.maxQuarterKey]
 * @param {number} [params.maxYearNum]
 * @param {number} [params.maxLagOverride] — override maxLag, dùng cho "all" hiển thị đủ T+n
 */
export function computeCohortRetentionMatrix({
  dataByMonth,
  dataByQuarter,
  dataByYear,
  firstOrderMonth,
  customerType,
  displayMode,
  cohortKeys,
  metric,
  maxMonthKey,
  maxQuarterKey,
  maxYearNum,
  maxLagOverride,
}) {
  const maxLag = maxLagOverride ?? 11;
  const rows = [];

  const allMonthsSorted = Array.from(dataByMonth.keys()).sort();
  const lastMonth = maxMonthKey || allMonthsSorted[allMonthsSorted.length - 1] || null;

  if (displayMode === "month") {
    for (const cohortMonth of cohortKeys) {
      const orgSet = getCohortOrgSetMonth(
        cohortMonth,
        customerType,
        dataByMonth,
        firstOrderMonth,
      );
      const baseline = sumMetricInMonth(dataByMonth, cohortMonth, orgSet, metric);
      const percents = [];
      for (let lag = 0; lag <= maxLag; lag++) {
        const targetMonth = addMonths(cohortMonth, lag);
        if (lastMonth && targetMonth > lastMonth) {
          percents.push(0);
          continue;
        }
        const val = sumMetricInMonth(dataByMonth, targetMonth, orgSet, metric);
        percents.push(lag === 0 ? (baseline > 0 ? 100 : 0) : pct(val, baseline));
      }
      rows.push({
        cohortKey: cohortMonth,
        baseline,
        percents,
      });
    }
  } else if (displayMode === "quarter" && dataByQuarter) {
    const allQ = Array.from(dataByQuarter.keys()).sort();
    const lastQ = maxQuarterKey || allQ[allQ.length - 1] || null;

    for (const cohortQ of cohortKeys) {
      const orgSet = getCohortOrgSetQuarter(
        cohortQ,
        customerType,
        dataByQuarter,
        firstOrderMonth,
      );
      const baseline = sumMetricInQuarter(dataByQuarter, cohortQ, orgSet, metric);
      const percents = [];
      for (let lag = 0; lag <= maxLag; lag++) {
        const targetQ = addQuarters(cohortQ, lag);
        if (lastQ && targetQ > lastQ) {
          percents.push(0);
          continue;
        }
        const val = sumMetricInQuarter(dataByQuarter, targetQ, orgSet, metric);
        percents.push(lag === 0 ? (baseline > 0 ? 100 : 0) : pct(val, baseline));
      }
      rows.push({
        cohortKey: cohortQ,
        baseline,
        percents,
      });
    }
  } else if (displayMode === "year" && dataByYear) {
    const years = Array.from(dataByYear.keys())
      .map((k) => (typeof k === "number" ? k : Number(k)))
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b);
    const lastY = maxYearNum ?? years[years.length - 1] ?? null;

    for (const cohortYear of cohortKeys) {
      const y = typeof cohortYear === "number" ? cohortYear : Number(cohortYear);
      const orgSet = getCohortOrgSetYear(
        y,
        customerType,
        dataByYear,
        firstOrderMonth,
      );
      const baseline = sumMetricInYear(dataByYear, y, orgSet, metric);
      const percents = [];
      for (let lag = 0; lag <= maxLag; lag++) {
        const targetY = addYears(y, lag);
        if (lastY != null && targetY > lastY) {
          percents.push(0);
          continue;
        }
        const val = sumMetricInYear(dataByYear, targetY, orgSet, metric);
        percents.push(lag === 0 ? (baseline > 0 ? 100 : 0) : pct(val, baseline));
      }
      rows.push({
        cohortKey: String(y),
        baseline,
        percents,
      });
    }
  }

  return rows;
}

/**
 * Trung bình các ô T+1…T+11 (bỏ T+0), giống VARIN renderCohortTable.
 */
export function averageRetentionPercent(matrixRows) {
  let total = 0;
  let count = 0;
  for (const row of matrixRows) {
    for (let lag = 1; lag < row.percents.length; lag++) {
      total += row.percents[lag];
      count += 1;
    }
  }
  return count > 0 ? Math.round(total / count) : 0;
}

/**
 * @param {string} cohortKey
 * @param {'month'|'quarter'|'year'} displayMode
 */
export function formatCohortLabel(cohortKey, displayMode) {
  if (displayMode === "month") {
    const parts = String(cohortKey).split("-");
    if (parts.length >= 2) {
      const y = parts[0];
      const m = parseInt(parts[1], 10);
      return `Th${m}/${y}`;
    }
    return String(cohortKey);
  }
  if (displayMode === "quarter") return String(cohortKey);
  return String(cohortKey);
}

/** Nhãn ngắn cho modal CR: "4/2025" | "2025-Q1" | "2025" */
export function formatCrPeriodShort(cohortKey, displayMode) {
  if (displayMode === "month") {
    const parts = String(cohortKey).split("-");
    if (parts.length >= 2) {
      const y = parts[0];
      const m = parseInt(parts[1], 10);
      return `${m}/${y}`;
    }
    return String(cohortKey);
  }
  if (displayMode === "quarter") return String(cohortKey);
  return String(cohortKey);
}

function orgActiveInMonth(orgId, monthKey, dataByMonth) {
  const rows = dataByMonth.get(monthKey) || [];
  return rows.some((r) => String(r.organization_id) === String(orgId));
}

function orgActiveInQuarter(orgId, qKey, dataByQuarter) {
  const rows = dataByQuarter.get(qKey) || [];
  return rows.some((r) => String(r.organization_id) === String(orgId));
}

function orgActiveInYear(orgId, yearNum, dataByYear) {
  const rows =
    dataByYear.get(yearNum) ?? dataByYear.get(Number(yearNum)) ?? [];
  return rows.some((r) => String(r.organization_id) === String(orgId));
}

function buildOrgNameLookup(dataByMonth) {
  const map = new Map();
  for (const rows of dataByMonth.values()) {
    for (const r of rows) {
      const id = r.organization_id;
      if (id == null) continue;
      const sid = String(id);
      if (!map.has(sid)) {
        const n = r.organization_name || r.customer_name || sid;
        map.set(sid, String(n).trim() || sid);
      }
    }
  }
  return map;
}

function orgRevenueInMonth(orgId, monthKey, dataByMonth) {
  const rows = dataByMonth.get(monthKey) || [];
  let s = 0;
  for (const r of rows) {
    if (String(r.organization_id) !== String(orgId)) continue;
    s += r.total || 0;
  }
  return s;
}

function orgRevenueInQuarter(orgId, qKey, dataByQuarter) {
  const rows = dataByQuarter.get(qKey) || [];
  let s = 0;
  for (const r of rows) {
    if (String(r.organization_id) !== String(orgId)) continue;
    s += r.total || 0;
  }
  return s;
}

function orgRevenueInYear(orgId, yearNum, dataByYear) {
  const rows =
    dataByYear.get(yearNum) ?? dataByYear.get(Number(yearNum)) ?? [];
  let s = 0;
  for (const r of rows) {
    if (String(r.organization_id) !== String(orgId)) continue;
    s += r.total || 0;
  }
  return s;
}

function orgOrdersInMonth(orgId, monthKey, dataByMonth) {
  const rows = dataByMonth.get(monthKey) || [];
  const ids = new Set();
  for (const r of rows) {
    if (String(r.organization_id) !== String(orgId)) continue;
    if (r.order_id) ids.add(r.order_id);
  }
  return ids.size;
}

function orgOrdersInQuarter(orgId, qKey, dataByQuarter) {
  const rows = dataByQuarter.get(qKey) || [];
  const ids = new Set();
  for (const r of rows) {
    if (String(r.organization_id) !== String(orgId)) continue;
    if (r.order_id) ids.add(r.order_id);
  }
  return ids.size;
}

function orgOrdersInYear(orgId, yearNum, dataByYear) {
  const rows =
    dataByYear.get(yearNum) ?? dataByYear.get(Number(yearNum)) ?? [];
  const ids = new Set();
  for (const r of rows) {
    if (String(r.organization_id) !== String(orgId)) continue;
    if (r.order_id) ids.add(r.order_id);
  }
  return ids.size;
}

/**
 * Chi tiết từng KH cho ô OR — cùng cohort org set & số đơn T0 / T+n với computeCohortRetentionMatrix (metric orders).
 */
export function buildOrCellCustomerDetails({
  cohortKey,
  lag,
  displayMode,
  dataByMonth,
  dataByQuarter,
  dataByYear,
  firstOrderMonth,
  customerType,
  maxMonthKey,
  maxQuarterKey,
  maxYearNum,
}) {
  const nameLookup = buildOrgNameLookup(dataByMonth);

  let orgSet;
  if (displayMode === "month") {
    orgSet = getCohortOrgSetMonth(
      cohortKey,
      customerType,
      dataByMonth,
      firstOrderMonth,
    );
  } else if (displayMode === "quarter" && dataByQuarter) {
    orgSet = getCohortOrgSetQuarter(
      cohortKey,
      customerType,
      dataByQuarter,
      firstOrderMonth,
    );
  } else if (displayMode === "year" && dataByYear) {
    const y = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
    orgSet = getCohortOrgSetYear(y, customerType, dataByYear, firstOrderMonth);
  } else {
    return {
      rows: [],
      baselineLabel: "",
      retentionLabel: "",
      periodDesc: "",
      baselineTotalOrders: 0,
      retentionTotalOrders: 0,
      retentionPct: 0,
      baselineCustomers: 0,
      retentionCustomers: 0,
      inactiveCustomers: 0,
      isBeyondData: true,
      cohortKey,
      retentionKey: "",
      displayMode,
    };
  }

  const baselineLabel = formatCrPeriodShort(cohortKey, displayMode);
  let retentionKey;
  let isBeyondData = false;

  if (displayMode === "month") {
    retentionKey = addMonths(cohortKey, lag);
    if (maxMonthKey && retentionKey > maxMonthKey) isBeyondData = true;
  } else if (displayMode === "quarter") {
    retentionKey = addQuarters(cohortKey, lag);
    if (maxQuarterKey && String(retentionKey) > String(maxQuarterKey)) {
      isBeyondData = true;
    }
  } else {
    const y = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
    retentionKey = addYears(y, lag);
    if (maxYearNum != null && retentionKey > maxYearNum) isBeyondData = true;
  }

  const retentionLabel = formatCrPeriodShort(
    displayMode === "year" ? String(retentionKey) : retentionKey,
    displayMode,
  );

  let periodDesc;
  if (displayMode === "month") {
    periodDesc = `Tháng ${baselineLabel} → Tháng ${retentionLabel}`;
  } else if (displayMode === "quarter") {
    periodDesc = `${cohortKey} → ${retentionKey}`;
  } else {
    periodDesc = `Năm ${cohortKey} → Năm ${retentionKey}`;
  }

  let baselineTotalOrders = 0;
  let retentionTotalOrders = 0;

  if (displayMode === "month") {
    baselineTotalOrders = sumMetricInMonth(
      dataByMonth,
      cohortKey,
      orgSet,
      "orders",
    );
    if (!isBeyondData) {
      retentionTotalOrders = sumMetricInMonth(
        dataByMonth,
        retentionKey,
        orgSet,
        "orders",
      );
    }
  } else if (displayMode === "quarter" && dataByQuarter) {
    baselineTotalOrders = sumMetricInQuarter(
      dataByQuarter,
      cohortKey,
      orgSet,
      "orders",
    );
    if (!isBeyondData) {
      retentionTotalOrders = sumMetricInQuarter(
        dataByQuarter,
        retentionKey,
        orgSet,
        "orders",
      );
    }
  } else if (displayMode === "year" && dataByYear) {
    const y = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
    baselineTotalOrders = sumMetricInYear(dataByYear, y, orgSet, "orders");
    if (!isBeyondData) {
      retentionTotalOrders = sumMetricInYear(
        dataByYear,
        retentionKey,
        orgSet,
        "orders",
      );
    }
  }

  const retentionPct = pct(retentionTotalOrders, baselineTotalOrders);

  const baselineCustomers = orgSet.size;
  const ids = [...orgSet].sort((a, b) => {
    const na = nameLookup.get(a) || a;
    const nb = nameLookup.get(b) || b;
    return na.localeCompare(nb, "vi");
  });

  const rows = [];
  let retentionCustomers = 0;

  for (const id of ids) {
    let baselineOrderCount = 0;
    let retentionOrderCount = 0;

    if (displayMode === "month") {
      baselineOrderCount = orgOrdersInMonth(id, cohortKey, dataByMonth);
      if (!isBeyondData) {
        retentionOrderCount = orgOrdersInMonth(id, retentionKey, dataByMonth);
      }
    } else if (displayMode === "quarter" && dataByQuarter) {
      baselineOrderCount = orgOrdersInQuarter(id, cohortKey, dataByQuarter);
      if (!isBeyondData) {
        retentionOrderCount = orgOrdersInQuarter(
          id,
          retentionKey,
          dataByQuarter,
        );
      }
    } else if (displayMode === "year" && dataByYear) {
      const y = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
      baselineOrderCount = orgOrdersInYear(id, y, dataByYear);
      if (!isBeyondData) {
        retentionOrderCount = orgOrdersInYear(id, retentionKey, dataByYear);
      }
    }

    const isActive = !isBeyondData && retentionOrderCount > 0;
    if (isActive) retentionCustomers += 1;

    rows.push({
      id,
      name: nameLookup.get(id) || id,
      baselineOrderCount,
      retentionOrderCount,
      isActive,
    });
  }

  rows.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return a.name.localeCompare(b.name, "vi");
  });

  const inactiveCustomers = Math.max(0, baselineCustomers - retentionCustomers);

  return {
    rows,
    baselineLabel,
    retentionLabel,
    periodDesc,
    baselineTotalOrders,
    retentionTotalOrders,
    retentionPct,
    baselineCustomers,
    retentionCustomers,
    inactiveCustomers,
    isBeyondData,
    cohortKey,
    retentionKey,
    displayMode,
  };
}

/**
 * Chi tiết từng KH cho ô NRR — cùng cohort org set & doanh thu T0 / T+n với computeCohortRetentionMatrix (metric revenue).
 */
export function buildNrrCellCustomerDetails({
  cohortKey,
  lag,
  displayMode,
  dataByMonth,
  dataByQuarter,
  dataByYear,
  firstOrderMonth,
  customerType,
  maxMonthKey,
  maxQuarterKey,
  maxYearNum,
}) {
  const nameLookup = buildOrgNameLookup(dataByMonth);

  let orgSet;
  if (displayMode === "month") {
    orgSet = getCohortOrgSetMonth(
      cohortKey,
      customerType,
      dataByMonth,
      firstOrderMonth,
    );
  } else if (displayMode === "quarter" && dataByQuarter) {
    orgSet = getCohortOrgSetQuarter(
      cohortKey,
      customerType,
      dataByQuarter,
      firstOrderMonth,
    );
  } else if (displayMode === "year" && dataByYear) {
    const y = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
    orgSet = getCohortOrgSetYear(y, customerType, dataByYear, firstOrderMonth);
  } else {
    return {
      rows: [],
      baselineLabel: "",
      retentionLabel: "",
      periodDesc: "",
      baselineTotalRevenue: 0,
      retentionTotalRevenue: 0,
      retentionPct: 0,
      baselineCustomers: 0,
      retentionCustomers: 0,
      inactiveCustomers: 0,
      isBeyondData: true,
      cohortKey,
      retentionKey: "",
      displayMode,
    };
  }

  const baselineLabel = formatCrPeriodShort(cohortKey, displayMode);
  let retentionKey;
  let isBeyondData = false;

  if (displayMode === "month") {
    retentionKey = addMonths(cohortKey, lag);
    if (maxMonthKey && retentionKey > maxMonthKey) isBeyondData = true;
  } else if (displayMode === "quarter") {
    retentionKey = addQuarters(cohortKey, lag);
    if (maxQuarterKey && String(retentionKey) > String(maxQuarterKey)) {
      isBeyondData = true;
    }
  } else {
    const y = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
    retentionKey = addYears(y, lag);
    if (maxYearNum != null && retentionKey > maxYearNum) isBeyondData = true;
  }

  const retentionLabel = formatCrPeriodShort(
    displayMode === "year" ? String(retentionKey) : retentionKey,
    displayMode,
  );

  let periodDesc;
  if (displayMode === "month") {
    periodDesc = `Tháng ${baselineLabel} → Tháng ${retentionLabel}`;
  } else if (displayMode === "quarter") {
    periodDesc = `${cohortKey} → ${retentionKey}`;
  } else {
    periodDesc = `Năm ${cohortKey} → Năm ${retentionKey}`;
  }

  let baselineTotalRevenue = 0;
  let retentionTotalRevenue = 0;

  if (displayMode === "month") {
    baselineTotalRevenue = sumMetricInMonth(
      dataByMonth,
      cohortKey,
      orgSet,
      "revenue",
    );
    if (!isBeyondData) {
      retentionTotalRevenue = sumMetricInMonth(
        dataByMonth,
        retentionKey,
        orgSet,
        "revenue",
      );
    }
  } else if (displayMode === "quarter" && dataByQuarter) {
    baselineTotalRevenue = sumMetricInQuarter(
      dataByQuarter,
      cohortKey,
      orgSet,
      "revenue",
    );
    if (!isBeyondData) {
      retentionTotalRevenue = sumMetricInQuarter(
        dataByQuarter,
        retentionKey,
        orgSet,
        "revenue",
      );
    }
  } else if (displayMode === "year" && dataByYear) {
    const y = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
    baselineTotalRevenue = sumMetricInYear(dataByYear, y, orgSet, "revenue");
    if (!isBeyondData) {
      retentionTotalRevenue = sumMetricInYear(
        dataByYear,
        retentionKey,
        orgSet,
        "revenue",
      );
    }
  }

  const retentionPct = pct(retentionTotalRevenue, baselineTotalRevenue);

  const baselineCustomers = orgSet.size;
  const ids = [...orgSet].sort((a, b) => {
    const na = nameLookup.get(a) || a;
    const nb = nameLookup.get(b) || b;
    return na.localeCompare(nb, "vi");
  });

  const rows = [];
  let retentionCustomers = 0;

  for (const id of ids) {
    let baselineRevenue = 0;
    let retentionRevenue = 0;

    if (displayMode === "month") {
      baselineRevenue = orgRevenueInMonth(id, cohortKey, dataByMonth);
      if (!isBeyondData) {
        retentionRevenue = orgRevenueInMonth(id, retentionKey, dataByMonth);
      }
    } else if (displayMode === "quarter" && dataByQuarter) {
      baselineRevenue = orgRevenueInQuarter(id, cohortKey, dataByQuarter);
      if (!isBeyondData) {
        retentionRevenue = orgRevenueInQuarter(id, retentionKey, dataByQuarter);
      }
    } else if (displayMode === "year" && dataByYear) {
      const y = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
      baselineRevenue = orgRevenueInYear(id, y, dataByYear);
      if (!isBeyondData) {
        retentionRevenue = orgRevenueInYear(id, retentionKey, dataByYear);
      }
    }

    const isActive = !isBeyondData && retentionRevenue > 0;
    if (isActive) retentionCustomers += 1;

    rows.push({
      id,
      name: nameLookup.get(id) || id,
      baselineRevenue,
      retentionRevenue,
      isActive,
    });
  }

  // "Có" lên trước, "Không" xuống dưới
  rows.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return a.name.localeCompare(b.name, "vi");
  });

  const inactiveCustomers = Math.max(0, baselineCustomers - retentionCustomers);

  return {
    rows,
    baselineLabel,
    retentionLabel,
    periodDesc,
    baselineTotalRevenue,
    retentionTotalRevenue,
    retentionPct,
    baselineCustomers,
    retentionCustomers,
    inactiveCustomers,
    isBeyondData,
    cohortKey,
    retentionKey,
    displayMode,
  };
}

/**
 * Chi tiết từng KH cho ô CR — cùng cohort org set & cùng logic "có đơn ở kỳ T+n" với computeCohortRetentionMatrix (metric customers).
 *
 * @returns {{
 *   rows: Array<{ id: string; name: string; baselineCell: string; retentionCell: string; isActive: boolean }>;
 *   baselineLabel: string;
 *   retentionLabel: string;
 *   periodDesc: string;
 *   baselineCustomers: number;
 *   retentionCustomers: number;
 *   inactiveCustomers: number;
 *   retentionPct: number;
 *   isBeyondData: boolean;
 * }}
 */
export function buildCrCellCustomerDetails({
  cohortKey,
  lag,
  displayMode,
  dataByMonth,
  dataByQuarter,
  dataByYear,
  firstOrderMonth,
  customerType,
  maxMonthKey,
  maxQuarterKey,
  maxYearNum,
}) {
  const nameLookup = buildOrgNameLookup(dataByMonth);

  let orgSet;
  if (displayMode === "month") {
    orgSet = getCohortOrgSetMonth(
      cohortKey,
      customerType,
      dataByMonth,
      firstOrderMonth,
    );
  } else if (displayMode === "quarter" && dataByQuarter) {
    orgSet = getCohortOrgSetQuarter(
      cohortKey,
      customerType,
      dataByQuarter,
      firstOrderMonth,
    );
  } else if (displayMode === "year" && dataByYear) {
    const y = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
    orgSet = getCohortOrgSetYear(y, customerType, dataByYear, firstOrderMonth);
  } else {
    return {
      rows: [],
      baselineLabel: "",
      retentionLabel: "",
      periodDesc: "",
      baselineCustomers: 0,
      retentionCustomers: 0,
      inactiveCustomers: 0,
      retentionPct: 0,
      isBeyondData: true,
      cohortKey,
      retentionKey: "",
      displayMode,
    };
  }

  const baselineLabel = formatCrPeriodShort(cohortKey, displayMode);
  let retentionKey;
  let isBeyondData = false;

  if (displayMode === "month") {
    retentionKey = addMonths(cohortKey, lag);
    if (maxMonthKey && retentionKey > maxMonthKey) isBeyondData = true;
  } else if (displayMode === "quarter") {
    retentionKey = addQuarters(cohortKey, lag);
    if (maxQuarterKey && String(retentionKey) > String(maxQuarterKey)) {
      isBeyondData = true;
    }
  } else {
    const y = typeof cohortKey === "number" ? cohortKey : Number(cohortKey);
    retentionKey = addYears(y, lag);
    if (maxYearNum != null && retentionKey > maxYearNum) isBeyondData = true;
  }

  const retentionLabel = formatCrPeriodShort(
    displayMode === "year" ? String(retentionKey) : retentionKey,
    displayMode,
  );

  let periodDesc;
  if (displayMode === "month") {
    periodDesc = `Tháng ${baselineLabel} → Tháng ${retentionLabel}`;
  } else if (displayMode === "quarter") {
    periodDesc = `${cohortKey} → ${retentionKey}`;
  } else {
    periodDesc = `Năm ${cohortKey} → Năm ${retentionKey}`;
  }

  const baselineCustomers = orgSet.size;
  const ids = [...orgSet].sort((a, b) => {
    const na = nameLookup.get(a) || a;
    const nb = nameLookup.get(b) || b;
    return na.localeCompare(nb, "vi");
  });

  // Xây rows rồi sort: isActive=true lên trước
  const rows = [];
  let retentionCustomers = 0;

  for (const id of ids) {
    let activeTn = false;
    if (!isBeyondData) {
      if (displayMode === "month") {
        activeTn = orgActiveInMonth(id, retentionKey, dataByMonth);
      } else if (displayMode === "quarter") {
        activeTn = orgActiveInQuarter(id, retentionKey, dataByQuarter);
      } else {
        activeTn = orgActiveInYear(id, retentionKey, dataByYear);
      }
    }
    if (activeTn) retentionCustomers += 1;

    rows.push({
      id,
      name: nameLookup.get(id) || id,
      baselineCell: "1 KH",
      retentionCell: activeTn ? "1 KH" : "—",
      isActive: activeTn,
    });
  }

  // "Có" lên trước, "Không" xuống dưới
  rows.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return a.name.localeCompare(b.name, "vi");
  });

  const inactiveCustomers = Math.max(0, baselineCustomers - retentionCustomers);
  const retentionPct =
    baselineCustomers > 0 ? (retentionCustomers / baselineCustomers) * 100 : 0;

  return {
    rows,
    baselineLabel,
    retentionLabel,
    periodDesc,
    baselineCustomers,
    retentionCustomers,
    inactiveCustomers,
    retentionPct,
    isBeyondData,
    cohortKey,
    retentionKey,
    displayMode,
  };
}
