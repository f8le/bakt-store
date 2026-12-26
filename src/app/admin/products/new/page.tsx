import { listCategoriesAdmin, requireAdminPage } from '@/lib/admin-data';
import Link from 'next/link';
import Icon from '@/components/Icon';
import ProductForm from '@/components/ProductForm';

export const dynamic = 'force-dynamic';
export default async function NewProduct() {
  await requireAdminPage('/admin/products/new', 'products');
  return <div className="space-y-4"><Link href="/admin/products" className="inline-flex items-center gap-1 text-sm text-accent"><Icon name="arrow-right" className="h-4 w-4" /> كل المنتجات</Link><h1 className="text-2xl font-bold">منتج جديد</h1><ProductForm categories={await listCategoriesAdmin()} /></div>;
}
