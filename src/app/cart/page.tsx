import type { Metadata } from 'next';
import { currentUser } from '@/lib/auth';
import CartView from './CartView';

export const metadata: Metadata = { title: 'السلة', robots: { index: false } };

export default async function CartPage() {
  const user = await currentUser();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">السلة</h1>
      <CartView loggedIn={!!user} />
    </div>
  );
}
