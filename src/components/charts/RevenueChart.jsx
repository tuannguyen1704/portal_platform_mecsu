/**
 * Revenue Chart Component
 * Shows revenue and customers over time
 */

import { useMemo, useState } from 'react';
import { CombinedChart, CHART_COLORS } from './ChartComponents';
import { formatCompact, formatNumber } from '../../utils/formatters';
import ChartExpandButton from './ChartExpandButton';
import ChartExpandModal from './ChartExpandModal';

const COMPACT_H = 200;
const MODAL_H = 440;

function RevenueChartBody({
  chartData,
  height,
  revenueFormatter,
  customerFormatter,
  bars,
  lines,
  hiddenRevenue,
  hiddenCustomers,
  setHiddenRevenue,
  setHiddenCustomers,
  avgRevPerCustomer,
  avgRevFormatter,
}) {
  return (
    <>
      <p className="text-slate-400 text-[10px] mb-2">
        TB Doanh thu/KH:{' '}
        <span className="font-semibold text-slate-600">
          {avgRevPerCustomer ? avgRevFormatter(avgRevPerCustomer) : '0'}
        </span>
      </p>
      <div className="relative w-full" style={{ height }}>
        <CombinedChart
          data={chartData}
          bars={bars}
          lines={lines}
          height={height}
          revenueFormatter={revenueFormatter}
          customerFormatter={customerFormatter}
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
          <div className="w-4 h-3 bg-blue-500 rounded-sm" />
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
}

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

    const blue = CHART_COLORS[0];
    const green = CHART_COLORS[1];

    return data.map((item) => ({
      name: item.name ?? item.period,
      revenue: item.revenue,
      customers: item.customers,
      _barFill:
        item._isCurrentYear === true
          ? green
          : item._isCurrentYear === false
            ? blue
            : undefined,
    }));
  }, [data]);

  const revenueFormatter = (value) => {
    if (value >= 1000000000) {
      return formatCompact(value);
    }
    return value >= 1000000 ? `${(value / 1000000).toFixed(0)}Tr` : value.toLocaleString();
  };

  const customerFormatter = (value) => {
    return formatNumber(value);
  };

  const revenueColor = CHART_COLORS[0];
  const customerColor = '#f59e0b';

  const bars = [
    { dataKey: 'revenue', name: 'Doanh Thu', color: revenueColor, yAxisId: 'left' },
  ];

  const lines = [
    { dataKey: 'customers', name: 'Khách Hàng', color: customerColor, yAxisId: 'right' },
  ];

  const avgRevFormatter = (value) => {
    if (!value || value === 0) return '0';
    if (value >= 1000000000) {
      return `${(value / 1000000000).toFixed(1)}Tỷ`;
    }
    return `${(value / 1000000).toFixed(1)}Tr`;
  };

  const lastPoint = chartData.length > 0 ? chartData[chartData.length - 1] : null;
  const avgRevPerCustomer =
    avgRevenuePerCustomerOverride != null
      ? avgRevenuePerCustomerOverride
      : lastPoint?.customers
        ? lastPoint.revenue / lastPoint.customers
        : lastPoint?.avgRevenuePerCustomer ?? 0;

  const title = 'Doanh Thu & Khách Hàng';

  const bodyProps = {
    chartData,
    revenueFormatter,
    customerFormatter,
    bars,
    lines,
    hiddenRevenue,
    hiddenCustomers,
    setHiddenRevenue,
    setHiddenCustomers,
    avgRevPerCustomer,
    avgRevFormatter,
  };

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
        <RevenueChartBody {...bodyProps} height={COMPACT_H} />
      </div>
      <ChartExpandModal open={expanded} onClose={() => setExpanded(false)} title={title}>
        <RevenueChartBody {...bodyProps} height={MODAL_H} />
      </ChartExpandModal>
    </>
  );
}
