import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { toPeriodKey } from '@/lib/utils';

export function useDashboardData() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'month' | 'quarter' | 'year' | 'all'>('month');
  const [filterPk, setFilterPk] = useState<string>('all');
  const prevModeRef = useRef<'month' | 'quarter' | 'year' | 'all'>(mode);
  const initializedRef = useRef(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const LIMIT = 10000;
      let allData: any[] = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const r = await fetch(`/api/orders?page=${page}&limit=${LIMIT}`);
        const res = await r.json();
        if (!res.success) {
          setError(res.error || 'Không thể tải dữ liệu dashboard.');
          setLoading(false);
          return;
        }
        allData = allData.concat(res.data || []);
        hasMore = res.data && res.data.length === LIMIT && page < res.totalPages;
        page++;
        // Safety cap
        if (page > 100) break;
      }

      setData(allData);
    } catch (err) {
      console.error("Failed to fetch data:", err);
      setError('Kết nối API thất bại. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load raw data from API once
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const retry = useCallback(() => {
    fetchData();
  }, [fetchData]);

  // Compute unique periods based on data and current mode
  const periods = useMemo(() => {
    const periodMode = mode === 'all' ? 'month' : mode;
    const pSet = new Set<string>();
    data.forEach(d => {
      if (d.order_date) pSet.add(toPeriodKey(Number(d.order_date), periodMode as any));
    });
    return Array.from(pSet).sort().reverse();
  }, [data, mode]);

  // Khi đổi mode (tháng/quý/năm), tự nhảy về kỳ mới nhất của mode đó.
  // Lần load đầu cũng tự chọn kỳ mới nhất để đồng bộ với mode mặc định.
  useEffect(() => {
    const modeChanged = prevModeRef.current !== mode;
    prevModeRef.current = mode;
    const shouldInit = !initializedRef.current && data.length > 0 && filterPk === 'all' && mode !== 'all';
    if (!modeChanged && !shouldInit) return;

    const periodMode = mode === 'all' ? 'month' : mode;
    const pSet = new Set<string>();
    data.forEach((d) => {
      if (d.order_date) pSet.add(toPeriodKey(Number(d.order_date), periodMode as any));
    });
    const latestPk = Array.from(pSet).sort().reverse()[0];
    setFilterPk(latestPk || 'all');
    if (shouldInit) initializedRef.current = true;
  }, [mode, data, filterPk]);

  // Common filtered dataset based strictly on the selected period
  const filteredData = useMemo(() => {
    if (mode === 'all' || filterPk === 'all') return data;
    return data.filter(d => toPeriodKey(Number(d.order_date), mode as any) === filterPk);
  }, [data, mode, filterPk]);

  return {
    data,
    loading,
    error,
    mode,
    setMode,
    filterPk,
    setFilterPk,
    periods,
    filteredData,
    retry
  };
}
