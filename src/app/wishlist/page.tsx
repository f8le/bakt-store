import type { Metadata } from 'next';
import { currentUser } from '@/lib/auth';
import WishlistView from './WishlistView';

export const metadata: Metadata = { title: 'المفضلة', robots: { index: false } };

export default async function WishlistPage() {
  return <WishlistView loggedIn={!!(await currentUser())} />;
}
