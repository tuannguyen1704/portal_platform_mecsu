/**
 * Skeleton Loading Components
 * Provides animated skeleton placeholders for loading states.
 */

import { cn } from '../../utils/cn';
export function Skeleton({ className, ...props }) {
  return (
    <div
      className={cn(
        'animate-pulse bg-linear-to-r from-slate-200 via-slate-100 to-slate-200 bg-size-[200%_100%] rounded',
        className
      )}
      {...props}
    />
  );
}

/**
 * SkeletonText - text line placeholder
 */
export function SkeletonText({ lines = 1, className }) {
  return (
    <div className={cn('space-y-2', className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn(
            'h-4',
            i === lines - 1 && lines > 1 ? 'w-3/4' : 'w-full'
          )}
        />
      ))}
    </div>
  );
}

/**
 * SkeletonChart - chart placeholder
 */
export function SkeletonChart({ className }) {
  // Pre-generate heights server-safe (stable across renders, no hydration mismatch).
  const BAR_HEIGHTS = [65, 40, 80, 55, 70];

  return (
    <div className={cn('bg-white rounded-xl p-4 shadow-sm', className)}>
      <div className="flex items-center justify-between mb-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="space-y-3">
        {BAR_HEIGHTS.map((h, i) => (
          <div key={i} className="flex items-end gap-2">
            <Skeleton className="w-full" style={{ height: `${h}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * SkeletonKPICard - KPI card placeholder
 */
export function SkeletonKPICard({ className }) {
  return (
    <div className={cn('bg-white rounded-xl p-5 shadow-sm', className)}>
      <div className="flex items-start justify-between">
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-3 w-16" />
        </div>
        <Skeleton className="h-10 w-10 rounded-lg" />
      </div>
    </div>
  );
}

/**
 * SkeletonKPICards - row of KPI card placeholders
 */
export function SkeletonKPICards({ count = 4, className }) {
  return (
    <div className={cn('grid grid-cols-2 lg:grid-cols-4 gap-4', className)}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonKPICard key={i} />
      ))}
    </div>
  );
}

/**
 * SkeletonTable - table placeholder
 */
export function SkeletonTable({ rows = 5, cols = 4, className }) {
  return (
    <div className={cn('bg-white rounded-xl shadow-sm overflow-hidden', className)}>
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
        <div className="flex gap-4">
          {Array.from({ length: cols }).map((_, i) => (
            <Skeleton key={i} className="h-4 flex-1" />
          ))}
        </div>
      </div>
      {/* Body */}
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="px-4 py-3 flex gap-4">
            {Array.from({ length: cols }).map((_, colIdx) => (
              <Skeleton
                key={colIdx}
                className={cn(
                  'h-4 flex-1',
                  colIdx === cols - 1 && 'max-w-[60px]'
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * SkeletonCard - generic card placeholder
 */
export function SkeletonCard({ className }) {
  return (
    <div className={cn('bg-white rounded-xl p-4 shadow-sm', className)}>
      <div className="flex items-center justify-between mb-3">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-8 w-8 rounded" />
      </div>
      <SkeletonText lines={3} />
    </div>
  );
}

/**
 * SkeletonDonut - donut chart placeholder
 */
export function SkeletonDonut({ className }) {
  return (
    <div className={cn('bg-white rounded-xl p-4 shadow-sm', className)}>
      <Skeleton className="h-5 w-28 mb-3" />
      <div className="flex items-center gap-4">
        <Skeleton className="h-24 w-24 rounded-full" />
        <div className="flex-1 space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-2">
              <Skeleton className="h-3 w-3 rounded-full" />
              <Skeleton className="h-3 flex-1" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * PageSkeleton - full page loading placeholder
 */
export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-64" />
      <SkeletonKPICards count={4} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SkeletonChart />
        <SkeletonChart />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SkeletonChart />
        <SkeletonChart />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SkeletonDonut />
        <SkeletonDonut />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SkeletonTable rows={6} cols={5} />
        <SkeletonTable rows={6} cols={5} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SkeletonTable rows={6} cols={4} />
        <SkeletonTable rows={6} cols={4} />
      </div>
    </div>
  );
}

export default Skeleton;
