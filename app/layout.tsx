import './globals.css';
import AuthGuard from '@/components/AuthGuard';

export const metadata = {
  title: 'VARIN Dashboard',
  description: 'Hệ thống báo cáo VARIN',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="antialiased min-h-screen text-slate-800" style={{ fontFamily: "'Inter', sans-serif" }}>
        <AuthGuard>
          {children}
        </AuthGuard>
      </body>
    </html>
  );
}
