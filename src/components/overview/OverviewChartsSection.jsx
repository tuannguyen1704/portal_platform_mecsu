/**
 * 2×2 grid of time-series charts for the Overview page.
 */

import RevenueChart from "../charts/RevenueChart";
import CustomersOverTimeChart from "../charts/CustomersOverTimeChart";
import OrdersOverTimeChart from "../charts/OrdersOverTimeChart";
import SkusOverTimeChart from "../charts/SkusOverTimeChart";

export default function OverviewChartsSection({
  revenueSeries,
  customersSeries,
  ordersSeries,
  skusSeries,
  chartRemountKey,
}) {
  const rk = chartRemountKey ?? "charts";

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <RevenueChart
          key={`${rk}-rev`}
          data={revenueSeries.chartData}
        />
        <CustomersOverTimeChart
          key={`${rk}-cust`}
          data={customersSeries.chartData}
          uniqueCustomersTotal={customersSeries.customersWindowUnique}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <OrdersOverTimeChart
          key={`${rk}-ord`}
          data={ordersSeries.chartData}
        />
        <SkusOverTimeChart
          key={`${rk}-sku`}
          data={skusSeries.chartData}
        />
      </div>
    </>
  );
}
