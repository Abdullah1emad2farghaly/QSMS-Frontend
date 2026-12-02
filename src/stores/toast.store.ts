import { create } from 'zustand';

export type ToastTone = 'success' | 'info' | 'danger';

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  /** Already translated. */
  title: string;
  description?: string | undefined;
}

interface ToastState {
  toasts: ToastMessage[];
  show: (toast: Omit<ToastMessage, 'id'>) => void;
  dismiss: (id: number) => void;
}

/** At most this many toasts at once; older ones leave first. */
const MAX_VISIBLE = 3;
let nextId = 1;

/** Transient feedback messages, rendered by <Toaster> (mounted once in AppProviders). */
export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  show: (toast) =>
    set((state) => ({
      toasts: [...state.toasts.slice(-(MAX_VISIBLE - 1)), { ...toast, id: nextId++ }],
    })),
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

/** Show feedback from anywhere (event handlers, mutation callbacks). */
export const toast = {
  success: (title: string, description?: string) =>
    useToastStore.getState().show({ tone: 'success', title, description }),
  info: (title: string, description?: string) =>
    useToastStore.getState().show({ tone: 'info', title, description }),
  danger: (title: string, description?: string) =>
    useToastStore.getState().show({ tone: 'danger', title, description }),
};
