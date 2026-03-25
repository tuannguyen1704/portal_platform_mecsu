/**
 * True if the customer's first-ever order day falls inside the selected period
 * (month / quarter / year / day). `firstDayKey` is YYYY-MM-DD from indexes.
 */
export function firstOrderMatchesNewInPeriod(firstDayKey, periodType, periodValue, year) {
  if (!firstDayKey || typeof firstDayKey !== 'string') return false;

  switch (periodType) {
    case 'month':
      return periodValue != null && firstDayKey.startsWith(String(periodValue));
    case 'quarter': {
      if (periodValue == null) return false;
      const m = /^(\d{4})-Q([1-4])$/.exec(String(periodValue));
      if (!m) return false;
      const y = Number(m[1]);
      const q = Number(m[2]);
      const startMonth = (q - 1) * 3 + 1;
      const fd = firstDayKey.slice(0, 7);
      const fy = Number(fd.slice(0, 4));
      const fm = Number(fd.slice(5, 7));
      return fy === y && fm >= startMonth && fm < startMonth + 3;
    }
    case 'year': {
      const y = year != null && year !== '' ? String(year) : null;
      return y != null && firstDayKey.startsWith(`${y}-`);
    }
    case 'day':
      return periodValue != null && firstDayKey === String(periodValue);
    default:
      return false;
  }
}

/**
 * filterData.js — Shared data filtering logic.
 *
 * Both DataContext.jsx and useDataProvider.js use identical filtering logic.
 * This module provides a single source of truth so the two don't diverge.
 *
 * @param {Object|null} indexes       — indexManager.getIndexes()
 * @param {Object}  filters          — { periodType, periodValue, year, line, salePerson, customerType }
 * @param {boolean} ignoreLine       — skip line filter (used by donut charts)
 * @returns {Array} filtered rows
 */
export function filterData(indexes, filters, { ignoreLine = false } = {}) {
  if (!indexes) return [];

  const { periodType, periodValue, year, line, salePerson, customerType } = filters;
  let data = [];

  if (periodType === 'year' && year) {
    data = indexes.dataByYear.get(year) || [];
  } else if (periodType === 'quarter' && periodValue) {
    data = indexes.dataByQuarter.get(periodValue) || [];
  } else if (periodType === 'month' && periodValue) {
    data = indexes.dataByMonth.get(periodValue) || [];
  } else if (periodType === 'day' && periodValue) {
    data = indexes.dataByDay.get(periodValue) || [];
  } else {
    data = indexes.dataByYear.get(year) || [];
  }

  if (!ignoreLine && line && line !== 'all') {
    data = data.filter((row) => row.line === line);
  }
  if (salePerson && salePerson !== 'all') {
    data = data.filter(
      (row) => row.sale_person === salePerson || row.main_sale_name === salePerson,
    );
  }

  // "Khách Hàng Mới" — first order ever is inside the selected month / quarter / year / day.
  if (customerType === 'new') {
    const firstDayMap = indexes.firstAppearanceDay;
    data = data.filter((row) => {
      const firstDay = firstDayMap?.get(row.organization_id);
      return firstOrderMatchesNewInPeriod(
        firstDay,
        periodType,
        periodValue,
        year,
      );
    });
  }

  return data;
}
