/**
 * Data Indexing Layer - Performance Optimization
 * 
 * This layer creates Map-based indexes for O(1) lookups.
 * Avoids repeatedly filtering the entire dataset.
 */

/**
 * Get year from a date object
 */
const getYear = (date) => date?.getFullYear();

/**
 * Get month from a date object (1-12)
 */
const getMonth = (date) => date?.getMonth() + 1;

/**
 * Get day from a date object (1-31)
 */
const getDay = (date) => date?.getDate();

/**
 * Get quarter from a date object (1-4)
 */
const getQuarter = (date) => {
  const month = getMonth(date);
  return Math.ceil(month / 3);
};

/**
 * Create a composite key for period-based indexing
 */
const createPeriodKey = (date, periodType) => {
  if (!date) return 'unknown';
  
  const year = getYear(date);
  
  switch (periodType) {
    case 'year':
      return `${year}`;
    case 'quarter':
      return `${year}-Q${getQuarter(date)}`;
    case 'month':
      return `${year}-${String(getMonth(date)).padStart(2, '0')}`;
    case 'day':
      return `${year}-${String(getMonth(date)).padStart(2, '0')}-${String(getDay(date)).padStart(2, '0')}`;
    default:
      return `${year}-${String(getMonth(date)).padStart(2, '0')}`;
  }
};

/**
 * Create all indexes for a dataset
 */
export const createIndexes = (data) => {
  if (!data || !data.length) {
    return {
      dataByYear: new Map(),
      dataByQuarter: new Map(),
      dataByMonth: new Map(),
      dataByDay: new Map(),
      dataByOrganization: new Map(),
      dataByPart: new Map(),
      dataByLine: new Map(),
      dataBySalePerson: new Map(),
      // Earliest order calendar day per org (YYYY-MM-DD) — "Khách hàng mới" for any period type
      firstAppearanceDay: new Map(),
    };
  }

  // Initialize Maps
  const dataByYear = new Map();
  const dataByQuarter = new Map();
  const dataByMonth = new Map();
  const dataByDay = new Map();
  const dataByOrganization = new Map();
  const dataByPart = new Map();
  const dataByLine = new Map();
  const dataBySalePerson = new Map();
  const firstAppearanceDay = new Map();

  // Single pass through data to build all indexes
  for (const row of data) {
    const date = row.orderDate;
    const year = getYear(date);
    const quarter = getQuarter(date);
    const month = getMonth(date);
    const day = getDay(date);
    const orgId = row.organization_id || 'unknown';
    const partId = row.part_id || 'unknown';
    const line = row.line || 'unknown';
    const salePerson = row.sale_person || row.main_sale_name || 'unknown';

    // Index by year
    if (!dataByYear.has(year)) {
      dataByYear.set(year, []);
    }
    dataByYear.get(year).push(row);

    // Index by quarter
    const quarterKey = `${year}-Q${quarter}`;
    if (!dataByQuarter.has(quarterKey)) {
      dataByQuarter.set(quarterKey, []);
    }
    dataByQuarter.get(quarterKey).push(row);

    // Index by month
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    if (!dataByMonth.has(monthKey)) {
      dataByMonth.set(monthKey, []);
    }
    dataByMonth.get(monthKey).push(row);

    // Index by day
    const dayKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (!dataByDay.has(dayKey)) {
      dataByDay.set(dayKey, []);
    }
    dataByDay.get(dayKey).push(row);

    // Index by organization
    if (!dataByOrganization.has(orgId)) {
      dataByOrganization.set(orgId, []);
    }
    dataByOrganization.get(orgId).push(row);

    // Index by part
    if (!dataByPart.has(partId)) {
      dataByPart.set(partId, []);
    }
    dataByPart.get(partId).push(row);

    // Index by line
    if (!dataByLine.has(line)) {
      dataByLine.set(line, []);
    }
    dataByLine.get(line).push(row);

    // Index by sale person
    if (!dataBySalePerson.has(salePerson)) {
      dataBySalePerson.set(salePerson, []);
    }
    dataBySalePerson.get(salePerson).push(row);

    if (!firstAppearanceDay.has(orgId) || dayKey < firstAppearanceDay.get(orgId)) {
      firstAppearanceDay.set(orgId, dayKey);
    }
  }

  return {
    dataByYear,
    dataByQuarter,
    dataByMonth,
    dataByDay,
    dataByOrganization,
    dataByPart,
    dataByLine,
    dataBySalePerson,
    firstAppearanceDay,
  };
};

/**
 * Get data for a specific period (O(1) lookup)
 */
export const getDataForPeriod = (indexes, periodType, periodValue) => {
  switch (periodType) {
    case 'year': {
      const y =
        typeof periodValue === 'string'
          ? parseInt(periodValue, 10)
          : periodValue;
      return indexes.dataByYear.get(Number.isNaN(y) ? periodValue : y) || [];
    }
    case 'quarter':
      return indexes.dataByQuarter.get(periodValue) || [];
    case 'month':
      return indexes.dataByMonth.get(periodValue) || [];
    case 'day':
      return indexes.dataByDay.get(periodValue) || [];
    default:
      return [];
  }
};

/**
 * Get available periods for a period type
 */
export const getAvailablePeriods = (indexes, periodType) => {
  switch (periodType) {
    case 'year':
      return Array.from(indexes.dataByYear.keys()).sort();
    case 'quarter':
      return Array.from(indexes.dataByQuarter.keys()).sort();
    case 'month':
      return Array.from(indexes.dataByMonth.keys()).sort();
    case 'day':
      return Array.from(indexes.dataByDay.keys()).sort();
    default:
      return [];
  }
};

/**
 * Index manager class for managing multiple indexes
 */
export class IndexManager {
  constructor() {
    this.indexes = null;
    this.lastIndexTime = 0;
  }

  /**
   * Build indexes for the given data
   */
  build(data) {
    const startTime = performance.now();
    this.indexes = createIndexes(data);
    this.lastIndexTime = performance.now() - startTime;
    console.log(`[IndexManager] Built indexes in ${this.lastIndexTime.toFixed(2)}ms for ${data.length} rows`);
    return this;
  }

  /**
   * Get all indexes
   */
  getIndexes() {
    return this.indexes;
  }

  /**
   * Get data for a specific period
   */
  getDataForPeriod(periodType, periodValue) {
    return getDataForPeriod(this.indexes, periodType, periodValue);
  }

  /**
   * Get all days across every year (for OverviewSalesBar day filter)
   */
  getAllDays() {
    return Array.from(this.indexes.dataByDay.keys()).sort();
  }

  /**
   * Get all days for a specific month (YYYY-MM → YYYY-MM-DD[])
   */
  getDaysForMonth(yearMonth) {
    const days = [];
    for (const key of this.indexes.dataByDay.keys()) {
      if (key.startsWith(`${yearMonth}-`)) {
        days.push(key);
      }
    }
    return days.sort();
  }

  /**
   * Get all months (for the shared datebox in OverviewSalesBar)
   */
  getAllMonths() {
    return Array.from(this.indexes.dataByMonth.keys()).sort();
  }

  /**
   * Get all quarters across every year
   */
  getAllQuarters() {
    return Array.from(this.indexes.dataByQuarter.keys()).sort();
  }

  /**
   * Get all years in the dataset
   */
  getYears() {
    return Array.from(this.indexes.dataByYear.keys()).sort((a, b) => b - a);
  }

  /**
   * Get all months for a specific year
   */
  getMonthsForYear(year) {
    const months = [];
    for (const key of this.indexes.dataByMonth.keys()) {
      if (key.startsWith(`${year}-`)) {
        months.push(key);
      }
    }
    return months.sort();
  }

  /**
   * Get all quarters for a specific year
   */
  getQuartersForYear(year) {
    const quarters = [];
    for (const key of this.indexes.dataByQuarter.keys()) {
      if (key.startsWith(`${year}-`)) {
        quarters.push(key);
      }
    }
    return quarters.sort();
  }

  /**
   * Get unique values for a field
   */
  getUniqueValues(field) {
    const fieldMap = {
      'line': this.indexes.dataByLine,
      'salePerson': this.indexes.dataBySalePerson,
      'organization': this.indexes.dataByOrganization,
      'part': this.indexes.dataByPart,
    };
    
    const index = fieldMap[field];
    if (!index) return [];
    
    return Array.from(index.keys()).sort();
  }
}

// Default singleton instance
export const indexManager = new IndexManager();

export default indexManager;
