/**
 * Trang Sản Phẩm — thanh lọc kỳ giống Tổng Quan (không có Loại KH).
 * Biểu đồ: Số Mã Sản Phẩm (bar) + Đơn Hàng (line) theo thời gian.
 */

import { useMemo } from "react";
import { useData } from "../context/DataContext";
import OverviewSalesBar from "../components/overview/OverviewSalesBar";
import ProductsSkusOrdersChart from "../components/products/ProductsSkusOrdersChart";
import ProductsCategoryDonuts from "../components/products/ProductsCategoryDonuts";
import ProductsBrandBarCharts from "../components/products/ProductsBrandBarCharts";
import ProductsSkuTables from "../components/products/ProductsSkuTables";
import { PageSkeleton } from "../components/ui/Skeleton";
import {
  buildRollingMonthSeries,
  buildRollingQuarterSeries,
  resolveChartEndMonthKey,
  resolveChartEndQuarterKey,
} from "../utils/dataTransform";
import { countUniqueSkus, countUniqueOrders } from "../utils/aggregations";
import { getDataForPeriods } from "../utils/batchData";

export default function Products() {
  const { filters, isLoading, indexManager, indexBuildId } = useData();

  const indexes = indexManager?.getIndexes();

  // ── Chart time-series: sku count + order count per period ─────────────────
  const chartData = useMemo(() => {
    if (!indexes) return [];

    if (filters.periodType === "quarter") {
      const endQ = resolveChartEndQuarterKey(filters, indexManager);
      if (!endQ) return [];

      const { periodType, periodValue, year, line, salePerson } = filters;
      const series = buildRollingQuarterSeries(indexes, endQ, {
        periodType,
        periodValue,
        year,
        line,
        salePerson,
      });

      const periods = series.map((s) => s.period);
      const rowsMap = getDataForPeriods(indexes, "quarter", periods, {
        line,
        salePerson,
      });

      let runningSkus = 0;
      let runningOrders = 0;
      let prevYear = null;

      return series.map((s) => {
        const rows = rowsMap.get(s.period) ?? [];
        const y = parseInt(s.period.slice(0, 4), 10);

        // Reset khi chuyển năm mới
        if (prevYear !== null && y !== prevYear) {
          runningSkus = 0;
          runningOrders = 0;
        }
        prevYear = y;

        runningSkus += countUniqueSkus(rows);
        runningOrders += countUniqueOrders(rows);

        return {
          period: s.period,
          skus: runningSkus,
          orders: runningOrders,
        };
      });
    }

    if (filters.periodType === "year") {
      // Một điểm duy nhất: tổng SKU + tổng đơn trong năm đã chọn (theo filter line/salePerson)
      const y = filters.year;
      const yearRows =
        indexes.dataByYear?.get(y) ?? indexes.dataByYear?.get(Number(y)) ?? [];

      let rows = yearRows;
      const { line, salePerson } = filters;
      if (line && line !== "all") {
        rows = rows.filter((r) => String(r.line ?? "").trim() === String(line));
      }
      if (salePerson && salePerson !== "all") {
        const sp = String(salePerson);
        rows = rows.filter(
          (r) => String(r.sale_person ?? r.main_sale_name ?? "").trim() === sp,
        );
      }

      if (!rows.length) return [];

      return [
        {
          period: String(y),
          skus: countUniqueSkus(rows),
          orders: countUniqueOrders(rows),
        },
      ];
    }

    // Default: rolling 13 months
    const endM = resolveChartEndMonthKey(filters, indexManager);
    if (!endM) return [];

    const series = buildRollingMonthSeries(indexes, endM, 13, {
      periodType: filters.periodType,
      periodValue: filters.periodValue,
      year: filters.year,
      line: filters.line,
      salePerson: filters.salePerson,
    });

    return series.map((s) => ({
      period: s.period,
      skus: s.skus ?? 0,
      orders: s.orders ?? 0,
    }));
  }, [
    indexes,
    indexBuildId,
    filters.periodType,
    filters.periodValue,
    filters.year,
    filters.line,
    filters.salePerson,
    indexManager,
  ]);

  if (isLoading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <OverviewSalesBar variant="products" />
      <ProductsSkusOrdersChart data={chartData} />
      <ProductsCategoryDonuts />
      <ProductsBrandBarCharts />
      <ProductsSkuTables />
    </div>
  );
}
