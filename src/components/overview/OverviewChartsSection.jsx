/**
 * 2×2 grid of time-series charts for the Overview page.
 */

import RevenueChart from "../charts/RevenueChart";
import CustomersOverTimeChart from "../charts/CustomersOverTimeChart";
import OrdersOverTimeChart from "../charts/OrdersOverTimeChart";
import SkusOverTimeChart from "../charts/SkusOverTimeChart";

export default function OverviewChartsSection({
  chartData,
  customersWindowUnique,
  /** Remount charts when filters / data window change so Recharts runs enter animations */
  chartRemountKey,
}) {
  const rk = chartRemountKey ?? "charts";
  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <RevenueChart key={rk} data={chartData} />
        <CustomersOverTimeChart
          key={rk}
          data={chartData}
          uniqueCustomersTotal={customersWindowUnique}
          highlightLast={2}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <OrdersOverTimeChart key={rk} data={chartData} highlightLast={2} />
        <SkusOverTimeChart key={rk} data={chartData} highlightLast={2} />
      </div>
    </>
  );
}
