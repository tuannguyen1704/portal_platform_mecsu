/**
 * Sản Phẩm & Đơn Hàng theo Thời Gian
 * Bar = Số Mã Sản Phẩm (yAxis left), Line = Đơn Hàng (yAxis right)
 * 2025 bars = xanh dương, 2026 bars = xanh lá
 */

import { useMemo, useState, memo } from "react";
import {
  CombinedChart,
  RechartsCompactTooltipShell,
} from "../charts/ChartComponents";
import { formatNumber } from "../../utils/formatters";
import { BLUE, GREEN, yearColor, periodToLabel } from "../../utils/chartColors";
import ChartExpandButton from "../charts/ChartExpandButton";
import ChartExpandModal from "../charts/ChartExpandModal";

const COMPACT_H = 280;
const MODAL_H = 440;

const SKU_BAR_CONFIG = { dataKey: "skus", name: "Số Mã Sản Phẩm", color: BLUE, yAxisId: "left" };
const ORDER_LINE_CONFIG = { dataKey: "orders", name: "Đơn Hàng", color: "#8b5cf6", yAxisId: "right" };

function makeAxisFormatter(value) {
  return formatNumber(value);
}

const SkusOrdersBody = memo(function SkusOrdersBody({
  chartData,
  height,
  hiddenSkus,
  hiddenOrders,
  setHiddenSkus,
  setHiddenOrders,
  totalSkus,
  totalOrders,
  avgSkuPerOrder,
}) {
  return (
    <>
      <p className="text-slate-400 text-[10px] mb-2">
        TB Mã SP/Đơn:{" "}
        <span className="font-semibold text-slate-600">
          {avgSkuPerOrder}
        </span>
      </p>

      <div className="relative w-full" style={{ height }}>
        <CombinedChart
          data={chartData}
          bars={[SKU_BAR_CONFIG]}
          lines={[ORDER_LINE_CONFIG]}
          height={height}
          revenueFormatter={makeAxisFormatter}
          customerFormatter={makeAxisFormatter}
          hiddenBars={hiddenSkus ? ["skus"] : []}
          hiddenLines={hiddenOrders ? ["orders"] : []}
          leftLabel="Số Mã Sản Phẩm"
          rightLabel="Đơn Hàng"
        />
      </div>

      <div className="flex items-center justify-center gap-6 mt-2 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => setHiddenSkus(!hiddenSkus)}
          className={`flex items-center gap-2 rounded-md px-1 py-0.5 transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] ${hiddenSkus ? "opacity-40" : "opacity-100"}`}
        >
          <span
            className="w-4 h-3 rounded-sm shrink-0"
            style={{ backgroundColor: BLUE }}
            aria-hidden
          />
          <span className="text-xs text-slate-600">Số Mã Sản Phẩm</span>
        </button>
        <button
          type="button"
          onClick={() => setHiddenOrders(!hiddenOrders)}
          className={`flex items-center gap-2 rounded-md px-1 py-0.5 transition-all duration-200 hover:bg-slate-50 active:scale-[0.98] ${hiddenOrders ? "opacity-40" : "opacity-100"}`}
        >
          <span className="w-4 h-0.5 bg-violet-500 rounded-full shrink-0" aria-hidden />
          <span className="text-xs text-slate-600">Đơn Hàng</span>
        </button>
      </div>
    </>
  );
});

export default function ProductsSkusOrdersChart({ data }) {
  const [hiddenSkus, setHiddenSkus] = useState(false);
  const [hiddenOrders, setHiddenOrders] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [];
    return data.map((item) => {
      const period = item.period || item.name;
      return {
        name: period,
        skus: item.skus ?? 0,
        orders: item.orders ?? 0,
        _barFill: yearColor(period),
      };
    });
  }, [data]);

  const totals = useMemo(() => {
    let skus = 0;
    let orders = 0;
    for (const d of chartData) {
      skus += d.skus || 0;
      orders += d.orders || 0;
    }
    const avgSkuPerOrder = orders > 0 ? (skus / orders).toFixed(2) : "0.00";
    return { skus, orders, avgSkuPerOrder };
  }, [chartData]);

  const title = "Sản Phẩm & Đơn Hàng theo Thời Gian";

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
        <SkusOrdersBody
          chartData={chartData}
          hiddenSkus={hiddenSkus}
          hiddenOrders={hiddenOrders}
          setHiddenSkus={setHiddenSkus}
          setHiddenOrders={setHiddenOrders}
          totalSkus={totals.skus}
          totalOrders={totals.orders}
          avgSkuPerOrder={totals.avgSkuPerOrder}
          height={COMPACT_H}
        />
      </div>

      <ChartExpandModal open={expanded} onClose={() => setExpanded(false)} title={title}>
        <SkusOrdersBody
          chartData={chartData}
          hiddenSkus={hiddenSkus}
          hiddenOrders={hiddenOrders}
          setHiddenSkus={setHiddenSkus}
          setHiddenOrders={setHiddenOrders}
          totalSkus={totals.skus}
          totalOrders={totals.orders}
          avgSkuPerOrder={totals.avgSkuPerOrder}
          height={MODAL_H}
        />
      </ChartExpandModal>
    </>
  );
}
