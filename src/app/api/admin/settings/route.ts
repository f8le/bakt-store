import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { SettingsInput } from '@/lib/schemas';
import { updateSettings } from '@/lib/admin-actions';

export const PATCH = (req: Request) => handle(async () => {
  const me = await requireAdmin();
  await updateSettings(me, SettingsInput.parse(await req.json()));
  return NextResponse.json({ ok: true });
});
