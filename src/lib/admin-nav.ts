import type { IconName } from './icons';
import type { Perm } from './staff';

// أقسام اللوحة. بلا perm = للمالك فقط (الرئيسية للجميع). الإخفاء هنا للعرض، والحماية داخل كل صفحة ومسار
export const ADMIN_NAV: { href: string; label: string; icon: IconName; group?: string; perm?: Perm }[] = [
  { href: '/admin', label: 'الرئيسية', icon: 'house' },
  { href: '/admin/orders', label: 'الطلبات', icon: 'receipt', group: 'المبيعات', perm: 'orders' },
  { href: '/admin/customers', label: 'العملاء', icon: 'users', group: 'المبيعات', perm: 'customers' },
  { href: '/admin/coupons', label: 'الكوبونات', icon: 'ticket', group: 'المبيعات', perm: 'coupons' },
  { href: '/admin/products', label: 'المنتجات', icon: 'package', group: 'الكتالوج', perm: 'products' },
  { href: '/admin/categories', label: 'الأقسام', icon: 'squares-four', group: 'الكتالوج', perm: 'products' },
  { href: '/admin/inventory', label: 'المخزون', icon: 'stack', group: 'الكتالوج', perm: 'inventory' },
  { href: '/admin/reviews', label: 'التقييمات', icon: 'star', group: 'الكتالوج', perm: 'reviews' },
  { href: '/admin/staff', label: 'الموظفون', icon: 'identification-badge', group: 'المتجر' },
  { href: '/admin/lounge', label: 'الاستراحة', icon: 'game-controller', group: 'المتجر' },
  { href: '/admin/banner', label: 'البانر', icon: 'image', group: 'المتجر', perm: 'banner' },
  { href: '/admin/guide', label: 'شرح التفعيل', icon: 'book-open', group: 'المتجر' },
  { href: '/admin/settings', label: 'الإعدادات', icon: 'gear-six', group: 'المتجر' },
  { href: '/admin/audit', label: 'السجل', icon: 'clock-counter-clockwise', group: 'المتجر' },
];
