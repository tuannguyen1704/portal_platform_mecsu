/**
 * Top 20 khách hàng theo filter chung Overview (không có bộ lọc trên card).
 */

import { useMemo, useState } from "react";
import DataTable from "../tables/DataTable";
import CustomerDetailModal from "./CustomerDetailModal";
import { useData } from "../../context/DataContext";
import {
  calculateOrdersByCustomer,
  calculateRevenueByCustomer,
} from "../../utils/dataTransform";
import { getMinMaxOrderDates } from "../../utils/businessMetrics";

const TOP_N = 20;

const topByRevenueColumns = [
  { key: "customerName", header: "Khách hàng", sortable: true },
  {
    key: "revenue",
    header: "Doanh thu",
    align: "right",
    format: "revenueKpi",
    sortable: true,
  },
  {
    key: "orders",
    header: "Đơn hàng",
    align: "right",
    format: "number",
    sortable: true,
  },
];

const topByOrdersColumns = [
  { key: "customerName", header: "Khách hàng", sortable: true },
  {
    key: "orders",
    header: "Đơn hàng",
    align: "right",
    format: "ordersPrimaryGreen",
    sortable: true,
  },
  {
    key: "revenue",
    header: "Doanh thu",
    align: "right",
    format: "revenueKpiDark",
    sortable: true,
  },
];

export default function OverviewTopCustomerTables({
  filteredData,
  /** Full company dataset — used for modal chart, bypasses header date filter */
  combinedData,
}) {
  const { filters } = useData();
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  // Company-wide min/max dates — used to anchor the customer modal chart
  // independent of the header datebox filter.
  const companyMinMax = useMemo(
    () => getMinMaxOrderDates(combinedData ?? []),
    [combinedData],
  );

  // Company-wide totals — ignores header datebox filter
  const byRevenue = useMemo(
    () => calculateRevenueByCustomer(combinedData ?? [], TOP_N),
    [combinedData],
  );

  const byOrders = useMemo(
    () => calculateOrdersByCustomer(combinedData ?? [], TOP_N),
    [combinedData],
  );

  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DataTable
          title="Top 20 KH - Doanh Thu"
          data={byRevenue}
          columns={topByRevenueColumns}
          showPagination={false}
          customerRowClick
          onCustomerClick={setSelectedCustomer}
        />
        <DataTable
          title="Top 20 KH - Số Đơn"
          data={byOrders}
          columns={topByOrdersColumns}
          showPagination={false}
          customerRowClick
          onCustomerClick={setSelectedCustomer}
        />
      </div>

      <CustomerDetailModal
        open={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        customer={selectedCustomer}
        filteredData={filteredData ?? []}
        periodType={filters.periodType}
        companyMinMax={companyMinMax}
        combinedData={combinedData ?? []}
      />
    </>
  );
}
