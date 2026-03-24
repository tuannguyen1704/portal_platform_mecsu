"use client";
import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const [authorized, setAuthorized] = useState(false);

    useEffect(() => {
        // Prevent execution during SSR
        if (typeof window === 'undefined') return;

        const loggedIn = sessionStorage.getItem('isLoggedIn') === 'true';

        if (!loggedIn && pathname !== '/login') {
            router.replace('/login');
        } else if (loggedIn && pathname === '/login') {
            router.replace('/');
        } else {
            setAuthorized(true);
        }
    }, [pathname, router]);

    // Render nothing until we know it's safe to show content
    if (!authorized) return <div className="min-h-screen bg-[#f0f2f5]"></div>;

    return <>{children}</>;
}
