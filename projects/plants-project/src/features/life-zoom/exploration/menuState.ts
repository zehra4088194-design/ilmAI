'use client';
import { create } from 'zustand';

export type MenuSection = 'home' | 'explore' | 'learn' | 'scene' | 'settings' | 'help' | 'details';

interface MenuState {
  open: boolean;
  section: MenuSection;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  setOpen: (open: boolean) => void;
  openSection: (section: MenuSection) => void;
  close: () => void;
}

/** One drawer owns all secondary navigation. View preferences stay in their existing stores. */
export const useMenu = create<MenuState>((set) => ({
  open: false,
  section: 'home',
  searchQuery: '',
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setOpen: (open) => set(open ? { open } : { open, searchQuery: '' }),
  openSection: (section) => set({ open: true, section, searchQuery: '' }),
  close: () => set({ open: false, searchQuery: '' }),
}));
