import { create } from 'zustand';

interface UiState {
  sidebarOpen: boolean;
  theme: 'light' | 'dark';
  devTenantSlug: string | null;
  devTenantId: string | null;
  
  // Actions
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setDevTenant: (slug: string | null, id: string | null) => void;
}

const getInitialTheme = (): 'light' | 'dark' => {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  
  const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return systemPrefersDark ? 'dark' : 'light';
};

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: true,
  theme: getInitialTheme(),
  devTenantSlug: localStorage.getItem('dev_tenant_slug'),
  devTenantId: localStorage.getItem('dev_tenant_id'),

  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  
  setTheme: (theme) => {
    localStorage.setItem('theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    set({ theme });
  },
  
  toggleTheme: () => set((state) => {
    const nextTheme = state.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    return { theme: nextTheme };
  }),

  setDevTenant: (slug, id) => {
    if (slug) {
      localStorage.setItem('dev_tenant_slug', slug);
    } else {
      localStorage.removeItem('dev_tenant_slug');
    }
    if (id) {
      localStorage.setItem('dev_tenant_id', id);
    } else {
      localStorage.removeItem('dev_tenant_id');
    }
    set({ devTenantSlug: slug, devTenantId: id });
  },
}));

// Initialize theme on load
const initialTheme = getInitialTheme();
document.documentElement.setAttribute('data-theme', initialTheme);
