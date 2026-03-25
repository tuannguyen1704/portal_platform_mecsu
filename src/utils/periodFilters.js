/**
 * Period filter helpers — month / quarter / year / day keys must not be mixed.
 * Switching periodType while keeping e.g. "2025-01" (month) in quarter mode
 * yields empty charts until periodValue is replaced.
 */

/**
 * @param {import('../services/dataIndexer').IndexManager|null|undefined} mgr
 * @param {string} periodType 'month' | 'quarter' | 'year' | 'day'
 * @param {string|null|undefined} periodValue
 */
export function isPeriodValueConsistentWithType(mgr, periodType, periodValue) {
  if (!mgr?.getIndexes()) return false;
  if (periodValue == null || periodValue === '') return false;

  switch (periodType) {
    case 'year':
      return mgr.getYears().map(String).includes(String(periodValue));
    case 'month':
      return mgr.getAllMonths().includes(periodValue);
    case 'quarter':
      return mgr.getAllQuarters().includes(periodValue);
    case 'day':
      return mgr.getAllDays().includes(periodValue);
    default:
      return false;
  }
}

/**
 * Default period for the type and calendar year (last period in that year with data).
 * @param {import('../services/dataIndexer').IndexManager|null|undefined} mgr
 */
export function getDefaultPeriodValueForType(mgr, periodType, year) {
  if (!mgr?.getIndexes()) return null;

  if (periodType === 'year') {
    return String(year);
  }
  if (periodType === 'day') {
    const days = mgr.getAllDays();
    if (days.length === 0) return null;
    return days[days.length - 1];
  }
  const periods =
    periodType === 'quarter' ? mgr.getAllQuarters()
    : periodType === 'month' ? mgr.getAllMonths()
    : [];
  const periodsForYear = periods.filter((p) => p.startsWith(`${year}-`));
  if (periodsForYear.length === 0) return null;
  return periodsForYear[periodsForYear.length - 1];
}

/**
 * Payload for updateFilter when user switches Tháng / Quý / Năm / Ngày.
 * Sets periodValue in the same update when index is ready so there is no empty frame.
 */
export function buildPeriodTypeChangePayload(indexManager, filters, nextPeriodType) {
  const nextValue =
    indexManager?.getIndexes() != null
      ? getDefaultPeriodValueForType(indexManager, nextPeriodType, filters.year)
      : null;
  if (nextValue != null) {
    return { periodType: nextPeriodType, periodValue: nextValue };
  }
  return { periodType: nextPeriodType };
}
