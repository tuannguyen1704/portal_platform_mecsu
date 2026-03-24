"use client";
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { User, Lock } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isShaking, setIsShaking] = useState(false);

  useEffect(() => {
      if (typeof window !== 'undefined' && sessionStorage.getItem('isLoggedIn') === 'true') {
          router.replace('/');
      }
  }, [router]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);

    setTimeout(() => {
        if (username.trim() === 'admin' && password === '123456') {
            sessionStorage.setItem('isLoggedIn', 'true');
            window.location.replace('/'); // Force reload to ensure AuthGuard catches it cleanly
        } else {
            setErrorMsg('Tài khoản hoặc mật khẩu không chính xác');
            setIsShaking(true);
            setTimeout(() => setIsShaking(false), 500);
            setIsLoading(false);
        }
    }, 600);
  };

  return (
    <div className="bg-slate-100 flex items-center justify-center min-h-screen font-sans text-slate-800">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8 m-4">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-50 text-blue-600 mb-4 shadow-sm border border-blue-100">
            <User className="w-8 h-8"/>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Đăng Nhập <span className="text-blue-600">VARIN</span></h1>
          <p className="text-gray-500 mt-2 text-sm">Nhập thông tin xác thực để truy cập hệ thống</p>
        </div>
        
        <form onSubmit={handleLogin} className={`space-y-6 ${isShaking ? 'animate-pulse' : ''}`}>
          <div>
            <label htmlFor="username" className="block text-sm font-bold text-gray-700 mb-2">Tên Đăng Nhập</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                 <User className="w-5 h-5"/>
              </div>
              <input 
                type="text" 
                id="username" 
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors" 
                placeholder="Nhập tên tài khoản..." 
                required 
                autoFocus 
              />
            </div>
          </div>
          
          <div>
            <label htmlFor="password" className="block text-sm font-bold text-gray-700 mb-2">Mật Khẩu</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                 <Lock className="w-5 h-5"/>
              </div>
              <input 
                type={showPassword ? "text" : "password"} 
                id="password" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors" 
                placeholder="Nhập mật khẩu..." 
                required 
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-blue-600 transition-colors"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
              >
                {showPassword ? (
                   <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.29 3.29m0 0a10.05 10.05 0 015.188-1.583c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                ) : (
                   <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                )}
              </button>
            </div>
          </div>
          
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 text-red-600 text-sm flex items-center gap-2 transition-all">
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              <span>{errorMsg}</span>
            </div>
          )}

          <button 
            type="submit" 
            disabled={isLoading}
            className={`w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-lg transition-colors flex justify-center items-center gap-2 mt-2 ${isLoading ? 'opacity-75 cursor-not-allowed' : ''}`}
          >
            <span>Đăng Nhập</span>
            {isLoading && (
              <svg className="animate-spin w-5 h-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
            )}
          </button>
        </form>

        <div className="mt-8 text-center border-t border-gray-100 pt-6">
            <p className="text-xs text-gray-400">VARIN Dashboard System © 2026</p>
        </div>
      </div>
    </div>
  );
}
