/**
 * Data Layer - Data Loader Service
 * 
 * Responsibilities:
 * - Load JSON datasets from files
 * - Clean invalid rows
 * - Normalize field types (parseFloat, parseInt, dates)
 * - Return raw normalized data only (no aggregations)
 */

// Field type definitions for normalization
export const FIELD_TYPES = {
  ORDER_ID: 'string',
  ORDER_DATE: 'date',
  ORGANIZATION_ID: 'string',
  PART_ID: 'string',
  QUANTITY: 'number',
  PRICE: 'number',
  TOTAL: 'number',
  AVERAGE_COST: 'number',
};

// Expected numeric fields that need parsing
const NUMERIC_FIELDS = ['quantity', 'price', 'total', 'average_cost'];

/**
 * Map level1_category_name → product line (M00, M1, M6, MB, MM).
 * Applied only when the row has no explicit line field.
 * Covers every level1_category_name found in Ecommerce_Sale_2025.json.
 */
const CATEGORY_TO_LINE = {
  // M00 — Vật tư đường ống (các sản phẩm ống, phụ kiện ống)
  "Vật Tư Đường Ống": "M00",

  // M1 — Vật tư gia công cơ khí (mũi khoan, taro, đá cắt, nhám…)
  "Vật Tư Gia Công": "M1",

  // M6 — Sơn, keo, bôi trơn, hóa chất
  "Sơn - Keo - Bôi Trơn": "M6",

  // MB — Linh kiện lắp ghép cơ khí, truyền động, khí nén, nhà xưởng
  "Linh Kiện Lắp Ghép": "MB",
  "Linh Kiện Truyền Động": "MB",
  "Phụ Kiện Khí Nén": "MB",
  "Vật Tư Nhà Xưởng": "MB",
  "Phụ Kiện Cửa": "MB",
  "Phụ Kiện Nâng Hạ": "MB",
  "Thiết Bị Điện": "MB",

  // MM — Dụng cụ (đo, cầm tay, máy) và sản phẩm có thương hiệu
  "Dụng Cụ Đo": "MM",
  "Dụng Cụ Cầm Tay": "MM",
  "Máy Gia Công": "MM",
};

/** Fallback line when category has no explicit mapping */
const DEFAULT_LINE = "M00";

/**
 * Parse a value as number, returns 0 for invalid values
 */
const parseNumeric = (value) => {
  if (value === null || value === undefined || value === '') return 0;
  const num = parseFloat(value);
  return isNaN(num) ? 0 : num;
};

/**
 * Parse date string to Date object
 * Supports formats: YYYY-MM-DD, YYYY/MM/DD, MM/DD/YYYY
 */
const parseDate = (dateStr) => {
  if (!dateStr) return null;
  
  // Try ISO format first (YYYY-MM-DD)
  let date = new Date(dateStr);
  if (!isNaN(date.getTime())) return date;
  
  // Try other formats
  const parts = dateStr.split(/[-\/]/);
  if (parts.length === 3) {
    // Assume YYYY-MM-DD or MM/DD/YYYY
    if (parts[0].length === 4) {
      date = new Date(parts[0], parts[1] - 1, parts[2]);
    } else {
      date = new Date(parts[2], parts[0] - 1, parts[1]);
    }
    if (!isNaN(date.getTime())) return date;
  }
  
  return null;
};

/**
 * Clean and normalize a single row
 */
const normalizeRow = (row, index) => {
  const normalized = {
    _index: index,
    _valid: true,
  };
  
  // Copy and normalize all fields
  for (const [key, value] of Object.entries(row)) {
    const lowerKey = key.toLowerCase();
    
    if (NUMERIC_FIELDS.includes(lowerKey)) {
      normalized[key] = parseNumeric(value);
    } else if (lowerKey === 'order_date' || lowerKey === 'date') {
      normalized.orderDate = parseDate(value);
      normalized.orderDateStr = value;
    } else {
      normalized[key] = value;
    }
  }

  // Canonical snake_case for filters + KPIs (2026 export uses PascalCase in places)
  if (normalized.main_sale_name == null && normalized.Main_Sale_Name != null) {
    normalized.main_sale_name = normalized.Main_Sale_Name;
  }
  if (normalized.sale_person == null && normalized.SO_Sale_Name != null) {
    normalized.sale_person = normalized.SO_Sale_Name;
  }
  if (normalized.organization_id == null && normalized.Organization_Id != null) {
    normalized.organization_id = normalized.Organization_Id;
  }
  if (normalized.part_id == null && normalized.Part_Id != null) {
    normalized.part_id = normalized.Part_Id;
  }

  // Product line (M00, M1, M6, MB, MM) — support keys from both JSON exports
  // Fallback: derive from level1_category_name if no explicit line field is present.
  if (normalized.line == null || String(normalized.line).trim() === '') {
    const rawLine =
      normalized.Line ??
      normalized.LINE ??
      normalized.product_line ??
      normalized.Product_Line ??
      normalized.line_id ??
      normalized.Line_ID ??
      normalized.line_code ??
      normalized.Line_Code;
    if (rawLine != null && String(rawLine).trim() !== '') {
      normalized.line = String(rawLine).trim();
    } else {
      // Infer line from category when no explicit field exists
      const cat = normalized.level1_category_name?.trim() ?? '';
      normalized.line = CATEGORY_TO_LINE[cat] ?? DEFAULT_LINE;
    }
  } else {
    normalized.line = String(normalized.line).trim();
  }

  // Validate required fields
  if (!normalized.orderDate || !normalized.order_id) {
    normalized._valid = false;
  }
  
  return normalized;
};

/**
 * Load and normalize data from a single JSON file
 */
export const loadDataset = async (url) => {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const rawData = await response.json();
    
    // Handle both array and {data: []} formats
    const dataArray = Array.isArray(rawData) ? rawData : rawData.data || [];
    
    // Normalize each row
    const normalized = dataArray.map((row, index) => normalizeRow(row, index));
    
    // Filter out invalid rows
    const validData = normalized.filter(row => row._valid);
    const invalidCount = normalized.length - validData.length;
    
    console.log(`[DataLoader] Loaded ${validData.length} valid rows from ${url}${invalidCount > 0 ? ` (${invalidCount} invalid rows skipped)` : ''}`);
    
    return validData;
  } catch (error) {
    console.error(`[DataLoader] Error loading ${url}:`, error);
    return [];
  }
};

/**
 * Merge multiple datasets (2025 + 2026)
 */
export const mergeDatasets = (datasets) => {
  const merged = [];
  
  for (const dataset of datasets) {
    if (Array.isArray(dataset)) {
      merged.push(...dataset);
    }
  }
  
  // Re-index after merge
  return merged.map((row, index) => ({ ...row, _index: index }));
};

/**
 * Combine two exports by calendar year (matches business rule):
 * - Rows with orderDate in 2025 → only from `Ecommerce_Sale_2025.json` dataset
 * - Rows with orderDate in 2026+ → only from `Ecommerce_Sale.json` dataset
 *
 * Prevents double-counting if either file ever contains overlapping years.
 * Rows without a valid orderDate are skipped.
 */
export const mergeEcommerceSalesByYear = (rowsFrom2025File, rowsFromCurrentFile) => {
  const y2025 = [];
  const y2026Plus = [];

  for (const row of rowsFrom2025File) {
    const y = row.orderDate?.getFullYear();
    if (y === 2025) y2025.push(row);
  }
  for (const row of rowsFromCurrentFile) {
    const y = row.orderDate?.getFullYear();
    if (Number.isFinite(y) && y >= 2026) y2026Plus.push(row);
  }

  if (import.meta.env?.DEV) {
    const drop25 = rowsFrom2025File.length - y2025.length;
    const dropCur = rowsFromCurrentFile.length - y2026Plus.length;
    console.info("[DataLoader] mergeEcommerceSalesByYear:", {
      kept2025: y2025.length,
      droppedFrom2025File: drop25,
      kept2026Plus: y2026Plus.length,
      droppedFromCurrentFile: dropCur,
      combined: y2025.length + y2026Plus.length,
    });
  }

  const merged = [...y2025, ...y2026Plus];
  return merged.map((row, index) => ({ ...row, _index: index }));
};

/**
 * Create a data loader with caching
 * Cache entries expire after MAX_CACHE_AGE_MS to prevent unbounded memory growth.
 * The singleton instance is still exported for convenience but uses bounded cache.
 */
const MAX_CACHE_SIZE = 20;          // max entries before LRU eviction
const MAX_CACHE_AGE_MS = 10 * 60 * 1000; // 10 minutes

export const createDataLoader = () => {
  const cache = new Map();
  let accessOrder = []; // track insertion/usage order for LRU

  const evictIfNeeded = () => {
    if (cache.size >= MAX_CACHE_SIZE) {
      const oldest = accessOrder.shift();
      cache.delete(oldest);
    }
  };

  const touch = (url) => {
    accessOrder = accessOrder.filter((u) => u !== url);
    accessOrder.push(url);
  };

  return {
    /**
     * Load data with bounded caching + LRU eviction
     */
    async load(url, useCache = true) {
      if (useCache && cache.has(url)) {
        const entry = cache.get(url);
        // Evict stale entry
        if (Date.now() - entry.timestamp > MAX_CACHE_AGE_MS) {
          cache.delete(url);
          accessOrder = accessOrder.filter((u) => u !== url);
        } else {
          touch(url);
          return entry.data;
        }
      }

      evictIfNeeded();
      const data = await loadDataset(url);
      cache.set(url, { data, timestamp: Date.now() });
      touch(url);
      return data;
    },

    /**
     * Clear cache — called on reload to ensure fresh data
     */
    clearCache() {
      cache.clear();
      accessOrder = [];
    },

    /**
     * Reload data (bypass cache)
     */
    async reload(url) {
      return this.load(url, false);
    },

    /**
     * Invalidate a single entry (e.g. on file change)
     */
    invalidate(url) {
      cache.delete(url);
      accessOrder = accessOrder.filter((u) => u !== url);
    },

    /**
     * Get cache stats for debugging
     */
    getCacheStats() {
      return {
        size: cache.size,
        maxSize: MAX_CACHE_SIZE,
        age: MAX_CACHE_AGE_MS,
        entries: Array.from(cache.keys()),
      };
    },
  };
};

// Default singleton instance
export const dataLoader = createDataLoader();

export default dataLoader;
