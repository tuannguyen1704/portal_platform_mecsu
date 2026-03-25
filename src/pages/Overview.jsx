/**
 * Overview Page — thin orchestrator.
 *
 * Responsibilities:
 *  - Fetch raw state from useData()
 *  - Compute chart series, window metrics, KPI stats
 *  - Render layout: header bar → KPI+Donuts → Charts → Tables
 *
 * All heavy computation (chart series, KPI stats, table aggregations) stays here so
 * child components receive plain data props and stay pure / testable.
 */

import { useMemo } from "react";
import { useData } from "../context/DataContext";
import OverviewSalesBar from "../components/overview/OverviewSalesBar";
import OverviewKPISection from "../components/overview/OverviewKPISection";
import OverviewRevenueDonuts from "../components/overview/OverviewRevenueDonuts";
import OverviewChartsSection from "../components/overview/OverviewChartsSection";
import OverviewTablesSection from "../components/overview/OverviewTablesSection";
import { PageSkeleton } from "../components/ui/Skeleton";
import {
  buildRollingMonthSeries,
  buildRollingQuarterSeries,
  buildYearTotalChartSeries,
  countUniqueCustomersAcrossMonths,
  resolveChartYearForYearMode,
  resolveChartEndMonthKey,
  resolveChartEndQuarterKey,
  getDashboardStats,
  calculateMoMChange,
  calculateYoYChange,
} from "../utils/dataTransform";
import {
  getDataForPeriods,
  countUniqueAcrossPeriods,
} from "../utils/batchData";
import { firstOrderMatchesNewInPeriod } from "../utils/filterData";

export default function Overview() {
  const {
    getFilteredData,
    filters,
    isLoading,
    indexManager,
    combinedData,
    indexBuildId,
  } = useData();

  // ── Derived: filtered data for KPI / table aggregations ────────────────────
  const filteredData = useMemo(
    () => getFilteredData(),
    [
      getFilteredData,
      filters.periodType,
      filters.periodValue,
      filters.year,
      filters.line,
      filters.salePerson,
      filters.customerType,
    ],
  );

  // ── Derived: chart time-series + window metrics ─────────────────────────────
  const chartMetrics = useMemo(() => {
    const empty = {
      chartData: [],
      customersWindowUnique: 0,
    };
    if (!indexManager?.getIndexes()) return empty;
    const indexes = indexManager.getIndexes();

    // Year mode: one bar per month, window = all months in that year
    if (filters.periodType === "year") {
      const y = resolveChartYearForYearMode(filters);
      if (y == null) return empty;
      const series = buildYearTotalChartSeries(indexes, y);
      const point = series[0];
      return {
        chartData: series,
        customersWindowUnique: point?.customers ?? 0,
      };
    }

    // Quarter mode: 4Q of prev year + Q1..current in current year
    if (filters.periodType === "quarter") {
      const endQ = resolveChartEndQuarterKey(filters, indexManager);
      if (!endQ) return empty;
      const series = buildRollingQuarterSeries(indexes, endQ, filters);

      let maxYear = 0;
      for (const s of series) {
        const m = s.period.match(/^(\d{4})-Q[1-4]$/);
        if (m) {
          const y = parseInt(m[1], 10);
          if (y > maxYear) maxYear = y;
        }
      }

      // Batch fetch all previous-year quarters (N+1 → 1 call)
      const prevQuarters = series
        .map((s) => s.period)
        .filter((p) => {
          const m = p.match(/^(\d{4})-Q[1-4]$/);
          return m && parseInt(m[1], 10) !== maxYear;
        });

      const customersWindowUnique = countUniqueAcrossPeriods(
        indexes,
        "quarter",
        prevQuarters,
        "organization_id",
        filters,
      );

      let currentYearCust = 0;
      for (const s of series) {
        const m = s.period.match(/^(\d{4})-Q[1-4]$/);
        if (m && parseInt(m[1], 10) === maxYear) {
          if (s.customers > currentYearCust) currentYearCust = s.customers;
        }
      }
      return {
        chartData: series,
        customersWindowUnique: customersWindowUnique + currentYearCust,
      };
    }

    // Month mode: last 13 months rolling
    const endKey = resolveChartEndMonthKey(filters, indexManager);
    if (!endKey) return empty;
    const series = buildRollingMonthSeries(indexes, endKey, 13, filters);
    const monthKeys = series.map((s) => s.period);
    const customersWindowUnique = countUniqueCustomersAcrossMonths(
      indexes,
      monthKeys,
      filters,
    );
    return {
      chartData: series,
      customersWindowUnique,
    };
  }, [filters, indexManager, indexBuildId]);

  // ── Derived: KPI stats (computed once at page level, shared with KPICards) ─
  const kpiStats = useMemo(() => {
    if (!filteredData || filteredData.length === 0) return null;
    return getDashboardStats(filteredData);
  }, [filteredData]);

  const previousPeriod = useMemo(() => {
    if (!filters.periodValue) return null;
    if (filters.periodType === "month") {
      const [year, monthStr] = filters.periodValue.split("-");
      const month = parseInt(monthStr, 10);
      if (Number.isNaN(month)) return null;
      if (month === 1) return `${parseInt(year, 10) - 1}-12`;
      return `${year}-${String(month - 1).padStart(2, "0")}`;
    }
    if (filters.periodType === "quarter") {
      const m = filters.periodValue.match(/^(\d{4})-Q([1-4])$/);
      if (!m) return null;
      const y = parseInt(m[1], 10);
      const q = parseInt(m[2], 10);
      if (q === 1) return `${y - 1}-Q4`;
      return `${y}-Q${q - 1}`;
    }
    return null;
  }, [filters.periodType, filters.periodValue]);

  const previousYearPeriod = useMemo(() => {
    if (!filters.periodValue) return null;
    if (filters.periodType === "month") {
      const [y, m] = filters.periodValue.split("-");
      return `${parseInt(y, 10) - 1}-${m}`;
    }
    if (filters.periodType === "quarter") {
      const m = filters.periodValue.match(/^(\d{4})-(Q[1-4])$/);
      if (!m) return null;
      return `${parseInt(m[1], 10) - 1}-${m[2]}`;
    }
    if (filters.periodType === "year") {
      const y = parseInt(filters.periodValue, 10);
      return Number.isNaN(y) ? null : String(y - 1);
    }
    return null;
  }, [filters.periodType, filters.periodValue]);

  const kpiMomChange = useMemo(() => {
    if (!previousPeriod || !kpiStats || !indexManager?.getIndexes())
      return null;
    const idx = indexManager.getIndexes();
    const prevData =
      (filters.periodType === "year"
        ? idx.dataByYear.get(previousPeriod)
        : filters.periodType === "quarter"
          ? idx.dataByQuarter.get(previousPeriod)
          : idx.dataByMonth.get(previousPeriod)) || [];
    const prevFiltered =
      filters.customerType === "new"
        ? prevData.filter((row) => {
            const firstDay = idx.firstAppearanceDay.get(row.organization_id);
            return firstOrderMatchesNewInPeriod(
              firstDay,
              filters.periodType,
              previousPeriod,
              filters.year,
            );
          })
        : prevData;
    const prevStats = getDashboardStats(prevFiltered);
    if (!prevStats) return null;
    return {
      revenue: calculateMoMChange(
        kpiStats.totalRevenue,
        prevStats.totalRevenue,
      ),
      customers: calculateMoMChange(
        kpiStats.totalCustomers,
        prevStats.totalCustomers,
      ),
      orders: calculateMoMChange(kpiStats.totalOrders, prevStats.totalOrders),
      skus: calculateMoMChange(kpiStats.totalSkus, prevStats.totalSkus),
    };
  }, [
    previousPeriod,
    kpiStats,
    indexManager,
    filters.periodType,
    filters.customerType,
    indexBuildId,
  ]);

  const kpiYoyChange = useMemo(() => {
    if (!previousYearPeriod || !kpiStats || !indexManager?.getIndexes())
      return null;
    const idx = indexManager.getIndexes();
    const prevData =
      (filters.periodType === "year"
        ? idx.dataByYear.get(Number(previousYearPeriod))
        : filters.periodType === "quarter"
          ? idx.dataByQuarter.get(previousYearPeriod)
          : filters.periodType === "month"
            ? idx.dataByMonth.get(previousYearPeriod)
            : null) || [];
    const prevFiltered =
      filters.customerType === "new"
        ? prevData.filter((row) => {
            const firstDay = idx.firstAppearanceDay.get(row.organization_id);
            return firstOrderMatchesNewInPeriod(
              firstDay,
              filters.periodType,
              previousYearPeriod,
              filters.year,
            );
          })
        : prevData;
    const prevStats = getDashboardStats(prevFiltered);
    if (!prevStats) return null;
    return {
      revenue: calculateYoYChange(
        kpiStats.totalRevenue,
        prevStats.totalRevenue,
      ),
      customers: calculateYoYChange(
        kpiStats.totalCustomers,
        prevStats.totalCustomers,
      ),
      orders: calculateYoYChange(kpiStats.totalOrders, prevStats.totalOrders),
      skus: calculateYoYChange(kpiStats.totalSkus, prevStats.totalSkus),
    };
  }, [
    previousYearPeriod,
    kpiStats,
    indexManager,
    filters.periodType,
    filters.customerType,
    indexBuildId,
  ]);

  if (isLoading) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <OverviewSalesBar />

      <OverviewKPISection
        stats={kpiStats}
        momChange={kpiMomChange}
        yoyChange={kpiYoyChange}
        periodType={filters.periodType}
      />

      <OverviewChartsSection
        chartData={chartMetrics.chartData}
        customersWindowUnique={chartMetrics.customersWindowUnique}
        chartRemountKey={`${filters.periodType}-${String(filters.periodValue)}-${filters.customerType}-${indexBuildId}`}
      />

      <OverviewRevenueDonuts
        key={`${filters.periodType}-${String(filters.periodValue)}-${filters.customerType}-${indexBuildId}`}
      />

      <OverviewTablesSection
        filteredData={filteredData}
        combinedData={combinedData}
        filters={filters}
      />
    </div>
  );
}
