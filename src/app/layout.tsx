import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { Tajawal } from 'next/font/google';
import './globals.css';
import { SITE } from '@/lib/site';
import { MOTION_SCRIPT } from '@/lib/motion-script';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import RouteProgress from '@/components/RouteProgress';
import { ToastProvider } from '@/components/ui/Toast';

const tajawal = Tajawal({ subsets: ['arabic', 'latin'], weight: ['400', '500', '700'], variable: '--font-tajawal', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.nameAr} | ${SITE.nameEn}`, template: `%s | ${SITE.nameAr}` },
  description: SITE.tagline,
  openGraph: { siteName: SITE.nameAr, locale: 'ar_SA', type: 'website' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0B0B0F', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={tajawal.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: MOTION_SCRIPT }} /></head>
      <body className="flex min-h-screen flex-col bg-canvas font-sans text-ink antialiased">
        <ToastProvider>
          <Suspense fallback={null}><RouteProgress /></Suspense>
          <Header />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
          <Footer />
        </ToastProvider>
      </body>
    </html>
  );
}
