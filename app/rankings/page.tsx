"use client";
import React, { useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import Sidebar from '@/components/Sidebar';
import { numericShort, formatSellerName, formatPeriodLabel, toPeriodKey } from '@/lib/utils';
import { Trophy, Users, UserPlus, ShoppingCart } from 'lucide-react';

const getMedal = (idx: number) => {
  if (idx === 0) return '🥇';
  if (idx === 1) return '🥈';
  if (idx === 2) return '🥉';
  return <span className="text-gray-400 font-medium">{idx + 1}</span>;
};

function RankTable({ data, title, valueKey, isOrange, formatVal }: { data: any[], title: string, valueKey: string, isOrange: boolean, formatVal?: (v:any)=>any }) {
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-white">
      <table className="w-full text-sm text-left align-middle">
        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-xs">
          <tr>
            <th className="px-5 py-4 w-16 text-center">#</th>
            <th className="px-5 py-4">{title}</th>
            <th className="px-5 py-4 text-right">Giá Trị</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.map((item, idx) => {
             const val = item[valueKey];
             const displayVal = formatVal ? formatVal(val) : val;
             const valColor = isOrange ? 'text-orange-600 bg-orange-50 px-3 py-1.5 rounded-lg' : 'text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg';
             return (
               <tr key={item.key} className="hover:bg-slate-50/80 transition-all duration-200 group">
                  <td className="px-5 py-4 text-center">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-bold group-hover:bg-white group-hover:shadow border border-transparent group-hover:border-slate-200 transition-all">{getMedal(idx)}</div>
                  </td>
                  <td className="px-5 py-4 text-slate-800 font-semibold">
                    {item.key === 'Unknown' ? <span className="text-slate-400 italic">Chưa gán</span> : formatSellerName(item.key)}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span className={`font-bold inline-block shadow-sm border border-white ${valColor}`}>{displayVal}</span>
                  </td>
               </tr>
             );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function RankingsPage() {
  const { data, loading, error, retry, mode, setMode, filterPk, setFilterPk, periods } = useDashboardData();

  const stats = useMemo(() => {
    let filtered = data;
    if(filterPk !== 'all') {
      filtered = filtered.filter(row => toPeriodKey(Number(row.order_date), mode) === filterPk);
    }

    const saleStats: Record<string, { rev:number, ordSet:Set<number>, cust:Set<string>, newCust:Set<string> }> = {};

    filtered.forEach(row => {
      const saleKey = row.Main_Sale_Name || row.SO_Sale_Name || 'Unknown';
      const rev = Number(row.total || 0);
      const org = row.organization_name;
      const firstDate = row.FirstOrderDate;

      let isNewCust = false;
      if (org && firstDate) {
         if (filterPk !== 'all') {
             isNewCust = toPeriodKey(firstDate, mode) === filterPk;
         } else {
             isNewCust = new Date(firstDate).getFullYear() === new Date().getFullYear();
         }
      }

      if (saleKey !== 'Unknown') {
          if (!saleStats[saleKey]) saleStats[saleKey] = { rev:0, ordSet:new Set(), cust:new Set(), newCust:new Set() };
          saleStats[saleKey].rev += rev;
          if (row.order_id) saleStats[saleKey].ordSet.add(row.order_id);
          if (org) {
              saleStats[saleKey].cust.add(org);
              if (isNewCust) saleStats[saleKey].newCust.add(org);
          }
      }

    });

    const toArr = (obj: any, sortKey: 'rev'|'ord'|'cust'|'newCust') => {
      return Object.keys(obj).map(k => ({
        key: k, rev: obj[k].rev, ord: obj[k].ordSet.size, cust: obj[k].cust.size, newCust: obj[k].newCust.size
      })).sort((a,b) => b[sortKey] - a[sortKey]);
    };

    return {
      saleRev: toArr(saleStats, 'rev'),
      saleCust: toArr(saleStats, 'cust'),
      saleNew: toArr(saleStats, 'newCust'),
      saleOrd: toArr(saleStats, 'ord'),
    };
  }, [data, mode, filterPk]);

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[#f1f5f9] text-slate-500 font-medium">Đang tải bảng xếp hạng...</div>;
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f1f5f9] p-6">
        <div className="bg-white border border-red-100 text-center rounded-2xl p-6 shadow-sm">
          <p className="text-red-500 font-semibold mb-2">Không tải được dữ liệu</p>
          <p className="text-sm text-slate-500 mb-4">{error}</p>
          <button onClick={retry} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">Thử lại</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="content w-full overflow-y-auto bg-slate-50">
        
        <header className="sticky top-0 z-30 bg-gradient-to-r from-blue-600/95 to-indigo-700/95 supports-[backdrop-filter]:from-blue-600/85 supports-[backdrop-filter]:to-indigo-700/85 backdrop-blur text-white rounded-xl p-6 flex flex-wrap items-center justify-between shadow-lg gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-sm border border-white/20">
              <Trophy className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Bảng Xếp Hạng Sale</h1>
              <p className="text-blue-100 text-sm mt-1">Xếp hạng theo điểm năng lực và các chỉ số kinh doanh</p>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row items-end sm:items-center gap-4 border border-white/20 bg-white/10 p-3 rounded-lg backdrop-blur-sm">
             <div className="flex bg-white/20 rounded-md p-1 shadow-inner">
                <button onClick={() => setMode('month')} className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${mode==='month'?'bg-white text-blue-700 shadow-sm':'text-blue-50 hover:bg-white/20'}`}>Tháng</button>
                <button onClick={() => setMode('quarter')} className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${mode==='quarter'?'bg-white text-blue-700 shadow-sm':'text-blue-50 hover:bg-white/20'}`}>Quý</button>
                <button onClick={() => setMode('year')} className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${mode==='year'?'bg-white text-blue-700 shadow-sm':'text-blue-50 hover:bg-white/20'}`}>Năm</button>
             </div>
             <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-blue-50">Kỳ lọc:</span>
                <select value={filterPk} onChange={e=>setFilterPk(e.target.value)} className="bg-white text-gray-800 border-0 rounded px-3 py-1.5 text-sm font-medium focus:ring-0 outline-none cursor-pointer shadow-sm min-w-[140px]">
                  <option value="all">Tổng Toàn Kỳ</option>
                  {periods.map(p => <option key={p} value={p}>{formatPeriodLabel(p, mode)}</option>)}
                </select>
             </div>
          </div>
        </header>

        <section className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-6">
          <div className="bg-blue-500 text-white px-4 py-3 font-semibold flex items-center gap-2">
            <Trophy className="w-5 h-5 opacity-90" /> Theo Doanh Thu
          </div>
          <div className="p-4">
            <RankTable title="Sale" data={stats.saleRev} valueKey="rev" formatVal={v => numericShort(v)} isOrange />
          </div>
        </section>

        <section className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-6">
          <div className="bg-emerald-600 text-white px-4 py-3 font-semibold flex items-center gap-2">
            <Users className="w-5 h-5 opacity-90" /> Theo Số KH Đặt Hàng
          </div>
          <div className="p-4">
            <RankTable title="Sale" data={stats.saleCust} valueKey="cust" isOrange={false} />
          </div>
        </section>

        <section className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-6">
          <div className="bg-purple-600 text-white px-4 py-3 font-semibold flex items-center gap-2">
            <UserPlus className="w-5 h-5 opacity-90" /> Theo Số KH Mới
          </div>
          <div className="p-4">
            <RankTable title="Sale" data={stats.saleNew} valueKey="newCust" isOrange />
          </div>
        </section>

        <section className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-8">
          <div className="bg-orange-500 text-white px-4 py-3 font-semibold flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 opacity-90" /> Theo Số Đơn Hàng
          </div>
          <div className="p-4">
            <RankTable title="Sale" data={stats.saleOrd} valueKey="ord" isOrange />
          </div>
        </section>

      </main>
    </div>
  );
}
