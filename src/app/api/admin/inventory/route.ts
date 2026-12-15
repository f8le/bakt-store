import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { InventoryAdd, InventoryDelete } from '@/lib/schemas';
import { addInventory, deleteInventoryItems } from '@/lib/admin-actions';

export const POST = (req: Request) => handle(async () => {
  const me = await requireAdmin();
  const { productId, items, batch_note } = InventoryAdd.parse(await req.json());
  return NextResponse.json({ ok: true, ...(await addInventory(me, productId, items, batch_note)) });
});

// حذف جماعي للمتاح فقط
export const DELETE = (req: Request) => handle(async () => {
  const me = await requireAdmin();
  const { ids } = InventoryDelete.parse(await req.json());
  return NextResponse.json({ ok: true, deleted: await deleteInventoryItems(me, ids) });
});
