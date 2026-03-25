/**
 * Revenue Chart Component
 * Shows revenue and customers over time
 */

import { useMemo, useState, memo } from 'react';
import { CombinedChart } from './ChartComponents';
import { formatCompact, formatNumber } from '../../utils/formatters';
import { BLUE, GREEN, yearColor } from '../../utils/chartColors';
import ChartExpandButton from './ChartExpandButton';
import ChartExpandModal from './ChartExpandModal';

const COMPACT_H = 200;
const MODAL_H = 440;

const REVENUE_COLOR = GREEN;
const CUSTOMER_COLOR = '#f59e0b';

const STATIC_BARS = [
  { dataKey: 'revenue', name: 'Doanh Thu', color: REVENUE_COLOR, yAxisId: 'left' },
];
const STATIC_LINES = [
  { dataKey: 'customers', name: 'Khách Hàng', color: CUSTOMER_COLOR, yAxisId: 'right' },
];

// Stable axis formatters — defined outside component (pure functions, no deps).
function makeRevenueAxisFormatter(value) {
  if (value >= 1_000_000_000) return formatCompact(value);
  return value >= 1_000_000 ? `${(value / 1_000_000).toFixed(0)}Tr` : value.toLocaleString();
}
function makeCustomerAxisFormatter(value) {
  return formatNumber(value);
}
function makeAvgRevFormatter(value) {
  if (!value || value === 0) return '0';
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}Tỷ`;
  return `${(value / 1_000_000).toFixed(1)}Tr`;
}

const RevenueChartBody = memo(function RevenueChartBody({
  chartData,
  height,
  hiddenRevenue,
  hiddenCustomers,
  setHiddenRevenue,
  setHiddenCustomers,
  avgRevPerCustomer,
}) {
  return (
    <>
      <p className="text-slate-400 text-[10px] mb-2">
        TB Doanh thu/KH:{' '}
        <span className="font-semibold text-slate-600">
          {avgRevPerCustomer ? makeAvgRevFormatter(avgRevPerCustomer) : '0'}
        </span>
      </p>
      <div className="relative w-full" style={{ height }}>
        <CombinedChart
          data={chartData}
          bars={STATIC_BARS}
          lines={STATIC_LINES}
          height={height}
          revenueFormatter={makeRevenueAxisFormatter}
          customerFormatter={makeCustomerAxisFormatter}
          hiddenBars={hiddenRevenue ? ['revenue'] : []}
          hiddenLines={hiddenCustomers ? ['customers'] : []}
        />
      </div>
      <div className="flex items-center justify-center gap-6 mt-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => setHiddenRevenue(!hiddenRevenue)}
          className={`flex items-center gap-2 rounded-md px-1 py-0.5 transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] ${hiddenRevenue ? 'opacity-40' : 'opacity-100'}`}
        >
          <div
            className="w-4 h-3 rounded-sm shrink-0"
            style={{ backgroundColor: BLUE }}
            aria-hidden
          />
          <span className="text-xs text-slate-600">Doanh Thu</span>
        </button>
        <button
          type="button"
          onClick={() => setHiddenCustomers(!hiddenCustomers)}
          className={`flex items-center gap-2 rounded-md px-1 py-0.5 transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] ${hiddenCustomers ? 'opacity-40' : 'opacity-100'}`}
        >
          <div className="w-4 h-0.5 bg-orange-500 rounded-full" />
          <span className="text-xs text-slate-600">Khách Hàng</span>
        </button>
      </div>
    </>
  );
});

export default function RevenueChart({
  data,
  /** Khi có (vd. chế độ Năm = TB theo cả năm), không lấy từ điểm cuối chuỗi. */
  avgRevenuePerCustomerOverride,
}) {
  const [hiddenRevenue, setHiddenRevenue] = useState(false);
  const [hiddenCustomers, setHiddenCustomers] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [];

    return data.map((item) => {
      const period = item.name ?? item.period;
      return {
        name: period,
        revenue: item.revenue,
        customers: item.customers,
        _barFill: yearColor(period),
      };
    });
  }, [data]);

  const lastPoint = chartData.length > 0 ? chartData[chartData.length - 1] : null;
  const avgRevPerCustomer =
    avgRevenuePerCustomerOverride != null
      ? avgRevenuePerCustomerOverride
      : lastPoint?.customers
        ? lastPoint.revenue / lastPoint.customers
        : lastPoint?.avgRevenuePerCustomer ?? 0;

  const title = 'Doanh Thu & Khách Hàng';

  if (!chartData.length) {
    return (
      <>
        <div className="chart-card-compact">
          <div className="chart-header">
            <div className="chart-header__title-row">
              <h2>{title}</h2>
              <ChartExpandButton onClick={() => setExpanded(true)} />
            </div>
          </div>
          <div className="flex items-center justify-center h-[200px] text-slate-400 text-sm">
            Không có dữ liệu
          </div>
        </div>
        <ChartExpandModal open={expanded} onClose={() => setExpanded(false)} title={title}>
          <div className="flex items-center justify-center min-h-[200px] text-slate-400 text-sm">
            Không có dữ liệu
          </div>
        </ChartExpandModal>
      </>
    );
  }

  return (
    <>
      <div className="chart-card-compact">
        <div className="chart-header">
          <div className="chart-header__title-row">
            <h2>{title}</h2>
            <ChartExpandButton onClick={() => setExpanded(true)} />
          </div>
        </div>
        <RevenueChartBody
          chartData={chartData}
          height={COMPACT_H}
          hiddenRevenue={hiddenRevenue}
          hiddenCustomers={hiddenCustomers}
          setHiddenRevenue={setHiddenRevenue}
          setHiddenCustomers={setHiddenCustomers}
          avgRevPerCustomer={avgRevPerCustomer}
        />
      </div>
      <ChartExpandModal open={expanded} onClose={() => setExpanded(false)} title={title}>
        <RevenueChartBody
          chartData={chartData}
          height={MODAL_H}
          hiddenRevenue={hiddenRevenue}
          hiddenCustomers={hiddenCustomers}
          setHiddenRevenue={setHiddenRevenue}
          setHiddenCustomers={setHiddenCustomers}
          avgRevPerCustomer={avgRevPerCustomer}
        />
      </ChartExpandModal>
    </>
  );
}
