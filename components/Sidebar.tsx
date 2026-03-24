"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Package, Users, UserSquare, Trophy, Briefcase, LogOut, TrendingUp, RotateCcw } from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();

  const links = [
    { href: '/', label: 'Tổng Quan', icon: LayoutDashboard },
    { href: '/products', label: 'Sản Phẩm', icon: Package },
    { href: '/retention', label: 'Retention', icon: RotateCcw },
    { href: '/customers', label: 'Khách Hàng', icon: Users },
    { href: '/personal', label: 'Personal', icon: UserSquare },
    { href: '/rankings', label: 'Bảng Xếp Hạng', icon: Trophy },
    { href: '/brand-product', label: 'Brand Product', icon: Briefcase },
  ];

  return (
    <aside className="flex flex-col bg-[#0b1b35] text-slate-300 w-[270px] min-h-screen shadow-2xl transition-all duration-300 z-50 shrink-0">
      <div className="flex items-center gap-3 p-6 mb-2">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20 text-white font-bold">
          <TrendingUp className="w-6 h-6" />
        </div>
        <div className="font-bold text-2xl tracking-tight text-white drop-shadow-md">VARIN</div>
      </div>
      
      <div className="px-6 mb-4">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3">Main Menu</div>
      </div>
      
      <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
        {links.map((link) => {
          const isActive = pathname === link.href;
          const IconStyle = link.icon;
          return (
            <Link 
              key={link.href} 
              href={link.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all duration-200 group relative overflow-hidden ${isActive ? 'bg-gradient-to-r from-blue-500/20 to-cyan-500/20 text-cyan-400 ring-1 ring-cyan-500/30' : 'hover:bg-slate-800/50 hover:text-white'}`}
            >
              {isActive && <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-cyan-400 to-blue-500 rounded-r-md shadow-[0_0_10px_rgba(34,211,238,0.5)]"></div>}
              <IconStyle className={`w-5 h-5 transition-transform duration-200 ${isActive ? 'scale-110 drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]' : 'group-hover:scale-110 opacity-70 group-hover:opacity-100'}`} />
              {link.label}
            </Link>
          );
        })}
      </nav>
      
      <div className="p-4 mt-auto border-t border-slate-800 bg-[#091122]">
        <button 
          onClick={() => {
            sessionStorage.removeItem('isLoggedIn');
            window.location.replace('/login');
          }}
          className="flex items-center justify-center gap-3 w-full px-4 py-3 text-sm font-bold text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all duration-200 group border border-transparent hover:border-red-900/30"
        >
          <LogOut className="w-5 h-5 opacity-70 group-hover:opacity-100 group-hover:scale-110 transition-transform duration-200" />
          Đăng Xuất
        </button>
      </div>
    </aside>
  );
}
