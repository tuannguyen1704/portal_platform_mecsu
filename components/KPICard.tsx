import React from 'react';
import { DollarSign, Users, ShoppingCart, Box, TrendingUp, UserPlus } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: string;
  growth?: number;
  periodLabel?: string;
  subPeriodLabel?: string;
  subValue?: string;
  icon?: any;
}

export default function KPICard({ title, value, growth, periodLabel = 'Kỳ trước', subPeriodLabel = 'MoM', subValue, icon: CustomIcon }: KPICardProps) {
  const hasGrowth = growth !== undefined && !Number.isNaN(growth);
  const isPositiveGrowth = hasGrowth ? growth >= 0 : true;
  const growthText = hasGrowth ? `${Math.abs(growth).toFixed(1)}%` : '--';
  const growthTone = hasGrowth
    ? (isPositiveGrowth
      ? 'text-emerald-700 bg-emerald-50/80 ring-1 ring-emerald-100/60'
      : 'text-red-600 bg-red-50/80 ring-1 ring-red-100/60')
    : 'text-slate-600 bg-slate-100/90 ring-1 ring-slate-200/80';

  const hasSubValue = Boolean(subPeriodLabel && subValue !== undefined);
  const subRaw = subValue ?? '--';
  const subIsPositive = typeof subRaw === 'string' ? subRaw.includes('+') : true;
  const subIsNegative = typeof subRaw === 'string' ? subRaw.includes('-') && subRaw !== '--' : false;
  const subText = typeof subRaw === 'string' ? subRaw.replace(/[+-]/g, '') : '--';
  const subTone = subRaw === '--'
    ? 'text-slate-600 bg-slate-100/90 ring-1 ring-slate-200/80'
    : (subIsNegative
      ? 'text-red-600 bg-red-50/80 ring-1 ring-red-100/60'
      : 'text-emerald-700 bg-emerald-50/80 ring-1 ring-emerald-100/60');

  let IconCmp = CustomIcon || TrendingUp;
  let iconColor = 'text-indigo-600 bg-indigo-50/90 ring-1 ring-indigo-100/80';
  const tTitle = title.toLowerCase();
  
  if (!CustomIcon) {
    if (tTitle.includes('doanh thu')) { IconCmp = DollarSign; iconColor = 'text-emerald-700 bg-emerald-50/90 ring-1 ring-emerald-100/80'; }
    else if (tTitle.includes('hàng mới') || tTitle.includes('mới')) { IconCmp = UserPlus; iconColor = 'text-teal-700 bg-teal-50/90 ring-1 ring-teal-100/80'; }
    else if (tTitle.includes('khách hàng')) { IconCmp = Users; iconColor = 'text-violet-700 bg-violet-50/90 ring-1 ring-violet-100/80'; }
    else if (tTitle.includes('đơn hàng')) { IconCmp = ShoppingCart; iconColor = 'text-sky-700 bg-sky-50/90 ring-1 ring-sky-100/80'; }
    else if (tTitle.includes('sku')) { IconCmp = Box; iconColor = 'text-indigo-700 bg-indigo-50/90 ring-1 ring-indigo-100/80'; }
  }

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-100/80 shadow-[0_2px_10px_rgba(15,23,42,0.04)] relative overflow-hidden group hover:shadow-[0_8px_30px_rgba(15,23,42,0.07)] transition-all duration-300">
      <div className="flex justify-between items-start mb-5">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider m-0">{title}</p>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${iconColor} transition-transform duration-300 group-hover:scale-105`}>
          <IconCmp className="w-5 h-5" strokeWidth={2} />
        </div>
      </div>
      
      <h2 className="text-2xl lg:text-3xl font-black text-slate-800 tracking-tight mb-0">{value}</h2>
      
      <div className="flex flex-wrap items-center gap-2 mt-5">
        <div className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg ${growthTone}`}>
          <span>{hasGrowth ? (isPositiveGrowth ? '▲' : '▼') : '•'}</span>
          <span>{periodLabel} {growthText}</span>
        </div>
        {hasSubValue && (
          <div className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg ${subTone}`}>
             <span>{subRaw === '--' ? '•' : (subIsPositive ? '▲' : '▼')}</span>
             <span>{subPeriodLabel} {subText}</span>
          </div>
        )}
      </div>
    </div>
  );
}
