/**
 * 2×2 grid of tables for the Overview page.
 * Handles top-customer modal state internally.
 */

import { useMemo, useState } from "react";
import DataTable from "../tables/DataTable";
import CustomerDetailModal from "./CustomerDetailModal";
import {
  calculateRevenueBySalePerson,
  calculateRevenueByCustomer,
  calculateOrdersByCustomer,
} from "../../utils/dataTransform";
import { formatDashboardFilterSubtitle } from "../../utils/formatters";

export default function OverviewTablesSection({ filteredData, combinedData, filters }) {
  const [customerModal, setCustomerModal] = useState(null);

  const customerModalRows = useMemo(() => {
    if (!customerModal?.customerId || !combinedData?.length) return [];
    return combinedData.filter(
      (r) => r.organization_id === customerModal.customerId,
    );
  }, [combinedData, customerModal]);

  // Sale Person — xếp theo doanh thu (top 10)
  const salePersonData = useMemo(
    () => calculateRevenueBySalePerson(filteredData).slice(0, 10),
    [filteredData],
  );

  // Sale Person — xếp theo số KH (top 20)
  const salePersonByKhData = useMemo(
    () =>
      [...calculateRevenueBySalePerson(filteredData)]
        .sort((a, b) => b.customers - a.customers)
        .slice(0, 20),
    [filteredData],
  );

  // Top 20 KH theo doanh thu / theo số đơn
  const topKhByRevenue = useMemo(
    () => calculateRevenueByCustomer(filteredData, 20),
    [filteredData],
  );
  const topKhByOrders = useMemo(
    () => calculateOrdersByCustomer(filteredData, 20),
    [filteredData],
  );

  // Column definitions
  const salePersonColumns = [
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
      align: "center",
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

  const topKhNameCell =
    "whitespace-normal break-words max-w-[min(280px,42vw)] min-w-0";

  const topKhByRevenueColumns = [
    {
      key: "customerName",
      header: "Khách hàng",
      sortable: true,
      cellClassName: topKhNameCell,
    },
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
  ];

  const topKhByOrdersColumns = [
    {
      key: "customerName",
      header: "Khách hàng",
      sortable: true,
      cellClassName: topKhNameCell,
    },
    {
      key: "orders",
      header: "Đơn hàng",
      align: "right",
      format: "ordersPrimaryGreen",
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

  const handleCustomerClick = (row) => {
    setCustomerModal({
      customerId: row.customerId,
      customerName: row.customerName,
    });
  };

  const subtitle = formatDashboardFilterSubtitle(filters);

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DataTable
          title="Sale Person - Doanh Thu"
          subtitle={subtitle}
          data={salePersonData}
          columns={salePersonColumns}
          pageSize={10}
        />

        <DataTable
          title="Sale Person - Số Khách Hàng"
          subtitle={subtitle}
          data={salePersonByKhData}
          columns={salePersonByKhColumns}
          pageSize={20}
          showPagination={false}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DataTable
          title="Top 20 KH - Doanh Thu"
          subtitle={subtitle}
          data={topKhByRevenue}
          columns={topKhByRevenueColumns}
          pageSize={20}
          showPagination={false}
          onCustomerClick={handleCustomerClick}
          customerRowClick
        />

        <DataTable
          title="Top 20 KH - Số Đơn"
          subtitle={subtitle}
          data={topKhByOrders}
          columns={topKhByOrdersColumns}
          pageSize={20}
          showPagination={false}
          onCustomerClick={handleCustomerClick}
          customerRowClick
        />
      </div>

      <CustomerDetailModal
        open={customerModal != null}
        onClose={() => setCustomerModal(null)}
        customerName={customerModal?.customerName ?? ""}
        rows={customerModalRows}
      />
    </>
  );
}
