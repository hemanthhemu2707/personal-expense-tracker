import { create } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';
import { MMKV } from 'react-native-mmkv';
import { UnistylesRuntime } from 'react-native-unistyles';

const storage = new MMKV({ id: 'fintracker-app-storage' });

const mmkvStorage: StateStorage = {
  setItem: (name: string, value: string) => {
    storage.set(name, value);
  },
  getItem: (name: string) => {
    const value = storage.getString(name);
    return value ?? null;
  },
  removeItem: (name: string) => {
    storage.delete(name);
  },
};

export type ThemePreference = 'light' | 'dark' | 'system';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  monthlyIncome: number;
  currency: string;
  salaryDay?: number;
}

interface AppState {
  themePreference: ThemePreference;
  authToken: string | null;
  user: UserProfile | null;
  hasHydrated: boolean;
  setThemePreference: (pref: ThemePreference) => void;
  setAuth: (token: string | null, user: UserProfile | null) => void;
  updateUserIncome: (income: number) => void;
  logout: () => void;
  setHasHydrated: (state: boolean) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      themePreference: 'system',
      authToken: null,
      user: {
        id: 1,
        name: 'Hemantha G',
        email: 'hemantha@example.com',
        monthlyIncome: 75000,
        currency: 'INR',
        salaryDay: 1,
      },
      hasHydrated: false,

      setThemePreference: (pref: ThemePreference) => {
        set({ themePreference: pref });
        if (pref === 'system') {
          UnistylesRuntime.setAdaptiveThemes(true);
        } else {
          UnistylesRuntime.setAdaptiveThemes(false);
          UnistylesRuntime.setTheme(pref);
        }
      },

      setAuth: (token: string | null, user: UserProfile | null) => {
        set({ authToken: token, user });
      },

      updateUserIncome: (income: number) => {
        const current = get().user;
        if (current) {
          set({ user: { ...current, monthlyIncome: income } });
        }
      },

      logout: () => {
        set({ authToken: null, user: null });
      },

      setHasHydrated: (hydrated: boolean) => {
        set({ hasHydrated: hydrated });
      },
    }),
    {
      name: 'fintracker-store-v1',
      storage: createJSONStorage(() => mmkvStorage),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.setHasHydrated(true);
          // Sync Unistyles theme synchronously upon storage hydration
          if (state.themePreference === 'system') {
            UnistylesRuntime.setAdaptiveThemes(true);
          } else {
            UnistylesRuntime.setAdaptiveThemes(false);
            UnistylesRuntime.setTheme(state.themePreference);
          }
        }
      },
    }
  )
);
