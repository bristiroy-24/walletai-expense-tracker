import { create } from 'zustand';

export interface Toast { id: number; kind: 'success' | 'error'; message: string }

interface ToastState { toasts: Toast[]; show: (message: string, kind?: Toast['kind']) => void; dismiss: (id: number) => void }

let seq = 0;
export const useToast = create<ToastState>()((set, get) => ({
  toasts: [],
  show: (message, kind = 'success') => {
    const id = ++seq;
    set((s) => ({ toasts: [...s.toasts, { id, kind, message }] }));
    setTimeout(() => get().dismiss(id), 3200);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
