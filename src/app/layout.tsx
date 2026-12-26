import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic } from 'next/font/google';
import './globals.css';
import { SITE } from '@/lib/site';
import { RECOVER_SCRIPT } from '@/lib/recover-script';
import PageArea from '@/components/PageArea';
import TabBar from '@/components/TabBar';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import StaffPing from '@/components/staff/StaffPing';
import BackToTop from '@/components/BackToTop';
import LoungeWidget from '@/components/lounge/LoungeWidget';
import { WishlistProvider } from '@/components/WishlistProvider';
import { CartProvider } from '@/components/CartProvider';
import { currentUser } from '@/lib/auth';

const plex = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['400', '500', '700'], variable: '--font-plex', display: 'swap' });

// يُنفَّذ قبل الرسم: يطبّق الوضع المحفوظ أو وضع النظام، فلا يومض الفاتح قبل الداكن
const themeScript = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.nameAr} | ${SITE.nameEn}`, template: `%s | ${SITE.nameAr}` },
  description: SITE.tagline,
  openGraph: { siteName: SITE.nameAr, locale: 'ar_SA', type: 'website' },
};
export const viewport: Viewport = {
  width: 'device-width', initialScale: 1,
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f6f8f7' }, { media: '(prefers-color-scheme: dark)', color: '#0a0e0c' }],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="ar" dir="rtl" className={plex.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /><script dangerouslySetInnerHTML={{ __html: RECOVER_SCRIPT }} /></head>
      <body className="flex min-h-screen flex-col bg-page font-sans text-neutral-900 antialiased transition-colors">
        <WishlistProvider loggedIn={!!user}>
        <CartProvider loggedIn={!!user}>
        <Header loggedIn={!!user} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8"><PageArea>{children}</PageArea></main>
        <Footer />
        <LoungeWidget />
        <BackToTop />
        <StaffPing />
        <TabBar />
        </CartProvider>
        </WishlistProvider>
      </body>
    </html>
  );
}
