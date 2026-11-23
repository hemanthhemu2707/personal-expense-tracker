/**
 * Mobile Haptic Feedback Utility using Web Vibration API
 */
export const haptics = {
  // Light tick for button taps, switches, tab selection
  light: () => {
    try {
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(10);
      }
    } catch (e) {}
  },

  // Medium tick for modal opens, increments (+50, +100)
  medium: () => {
    try {
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(20);
      }
    } catch (e) {}
  },

  // Success double tick for successful expense logging or saving
  success: () => {
    try {
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([15, 50, 25]);
      }
    } catch (e) {}
  },

  // Warning vibration for budget breach or insufficient funds
  warning: () => {
    try {
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([40, 60, 40]);
      }
    } catch (e) {}
  }
};
