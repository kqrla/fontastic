import { create } from "zustand";

interface SidebarState {
  open: boolean;
  toggle: () => void;
  close: () => void;
  setOpen: (v: boolean) => void;
}

export const useSidebar = create<SidebarState>((set) => ({
  open: false,
  toggle: () => set((s) => ({ open: !s.open })),
  close: () => set({ open: false }),
  setOpen: (v) => set({ open: v }),
}));