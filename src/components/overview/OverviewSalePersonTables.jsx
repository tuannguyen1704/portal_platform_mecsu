/**
 * Hai bảng Sale Person theo filter chung Overview (không có bộ lọc riêng trên card).
 */

import { useMemo } from "react";
import DataTable from "../tables/DataTable";
import { calculateRevenueBySalePerson } from "../../utils/dataTransform";

const salePersonByRevenueColumns = [
  { key: "salePerson", header: "Sale Person", sortable: true },
  {
    key: "revenue",
    header: "Doanh Thu",
    align: "right",
    format: "revenueKpi",
    sortable: true,
  },
  {
    key: "orders",
    header: "Đơn hàng",
    align: "right",
    format: "ordersGreen",
    sortable: true,
  },
  {
    key: "customers",
    header: "KH",
    align: "right",
    format: "khGreen",
    sortable: true,
  },
];

const salePersonByKhColumns = [
  { key: "salePerson", header: "Sale Person", sortable: true },
  {
    key: "customers",
    header: "KH",
    align: "right",
    format: "khOrange",
    sortable: true,
  },
  {
    key: "orders",
    header: "Đơn hàng",
    align: "right",
    format: "ordersGreen",
    sortable: true,
  },
  {
    key: "revenue",
    header: "Doanh Thu",
    align: "right",
    format: "revenueKpiMuted",
    sortable: true,
  },
];

export default function OverviewSalePersonTables({ filteredData }) {
  const byRevenue = useMemo(
    () => calculateRevenueBySalePerson(filteredData),
    [filteredData],
  );

  const byCustomers = useMemo(
    () =>
      [...calculateRevenueBySalePerson(filteredData)].sort(
        (a, b) => b.customers - a.customers,
      ),
    [filteredData],
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <DataTable
        title="Sale Person - Doanh Thu"
        data={byRevenue}
        columns={salePersonByRevenueColumns}
        showPagination={false}
      />
      <DataTable
        title="Sale Person - Số Khách Hàng"
        data={byCustomers}
        columns={salePersonByKhColumns}
        showPagination={false}
      />
    </div>
  );
}
