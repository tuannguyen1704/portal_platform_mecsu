import React, { useState, useEffect } from 'react';
import { Maximize2, X } from 'lucide-react';
import { createPortal } from 'react-dom';

interface ExpandableChartCardProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  titleWidget?: React.ReactNode;
  children: React.ReactNode;
  height?: string;
  className?: string;
}

export default function ExpandableChartCard({ 
  title, 
  subtitle, 
  titleWidget, 
  children, 
  height = '350px',
  className = ''
}: ExpandableChartCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isExpanded) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [isExpanded]);

  return (
    <>
      <div
        className={`bg-white border border-slate-100/80 rounded-3xl shadow-[0_6px_24px_rgba(15,23,42,0.06)] flex flex-col p-7 hover:shadow-[0_14px_40px_rgba(15,23,42,0.10)] transition-shadow duration-300 ${className}`}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
          <div>
            <h2 className="m-0 text-base sm:text-lg font-bold text-slate-800 tracking-tight flex items-center gap-2 group">
              {title}
              <button 
                onClick={() => setIsExpanded(true)} 
                className="p-2.5 text-slate-400 opacity-70 group-hover:opacity-100 hover:text-indigo-600 hover:bg-indigo-50/80 rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/20" 
                title="Phóng to biểu đồ"
                type="button"
              >
                 <Maximize2 className="w-4 h-4" />
              </button>
            </h2>
            {subtitle && <div className="text-sm text-slate-500 font-medium mt-1.5">{subtitle}</div>}
          </div>
          {titleWidget && <div className="self-start sm:self-auto">{titleWidget}</div>}
        </div>
        
        <div className="chart-box w-full flex-1 relative min-h-0" style={{ height }}>
          {children}
        </div>
      </div>

      {isExpanded && mounted && createPortal(
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 sm:p-6 md:p-10">
          <div 
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200 cursor-pointer" 
            onClick={() => setIsExpanded(false)}
            aria-hidden
          />
          
          <div className="relative bg-white rounded-2xl shadow-[0_24px_64px_rgba(15,23,42,0.18)] border border-slate-100/80 w-full h-full max-w-[1400px] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-5 sm:p-6 border-b border-slate-100/80 gap-4 bg-white z-10 shrink-0">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
                  {title}
                </h2>
                {subtitle && <div className="text-sm text-slate-500 font-medium mt-1.5">{subtitle}</div>}
              </div>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 self-stretch sm:self-auto">
                 {titleWidget && <div>{titleWidget}</div>}
                 <button 
                   onClick={() => setIsExpanded(false)} 
                   type="button"
                   className="p-2.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200/80 self-end sm:self-auto focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                 >
                   <X className="w-5 h-5" />
                 </button>
              </div>
            </div>
            
            <div className="flex-1 p-5 sm:p-8 bg-slate-50/80 relative min-h-[400px]">
               <div className="absolute inset-5 sm:inset-8 bg-white rounded-2xl shadow-[0_2px_10px_rgba(15,23,42,0.04)] border border-slate-100/80 p-4 sm:p-6 flex flex-col">
                  <div className="relative w-full h-full flex-1 min-h-0">
                     {children}
                  </div>
               </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
