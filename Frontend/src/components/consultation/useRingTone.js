import { useEffect } from "react";

// A soft two-tone ring while a call is waiting to be answered. Browsers may block sound
// before the first tap on the page; the call still shows on screen.
export const useRingTone = (active) => {
  useEffect(() => {
    if (!active || typeof window === "undefined" || !window.AudioContext) return undefined;
    let context;
    try {
      context = new window.AudioContext();
    } catch {
      return undefined;
    }
    const ring = () => {
      [0, 0.45].forEach((offset) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.frequency.value = offset ? 480 : 440;
        gain.gain.setValueAtTime(0.0001, context.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.15, context.currentTime + offset + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + offset + 0.4);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(context.currentTime + offset);
        oscillator.stop(context.currentTime + offset + 0.42);
      });
      navigator.vibrate?.([300, 150, 300]);
    };
    ring();
    const timer = setInterval(ring, 2500);
    return () => {
      clearInterval(timer);
      context.close().catch(() => {});
    };
  }, [active]);
};
