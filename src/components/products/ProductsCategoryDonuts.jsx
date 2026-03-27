/**
 * Hai donut: Danh mục cấp 1 (level1_category_name) và chi tiết (leaf_category_name), Top 15 + Khác.
 * Theo filter chung (không có filter trong card).
 */

import { useMemo } from "react";
import { useData } from "../../context/DataContext";
import CategoryRevenueDonut from "../charts/CategoryRevenueDonut";
import { buildTopNRevenueByField } from "../../utils/productCategoryAggregation";

function ProductsDonutCard({ title, children }) {
  return (
    <div className="chart-card-compact flex flex-col min-h-[440px] sm:min-h-[480px]">
      <div className="chart-header">
        <div className="chart-header__title-row w-full">
          <h2>{title}</h2>
        </div>
      </div>
      <div className="flex min-h-[380px] w-full flex-1 items-center justify-center py-2">
        {children}
      </div>
    </div>
  );
}

export default function ProductsCategoryDonuts() {
  const { getFilteredData, filters, indexBuildId } = useData();

  const rows = useMemo(
    () => getFilteredData(),
    [
      getFilteredData,
      filters.periodType,
      filters.periodValue,
      filters.year,
      filters.line,
      filters.salePerson,
      filters.customerType,
      indexBuildId,
    ],
  );

  const grandTotal = useMemo(
    () => rows.reduce((s, r) => s + (Number(r.total) || 0), 0),
    [rows],
  );

  const level1Data = useMemo(
    () => buildTopNRevenueByField(rows, "level1_category_name", 15),
    [rows],
  );

  const leafData = useMemo(
    () => buildTopNRevenueByField(rows, "leaf_category_name", 15),
    [rows],
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <ProductsDonutCard title="Danh Mục Cấp 1 (Top 15)">
        <CategoryRevenueDonut
          data={level1Data}
          tooltipPercentDenominator={grandTotal}
        />
      </ProductsDonutCard>
      <ProductsDonutCard title="Danh Mục Chi Tiết (Top 15)">
        <CategoryRevenueDonut
          data={leafData}
          tooltipPercentDenominator={grandTotal}
        />
      </ProductsDonutCard>
    </div>
  );
}
