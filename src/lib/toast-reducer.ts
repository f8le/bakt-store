// منطق نقي للإشعارات (قابل للاختبار بدون React)
export type ToastKind = 'success' | 'error' | 'info' | 'warning';
export type ToastItem = { id: number; kind: ToastKind; message: string; duration: number; leaving?: boolean };
export type ToastAction = { type: 'add'; toast: ToastItem } | { type: 'leave'; id: number } | { type: 'remove'; id: number };

export const MAX_TOASTS = 3;
export const DURATIONS: Record<ToastKind, number> = { success: 3500, info: 4000, warning: 6000, error: 7000 };

export function toastReducer(state: ToastItem[], a: ToastAction): ToastItem[] {
  switch (a.type) {
    case 'add': {
      if (state.some((t) => !t.leaving && t.kind === a.toast.kind && t.message === a.toast.message)) return state; // لا تكرار
      const next = [...state, a.toast];
      return next.length > MAX_TOASTS ? next.slice(next.length - MAX_TOASTS) : next;
    }
    case 'leave': return state.map((t) => (t.id === a.id ? { ...t, leaving: true } : t));
    case 'remove': return state.filter((t) => t.id !== a.id);
  }
}
