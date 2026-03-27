/**
 * Trang Phân tích Retention — NRR, OR, CR.
 */

import { useCallback, useMemo, useState } from "react";
import RetentionToolbar from "../components/retention/RetentionToolbar";
import RetentionTimeRangeBar from "../components/retention/RetentionTimeRangeBar";
import RetentionNrrTable from "../components/retention/RetentionNrrTable";
import RetentionOrTable from "../components/retention/RetentionOrTable";
import RetentionCrTable from "../components/retention/RetentionCrTable";
import { PageSkeleton } from "../components/ui/Skeleton";
import { useData } from "../context/DataContext";
import {
  averageRetentionPercent,
  buildCrCellCustomerDetails,
  buildNrrCellCustomerDetails,
  buildOrCellCustomerDetails,
  buildDataByMonth,
  buildDataByQuarterFromMonthMap,
  buildDataByYear,
  buildFirstOrderMonthMap,
  computeCohortRetentionMatrix,
  filterRowsForRetention,
  getCohortKeys,
  getCrOrderDateWindow,
} from "../utils/retentionCohort";
import RetentionCrDetailModal from "../components/retention/RetentionCrDetailModal";
import RetentionNrrDetailModal from "../components/retention/RetentionNrrDetailModal";
import RetentionOrDetailModal from "../components/retention/RetentionOrDetailModal";
import CustomerDetailModal from "../components/overview/CustomerDetailModal";
import { PERIOD_TYPES } from "../utils/constants";
import { getMinMaxOrderDates } from "../utils/businessMetrics";

function emptyMetric() {
  return { matrixRows: [], avgPct: 0 };
}

export default function Retention() {
  const {
    isLoading,
    combinedData,
    indexManager,
    indexBuildId,
    filters,
  } = useData();
  const [timeRange, setTimeRange] = useState("12months");
  const [crModalOpen, setCrModalOpen] = useState(false);
  const [crModalDetail, setCrModalDetail] = useState(null);
  const [crModalLag, setCrModalLag] = useState(0);
  const [nrrModalOpen, setNrrModalOpen] = useState(false);
  const [nrrModalDetail, setNrrModalDetail] = useState(null);
  const [nrrModalLag, setNrrModalLag] = useState(0);
  const [orModalOpen, setOrModalOpen] = useState(false);
  const [orModalDetail, setOrModalDetail] = useState(null);
  const [orModalLag, setOrModalLag] = useState(0);
  const [crCompanyModalOpen, setCrCompanyModalOpen] = useState(false);
  const [crCompanyCustomer, setCrCompanyCustomer] = useState(null);
  const [crCompanyDateRange, setCrCompanyDateRange] = useState(null);
  const [crCompanyPeriodCaption, setCrCompanyPeriodCaption] = useState("");

  const cohortModel = useMemo(() => {
    const fallback = {
      displayMode: "month",
      maxLag: 0,
      retentionContext: null,
      nrr: emptyMetric(),
      or: emptyMetric(),
      cr: emptyMetric(),
    };

    if (!indexManager?.getIndexes() || !combinedData?.length) {
      return fallback;
    }

    const indexes = indexManager.getIndexes();
    const filtered = filterRowsForRetention(combinedData, {
      line: filters.line,
      salePerson: filters.salePerson,
    });

    if (filtered.length === 0) {
      return fallback;
    }

    const dataByMonth = buildDataByMonth(filtered);
    const dataByQuarter = buildDataByQuarterFromMonthMap(dataByMonth);
    const dataByYear = buildDataByYear(filtered);
    const firstOrderMonth = buildFirstOrderMonthMap(indexes);

    const { displayMode, cohortKeys } = getCohortKeys(
      indexManager,
      timeRange,
      { dataByMonth, dataByQuarter, dataByYear },
    );

    if (cohortKeys.length === 0) {
      return { ...fallback, displayMode };
    }

    const monthsSorted = Array.from(dataByMonth.keys()).sort();
    const lastMonth = monthsSorted[monthsSorted.length - 1];
    const quartersSorted = Array.from(dataByQuarter.keys()).sort();
    const lastQuarter = quartersSorted[quartersSorted.length - 1];
    const yearsSorted = Array.from(dataByYear.keys())
      .map((k) => (typeof k === "number" ? k : Number(k)))
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b);
    const lastYear = yearsSorted[yearsSorted.length - 1];

    // maxLag theo timeRange / displayMode
    const LIMIT_12M = 11;
    const LIMIT_6M  = 5;
    // "all": cap = số tháng thực tế có trong dữ liệu
    // quý / năm: không cap — dùng độ dài thực tế từ dữ liệu
    let capByTime;
    let maxLagOverride = undefined;

    if (timeRange === "12months") {
      capByTime = LIMIT_12M;
    } else if (timeRange === "6months") {
      capByTime = LIMIT_6M;
    } else if (timeRange === "all") {
      // Tính maxLag = số tháng từ tháng đầu đến tháng cuối
      const firstMonthKey = monthsSorted[0] || null;
      let maxLagAll = 0;
      if (firstMonthKey && lastMonth) {
        let cur = firstMonthKey;
        while (cur <= lastMonth) {
          maxLagAll += 1;
          const [y, m] = cur.split("-").map(Number);
          const nextM = m + 1;
          const nextY = nextM > 12 ? y + 1 : y;
          const nextMo = nextM > 12 ? 1 : nextM;
          cur = `${nextY}-${String(nextMo).padStart(2, "0")}`;
        }
        maxLagAll -= 1; // lag 0 không tính
      }
      maxLagOverride = Math.max(maxLagAll, 0);
      capByTime = Infinity; // đã override trong compute rồi
    } else {
      capByTime = Infinity; // quarter/year
    }

    const params = {
      dataByMonth,
      dataByQuarter,
      dataByYear,
      firstOrderMonth,
      customerType: filters.customerType,
      displayMode,
      cohortKeys,
      maxMonthKey: lastMonth,
      maxQuarterKey: lastQuarter,
      maxYearNum: lastYear,
      maxLagOverride,
    };

    const nrrRows = computeCohortRetentionMatrix({
      ...params,
      metric: "revenue",
    });
    const orRows = computeCohortRetentionMatrix({
      ...params,
      metric: "orders",
    });
    const crRows = computeCohortRetentionMatrix({
      ...params,
      metric: "customers",
    });

    // Lấy maxLag thực tế từ dữ liệu, rồi áp limit theo timeRange
    const maxLagFromData = Math.max(
      0,
      ...nrrRows.map((r) => r.percents.length - 1),
      ...orRows.map((r) => r.percents.length - 1),
      ...crRows.map((r) => r.percents.length - 1),
    );
    const maxLag = Math.min(maxLagFromData, capByTime);

    return {
      displayMode,
      maxLag,
      retentionContext: {
        dataByMonth,
        dataByQuarter,
        dataByYear,
        firstOrderMonth,
        maxMonthKey: lastMonth,
        maxQuarterKey: lastQuarter,
        maxYearNum: lastYear,
      },
      nrr: {
        matrixRows: nrrRows,
        avgPct: averageRetentionPercent(nrrRows),
      },
      or: {
        matrixRows: orRows,
        avgPct: averageRetentionPercent(orRows),
      },
      cr: {
        matrixRows: crRows,
        avgPct: averageRetentionPercent(crRows),
      },
    };
  }, [
    combinedData,
    indexManager,
    indexBuildId,
    filters.line,
    filters.salePerson,
    filters.customerType,
    timeRange,
  ]);

  const retentionFilteredCombined = useMemo(
    () =>
      filterRowsForRetention(combinedData ?? [], {
        line: filters.line,
        salePerson: filters.salePerson,
      }),
    [combinedData, filters.line, filters.salePerson],
  );

  const retentionCompanyMinMax = useMemo(
    () => getMinMaxOrderDates(retentionFilteredCombined),
    [retentionFilteredCombined],
  );

  const handleCrCellClick = useCallback(
    ({ cohortKey, lag }) => {
      const ctx = cohortModel.retentionContext;
      if (!ctx?.dataByMonth) return;
      const detail = buildCrCellCustomerDetails({
        cohortKey,
        lag,
        displayMode: cohortModel.displayMode,
        dataByMonth: ctx.dataByMonth,
        dataByQuarter: ctx.dataByQuarter,
        dataByYear: ctx.dataByYear,
        firstOrderMonth: ctx.firstOrderMonth,
        customerType: filters.customerType,
        maxMonthKey: ctx.maxMonthKey,
        maxQuarterKey: ctx.maxQuarterKey,
        maxYearNum: ctx.maxYearNum,
      });
      setCrModalLag(lag);
      setCrModalDetail(detail);
      setCrModalOpen(true);
    },
    [
      cohortModel.displayMode,
      cohortModel.retentionContext,
      filters.customerType,
    ],
  );

  const handleNrrCellClick = useCallback(
    ({ cohortKey, lag }) => {
      const ctx = cohortModel.retentionContext;
      if (!ctx?.dataByMonth) return;
      const detail = buildNrrCellCustomerDetails({
        cohortKey,
        lag,
        displayMode: cohortModel.displayMode,
        dataByMonth: ctx.dataByMonth,
        dataByQuarter: ctx.dataByQuarter,
        dataByYear: ctx.dataByYear,
        firstOrderMonth: ctx.firstOrderMonth,
        customerType: filters.customerType,
        maxMonthKey: ctx.maxMonthKey,
        maxQuarterKey: ctx.maxQuarterKey,
        maxYearNum: ctx.maxYearNum,
      });
      setNrrModalLag(lag);
      setNrrModalDetail(detail);
      setNrrModalOpen(true);
    },
    [
      cohortModel.displayMode,
      cohortModel.retentionContext,
      filters.customerType,
    ],
  );

  const handleOrCellClick = useCallback(
    ({ cohortKey, lag }) => {
      const ctx = cohortModel.retentionContext;
      if (!ctx?.dataByMonth) return;
      const detail = buildOrCellCustomerDetails({
        cohortKey,
        lag,
        displayMode: cohortModel.displayMode,
        dataByMonth: ctx.dataByMonth,
        dataByQuarter: ctx.dataByQuarter,
        dataByYear: ctx.dataByYear,
        firstOrderMonth: ctx.firstOrderMonth,
        customerType: filters.customerType,
        maxMonthKey: ctx.maxMonthKey,
        maxQuarterKey: ctx.maxQuarterKey,
        maxYearNum: ctx.maxYearNum,
      });
      setOrModalLag(lag);
      setOrModalDetail(detail);
      setOrModalOpen(true);
    },
    [
      cohortModel.displayMode,
      cohortModel.retentionContext,
      filters.customerType,
    ],
  );

  const closeCrModal = useCallback(() => {
    setCrModalOpen(false);
    setCrModalDetail(null);
  }, []);

  const closeNrrModal = useCallback(() => {
    setNrrModalOpen(false);
    setNrrModalDetail(null);
  }, []);

  const closeOrModal = useCallback(() => {
    setOrModalOpen(false);
    setOrModalDetail(null);
  }, []);

  const openCohortCompanyModal = useCallback((detail, captionPrefix, row) => {
    if (!detail) return;
    const win = getCrOrderDateWindow({
      displayMode: detail.displayMode,
      cohortKey: detail.cohortKey,
      retentionKey: detail.retentionKey,
    });
    setCrCompanyCustomer({
      customerId: row.id,
      customerName: row.name,
    });
    setCrCompanyDateRange(win);
    setCrCompanyPeriodCaption(
      detail.periodDesc ? `${captionPrefix}${detail.periodDesc}` : "",
    );
    setCrCompanyModalOpen(true);
  }, []);

  const handleCrCustomerRowClick = useCallback(
    (row) => openCohortCompanyModal(crModalDetail, "Theo kỳ CR: ", row),
    [crModalDetail, openCohortCompanyModal],
  );

  const handleNrrCustomerRowClick = useCallback(
    (row) => openCohortCompanyModal(nrrModalDetail, "Theo kỳ NRR: ", row),
    [nrrModalDetail, openCohortCompanyModal],
  );

  const handleOrCustomerRowClick = useCallback(
    (row) => openCohortCompanyModal(orModalDetail, "Theo kỳ OR: ", row),
    [orModalDetail, openCohortCompanyModal],
  );

  const closeCrCompanyModal = useCallback(() => {
    setCrCompanyModalOpen(false);
    setCrCompanyCustomer(null);
    setCrCompanyDateRange(null);
    setCrCompanyPeriodCaption("");
  }, []);

  if (isLoading) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <RetentionToolbar />

      <RetentionTimeRangeBar value={timeRange} onChange={setTimeRange} />

      <RetentionNrrTable
        displayMode={cohortModel.displayMode}
        matrixRows={cohortModel.nrr.matrixRows}
        avgPct={cohortModel.nrr.avgPct}
        maxLag={cohortModel.maxLag}
        onCellClick={handleNrrCellClick}
      />

      <RetentionOrTable
        displayMode={cohortModel.displayMode}
        matrixRows={cohortModel.or.matrixRows}
        avgPct={cohortModel.or.avgPct}
        maxLag={cohortModel.maxLag}
        onCellClick={handleOrCellClick}
      />

      <RetentionCrTable
        displayMode={cohortModel.displayMode}
        matrixRows={cohortModel.cr.matrixRows}
        avgPct={cohortModel.cr.avgPct}
        maxLag={cohortModel.maxLag}
        onCellClick={handleCrCellClick}
      />

      <RetentionCrDetailModal
        open={crModalOpen}
        onClose={closeCrModal}
        lag={crModalLag}
        detail={crModalDetail}
        onCustomerRowClick={handleCrCustomerRowClick}
      />

      <RetentionNrrDetailModal
        open={nrrModalOpen}
        onClose={closeNrrModal}
        lag={nrrModalLag}
        detail={nrrModalDetail}
        onCustomerRowClick={handleNrrCustomerRowClick}
      />

      <RetentionOrDetailModal
        open={orModalOpen}
        onClose={closeOrModal}
        lag={orModalLag}
        detail={orModalDetail}
        onCustomerRowClick={handleOrCustomerRowClick}
      />

      <CustomerDetailModal
        open={crCompanyModalOpen}
        onClose={closeCrCompanyModal}
        customer={crCompanyCustomer}
        filteredData={retentionFilteredCombined}
        periodType={PERIOD_TYPES.MONTH}
        companyMinMax={retentionCompanyMinMax}
        combinedData={retentionFilteredCombined}
        orderDateRangeFilter={crCompanyDateRange}
        headerSubtitle={crCompanyPeriodCaption || null}
      />
    </div>
  );
}
