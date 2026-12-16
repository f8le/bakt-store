// حالة مخزون المنتج للإدارة (مشتركة بين الصفحات والاختبارات)
export type StockStatus = 'paused' | 'out' | 'backorder' | 'low' | 'ok' | 'hidden';
export const stockStatus = (r: { is_active: boolean; sales_paused: boolean; available: number; low_stock_threshold: number; allow_backorder?: boolean }): StockStatus =>
  !r.is_active ? 'hidden' : r.sales_paused ? 'paused'
  : r.available === 0 ? (r.allow_backorder ? 'backorder' : 'out')
  : r.available <= r.low_stock_threshold ? 'low' : 'ok';
