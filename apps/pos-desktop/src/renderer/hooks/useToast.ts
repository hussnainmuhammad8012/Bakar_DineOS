/**
 * useToast — POS-007 toast system
 *
 * Variants: success (green), warning (amber), error (red), info (blue)
 * Auto-dismiss after 3s except errors (manual dismiss only).
 */
import { create } from 'zustand';

export type ToastVariant = 'success' | 'warning' | 'error' | 'info';

export interface Toast {
  id: string;
  message: string;
  variant: ToastVariant;
  /** undefined = auto (3s for non-error, never for error) */
  autoDismissMs?: number;
}

interface ToastStore {
  toasts: Toast[];
  add: (toast: Toast) => void;
  dismiss: (id: string) => void;
}

let _counter = 0;
function genId() {
  return `toast-${Date.now()}-${++_counter}`;
}

export const useToastStore = create<ToastStore>()((set) => ({
  toasts: [],
  add: (toast) => set((s) => ({ toasts: [...s.toasts, toast] })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Drop-in hook — returns { toast, dismiss } */
export function useToast() {
  const { add, dismiss } = useToastStore();

  function toast(message: string, variant: ToastVariant = 'info') {
    const id = genId();
    add({ id, message, variant });

    // Auto-dismiss everything except errors after 3 s
    if (variant !== 'error') {
      setTimeout(() => dismiss(id), 3000);
    }

    return id;
  }

  return { toast, dismiss };
}
