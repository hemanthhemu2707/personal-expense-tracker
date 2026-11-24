/**
 * PhonePe Audio Utility
 * Synthesizes the iconic PhonePe payment success chime using the Web Audio API.
 * Requires zero external audio downloads and works offline.
 */

export const playPhonePeChime = () => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();

    // Ascending melodious arpeggio matching UPI payment soundboxes: C5, E5, G5, C6
    const notes = [
      { freq: 523.25, time: 0.00, duration: 0.16 }, // C5
      { freq: 659.25, time: 0.11, duration: 0.18 }, // E5
      { freq: 783.99, time: 0.22, duration: 0.22 }, // G5
      { freq: 1046.50, time: 0.35, duration: 0.65 }, // C6 (long bell decay)
    ];

    notes.forEach(({ freq, time, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + time);

      // Bell-like decay envelope
      gain.gain.setValueAtTime(0, ctx.currentTime + time);
      gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + time + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + time);
      osc.stop(ctx.currentTime + time + duration);
    });
  } catch (err) {
    console.warn('PhonePe audio chime error:', err);
  }
};

export const playPhonePeTick = () => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1200, ctx.currentTime);

    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.05);
  } catch (err) {}
};
