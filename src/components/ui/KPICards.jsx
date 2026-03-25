/**
 * KPI Cards Container Component
 *
 * Receives pre-computed stats + MoM/YoY changes from parent (Overview page)
 * so the computation runs once instead of being duplicated.
 */

import KPICard from "./KPICard";

export default function KPICards({ stats, momChange, yoyChange, isLoading, periodType }) {
  if (isLoading || !stats) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm animate-pulse"
          >
            <div className="h-4 bg-slate-200 rounded w-24 mb-4"></div>
            <div className="h-8 bg-slate-200 rounded w-32 mb-2"></div>
            <div className="h-6 bg-slate-200 rounded w-20"></div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="kpi-cards-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      <KPICard
        title="Doanh Thu"
        value={stats.totalRevenue}
        valueMode="revenue"
        momChange={momChange?.revenue}
        yoyChange={yoyChange?.revenue}
        periodType={periodType}
        icon={
          <svg
            className="w-5 h-5 kpi-card__icon-svg"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        }
        iconColor="blue"
      />

      <KPICard
        title="Khách Hàng"
        value={stats.totalCustomers}
        valueMode="number"
        momChange={momChange?.customers}
        yoyChange={yoyChange?.customers}
        periodType={periodType}
        icon={
          <svg
            className="w-5 h-5 kpi-card__icon-svg"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
            />
          </svg>
        }
        iconColor="blue"
      />

      <KPICard
        title="Đơn Hàng"
        value={stats.totalOrders}
        valueMode="number"
        momChange={momChange?.orders}
        yoyChange={yoyChange?.orders}
        periodType={periodType}
        icon={
          <svg
            className="w-5 h-5 kpi-card__icon-svg"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
            />
          </svg>
        }
        iconColor="blue"
      />

      <KPICard
        title="SKUs"
        value={stats.totalSkus}
        valueMode="number"
        momChange={momChange?.skus}
        yoyChange={yoyChange?.skus}
        periodType={periodType}
        icon={
          <svg
            className="w-5 h-5 kpi-card__icon-svg"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
            />
          </svg>
        }
        iconColor="blue"
      />
    </div>
  );
}
