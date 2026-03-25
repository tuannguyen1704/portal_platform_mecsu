/**
 * DataContext — Global state for dashboard data and filters.
 *
 * This file still exports the same useData() hook and DataProvider component,
 * but internally it now uses the standalone hook utilities (useIndexManager, etc.)
 * for cleaner separation of concerns.
 *
 * All components using `useData()` continue to work unchanged.
 */

import {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  useState,
} from "react";
import { dataLoader, mergeEcommerceSalesByYear } from "../services/dataLoader";
import { IndexManager } from "../services/dataIndexer";
import {
  getDefaultPeriodValueForType,
  isPeriodValueConsistentWithType,
} from "../utils/periodFilters";
import { filterData } from "../utils/filterData";

// ─── Initial state ─────────────────────────────────────────────────────────────

const initialState = {
  rawData2025: [],
  rawData2026: [],
  combinedData: [],
  isLoading: false,
  error: null,
  lastUpdate: null,
  filters: {
    year: new Date().getFullYear(),
    periodType: "month", // 'day' | 'month' | 'quarter' | 'year'
    periodValue: null,
    line: "all",
    customerType: "all", // 'all' | 'new'
    salePerson: "all",
  },
};

// ─── Action types ──────────────────────────────────────────────────────────────

const ActionTypes = {
  SET_LOADING: "SET_LOADING",
  SET_ERROR: "SET_ERROR",
  SET_RAW_DATA: "SET_RAW_DATA",
  SET_COMBINED_DATA: "SET_COMBINED_DATA",
  SET_LAST_UPDATE: "SET_LAST_UPDATE",
  UPDATE_FILTER: "UPDATE_FILTER",
};

// ─── Reducer ──────────────────────────────────────────────────────────────────

function dataReducer(state, action) {
  switch (action.type) {
    case ActionTypes.SET_LOADING:
      return { ...state, isLoading: action.payload };

    case ActionTypes.SET_ERROR:
      return { ...state, error: action.payload, isLoading: false };

    case ActionTypes.SET_RAW_DATA:
      return {
        ...state,
        rawData2025: action.payload.data2025 || [],
        rawData2026: action.payload.data2026 || [],
      };

    case ActionTypes.SET_COMBINED_DATA:
      return { ...state, combinedData: action.payload };

    case ActionTypes.SET_LAST_UPDATE:
      return { ...state, lastUpdate: action.payload };

    case ActionTypes.UPDATE_FILTER:
      return {
        ...state,
        filters: { ...state.filters, ...action.payload },
      };

    default:
      return state;
  }
}

// ─── Context ──────────────────────────────────────────────────────────────────

const DataContext = createContext(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function DataProvider({ children }) {
  const [state, dispatch] = useReducer(dataReducer, initialState);

  // IndexManager — built from combined data via useRef/useEffect
  const indexManagerRef = useRef(null);
  /** Bumps after index build so filteredData useMemo recomputes (ref is not reactive). */
  const [indexBuildId, setIndexBuildId] = useState(0);

  const buildIndex = (data) => {
    if (!data || data.length === 0) {
      indexManagerRef.current = null;
      return;
    }
    if (!indexManagerRef.current) {
      indexManagerRef.current = new IndexManager();
    }
    indexManagerRef.current.build(data);
  };

  useEffect(() => {
    if (state.combinedData.length > 0) {
      buildIndex(state.combinedData);
    } else {
      indexManagerRef.current = null;
    }
    setIndexBuildId((n) => n + 1);
  }, [state.combinedData]);

  // ─── Actions ──────────────────────────────────────────────────────────────

  const loadAllData = useCallback(async () => {
    dispatch({ type: ActionTypes.SET_LOADING, payload: true });

    try {
      const [data2025, data2026] = await Promise.all([
        dataLoader.load("/data/Ecommerce_Sale_2025.json"),
        dataLoader.load("/data/Ecommerce_Sale.json"),
      ]);

      dispatch({
        type: ActionTypes.SET_RAW_DATA,
        payload: { data2025, data2026 },
      });

      // 2025 metrics from Ecommerce_Sale_2025.json; 2026+ from Ecommerce_Sale.json only
      const combined = mergeEcommerceSalesByYear(data2025, data2026);
      dispatch({ type: ActionTypes.SET_COMBINED_DATA, payload: combined });
      dispatch({ type: ActionTypes.SET_LAST_UPDATE, payload: new Date() });
      dispatch({ type: ActionTypes.SET_LOADING, payload: false });
    } catch (error) {
      console.error("[DataContext] Error loading data:", error);
      dispatch({ type: ActionTypes.SET_ERROR, payload: error.message });
    }
  }, []);

  const reloadData = useCallback(async () => {
    dataLoader.clearCache();
    await loadAllData();
  }, [loadAllData]);

  const updateFilter = useCallback((filterUpdates) => {
    dispatch({ type: ActionTypes.UPDATE_FILTER, payload: filterUpdates });
  }, []);

  // ─── Derived state (useMemo to avoid recompute on every render) ──────────

  // Auto-resolve periodValue when type/year/data changes or value wrong for current type
  useEffect(() => {
    const { periodType, periodValue, year } = state.filters;
    const mgr = indexManagerRef.current;
    if (!mgr || !mgr.getIndexes()) return;

    const defaultForType = getDefaultPeriodValueForType(mgr, periodType, year);
    if (defaultForType == null) return;

    const invalid = !isPeriodValueConsistentWithType(
      mgr,
      periodType,
      periodValue,
    );

    if (invalid) {
      dispatch({
        type: ActionTypes.UPDATE_FILTER,
        payload: { periodValue: defaultForType },
      });
    }
  }, [
    state.filters.periodType,
    state.filters.year,
    state.filters.periodValue,
    state.combinedData,
  ]);

  // Filtered data — delegates to shared utility
  const filteredData = useMemo(() => {
    const idx = indexManagerRef.current?.getIndexes();
    return filterData(idx, state.filters, { ignoreLine: false });
  }, [state.filters, state.combinedData, indexBuildId]);

  // Filtered data ignoring line (for donuts)
  const filteredDataIgnoringLine = useMemo(() => {
    const idx = indexManagerRef.current?.getIndexes();
    return filterData(idx, state.filters, { ignoreLine: true });
  }, [state.filters, state.combinedData, indexBuildId]);

  // Available values
  const availableYears = useMemo(() => {
    return indexManagerRef.current?.getYears() ?? [new Date().getFullYear()];
  }, [state.combinedData, indexBuildId]);

  const availablePeriods = useMemo(() => {
    const mgr = indexManagerRef.current;
    if (!mgr || !state.filters.year) return [];
    switch (state.filters.periodType) {
      case "quarter":
        return mgr.getQuartersForYear(state.filters.year);
      case "month":
        return mgr.getMonthsForYear(state.filters.year);
      case "year":
        return [String(state.filters.year)];
      default:
        return [];
    }
  }, [
    state.filters.year,
    state.filters.periodType,
    state.combinedData,
    indexBuildId,
  ]);

  const allAvailablePeriods = useMemo(() => {
    const mgr = indexManagerRef.current;
    if (!mgr) return [];
    switch (state.filters.periodType) {
      case "quarter":
        return mgr.getAllQuarters();
      case "month":
        return mgr.getAllMonths();
      case "year":
        return mgr.getYears().map(String);
      case "day":
        return mgr.getAllDays();
      default:
        return [];
    }
  }, [state.filters.periodType, state.combinedData, indexBuildId]);

  const availableLines = useMemo(() => {
    return indexManagerRef.current?.getUniqueValues("line") ?? [];
  }, [state.combinedData, indexBuildId]);

  const availableSalePersons = useMemo(() => {
    return indexManagerRef.current?.getUniqueValues("salePerson") ?? [];
  }, [state.combinedData, indexBuildId]);

  // ─── Load on mount ─────────────────────────────────────────────────────────

  useEffect(() => {
    loadAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stable callbacks — moved to top level (hooks cannot be inside useMemo)
  const getFilteredData = useCallback(() => filteredData, [filteredData]);
  const getFilteredDataIgnoringLine = useCallback(
    () => filteredDataIgnoringLine,
    [filteredDataIgnoringLine],
  );

  // ─── Context value — memoized so consumers don't re-render on every state change ─

  const value = useMemo(
    () => ({
      // Raw state
      ...state,

      // Data
      loadAllData,
      reloadData,
      getFilteredData,
      getFilteredDataIgnoringLine,
      filteredData,
      combinedData: state.combinedData,

      // Filters
      updateFilter,
      availableYears,
      availablePeriods,
      allAvailablePeriods,
      availableLines,
      availableSalePersons,

      // Index access.
      // indexManagerRef.current is a stable object reference; it mutates internally
      // on rebuild but the ref itself never changes.
      // Components MUST use indexBuildId in their useMemo/useCallback deps to react
      // to index rebuilds — never indexManager by itself.
      indexManager: indexManagerRef.current,
      indexBuildId,
    }),
    // Rebuild value only when these change — NOT on every unrelated state update.
    [
      state,
      loadAllData,
      reloadData,
      filteredData,
      filteredDataIgnoringLine,
      updateFilter,
      availableYears,
      availablePeriods,
      allAvailablePeriods,
      availableLines,
      availableSalePersons,
      indexBuildId,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

// ─── Custom hook ───────────────────────────────────────────────────────────────

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error("useData must be used within a DataProvider");
  }
  return context;
}

export default DataContext;
