/**
 * Ba bang Top 20 San Pham: theo Doanh Thu, theo So Don, theo So KH.
 * Bo loc thoi gian: sidebar (nam) + thanh loc OverviewSalesBar.
 */

import { useMemo } from "react";
import DataTable from "../tables/DataTable";
import { useData } from "../../context/DataContext";
import {
  calculateRevenueByProduct,
  calculateOrdersByProduct,
  calculateCustomersByProduct,
} from "../../utils/businessMetrics";
const PART_TRUNC = 26;
const thProduct = "min-w-0 w-[42%]";
const thNum = "w-[18%]";

const productCol = {
  key: "partDisplay",
  header: "Sản phẩm",
  sortable: true,
  format: "productSku",
  maxLength: PART_TRUNC,
  thClassName: thProduct,
  cellClassName: "min-w-0",
};

const topByRevenueColumns = [
  productCol,
  {
    key: "revenue",
    header: "Doanh thu",
    align: "right",
    format: "revenueSkuPrimary",
    sortable: true,
    thClassName: thNum,
  },
  {
    key: "orders",
    header: "Đơn",
    align: "right",
    format: "numberSkuMuted",
    sortable: true,
    thClassName: thNum,
  },
  {
    key: "customers",
    header: "KH",
    align: "right",
    format: "numberSkuMuted",
    sortable: true,
    thClassName: thNum,
  },
];

const topByOrdersColumns = [
  productCol,
  {
    key: "orders",
    header: "Đơn",
    align: "right",
    format: "ordersSkuPrimary",
    sortable: true,
    thClassName: thNum,
  },
  {
    key: "revenue",
    header: "Doanh thu",
    align: "right",
    format: "revenueSkuMuted",
    sortable: true,
    thClassName: thNum,
  },
  {
    key: "customers",
    header: "KH",
    align: "right",
    format: "numberSkuMuted",
    sortable: true,
    thClassName: thNum,
  },
];

const topByCustomersColumns = [
  productCol,
  {
    key: "customers",
    header: "KH",
    align: "right",
    format: "customersSkuPrimary",
    sortable: true,
    thClassName: thNum,
  },
  {
    key: "revenue",
    header: "Doanh thu",
    align: "right",
    format: "revenueSkuMuted",
    sortable: true,
    thClassName: thNum,
  },
  {
    key: "orders",
    header: "Đơn",
    align: "right",
    format: "numberSkuMuted",
    sortable: true,
    thClassName: thNum,
  },
];


const tableProps = {
  showPagination: false,
  compact: true,
  borderlessRows: true,
  scrollableX: false,
  fixedLayout: true,
};

export default function ProductsSkuTables() {
  const { getFilteredData, indexBuildId, filters } = useData();

  const rows = useMemo(
    () => getFilteredData(),
    [
      getFilteredData,
      indexBuildId,
      filters.periodType,
      filters.periodValue,
      filters.year,
      filters.line,
      filters.salePerson,
      filters.customerType,
    ],
  );

  const topByRevenue = useMemo(
    () => calculateRevenueByProduct(rows, 20),
    [rows],
  );

  const topByOrders = useMemo(
    () => calculateOrdersByProduct(rows, 20),
    [rows],
  );

  const topByCustomers = useMemo(
    () => calculateCustomersByProduct(rows, 20),
    [rows],
  );

  return (
    <section className="font-sans text-[#1a1a1a]">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
        <div className="min-w-0">
          <DataTable
            title="Top 20 SP - Doanh Thu"
            data={topByRevenue}
            columns={topByRevenueColumns}
            {...tableProps}
          />
        </div>
        <div className="min-w-0">
          <DataTable
            title="Top 20 SP - Số Đơn"
            data={topByOrders}
            columns={topByOrdersColumns}
            {...tableProps}
          />
        </div>
        <div className="min-w-0">
          <DataTable
            title="Top 20 SP - Số KH"
            data={topByCustomers}
            columns={topByCustomersColumns}
            {...tableProps}
          />
        </div>
      </div>
    </section>
  );
}
