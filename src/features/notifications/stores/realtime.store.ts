import { create } from 'zustand';

interface RealtimeState {
  /** The live channel (Socket.IO) is connected for the signed-in account. */
  connected: boolean;
  setConnected: (connected: boolean) => void;
}

/** Whether notifications arrive live right now; the count polls less often while they do. */
export const useRealtimeStore = create<RealtimeState>()((set) => ({
  connected: false,
  setConnected: (connected) => set({ connected }),
}));
