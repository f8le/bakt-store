import { NextResponse } from 'next/server';
import { handle, noStore } from '@/lib/api';
import { vapid } from '@/lib/push';

export const dynamic = 'force-dynamic';
export const GET = () => handle(async () => NextResponse.json({ key: (await vapid()).public_key }, { headers: noStore }));
