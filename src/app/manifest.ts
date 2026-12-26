import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

// يلزم لإشعارات الآيفون: الموقع يُضاف للشاشة الرئيسية ويفتح كتطبيق
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: `${SITE.nameAr} | ${SITE.nameEn}`, short_name: SITE.nameAr, description: SITE.tagline, lang: 'ar', dir: 'rtl',
    start_url: '/', scope: '/', display: 'standalone', background_color: '#f6f8f7', theme_color: '#f6f8f7',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
  };
}
