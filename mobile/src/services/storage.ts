import AsyncStorage from '@react-native-async-storage/async-storage';
import { DashboardPayload } from '../types';

const TOKEN_KEY = 'fintracker_mobile_token_v1';
const API_URL_KEY = 'fintracker_mobile_api_url_v1';
const PIN_CODE_KEY = 'fintracker_mobile_pin_v1';
const PIN_ENABLED_KEY = 'fintracker_mobile_pin_enabled_v1';
const DASHBOARD_CACHE_KEY = 'fintracker_mobile_dashboard_cache_v2';
const SUBSCRIPTIONS_KEY = 'finTracker_subscriptions_v1';

export const DEFAULT_API_URL = 'https://personal-expense-tracker-beryl.vercel.app/api';

export const storage = {
  async getToken(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },

  async setToken(token: string): Promise<void> {
    try {
      await AsyncStorage.setItem(TOKEN_KEY, token);
    } catch {}
  },

  async removeToken(): Promise<void> {
    try {
      await AsyncStorage.removeItem(TOKEN_KEY);
    } catch {}
  },

  async getApiUrl(): Promise<string> {
    try {
      const url = await AsyncStorage.getItem(API_URL_KEY);
      return url || DEFAULT_API_URL;
    } catch {
      return DEFAULT_API_URL;
    }
  },

  async setApiUrl(url: string): Promise<void> {
    try {
      await AsyncStorage.setItem(API_URL_KEY, url);
    } catch {}
  },

  async getPin(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(PIN_CODE_KEY);
    } catch {
      return null;
    }
  },

  async setPin(pin: string): Promise<void> {
    try {
      await AsyncStorage.setItem(PIN_CODE_KEY, pin);
    } catch {}
  },

  async isPinEnabled(): Promise<boolean> {
    try {
      const val = await AsyncStorage.getItem(PIN_ENABLED_KEY);
      return val === 'true';
    } catch {
      return false;
    }
  },

  async setPinEnabled(enabled: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(PIN_ENABLED_KEY, enabled ? 'true' : 'false');
    } catch {}
  },

  async getCachedDashboard(): Promise<DashboardPayload | null> {
    try {
      const raw = await AsyncStorage.getItem(DASHBOARD_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Invalidate if from previous day or older than 5 minutes to prevent stale instance data
      const now = Date.now();
      const todayStr = new Date().toISOString().split('T')[0];
      if (parsed.dateStr !== todayStr || (now - (parsed.timestamp || 0)) > 300000) {
        return null;
      }
      return parsed.payload;
    } catch {
      return null;
    }
  },

  async setCachedDashboard(payload: DashboardPayload): Promise<void> {
    try {
      const envelope = {
        timestamp: Date.now(),
        dateStr: new Date().toISOString().split('T')[0],
        payload
      };
      await AsyncStorage.setItem(DASHBOARD_CACHE_KEY, JSON.stringify(envelope));
    } catch {}
  },

  async getSubscriptions(): Promise<any[]> {
    try {
      const raw = await AsyncStorage.getItem(SUBSCRIPTIONS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  async saveSubscriptions(subs: any[]): Promise<void> {
    try {
      await AsyncStorage.setItem(SUBSCRIPTIONS_KEY, JSON.stringify(subs));
    } catch {}
  }
};
