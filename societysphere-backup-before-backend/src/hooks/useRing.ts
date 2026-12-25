import { useEffect } from 'react';

function beep(audio: AudioContext) {
  [0, 0.25].forEach((delay) => {
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.value = 0.15;
    tone.connect(volume).connect(audio.destination);
    tone.start(audio.currentTime + delay);
    tone.stop(audio.currentTime + delay + 0.18);
  });
}

/**
 * Vibrates, rings and flashes the tab title until `id` is cleared.
 * Browsers allow vibration and sound only after the user has tapped the page once,
 * and iPhones and most laptops cannot vibrate at all.
 */
export function useRing(id: string | undefined, title: string) {
  useEffect(() => {
    if (!id) return;
    const original = document.title;
    let audio: AudioContext | undefined;
    let flash = false;
    const ring = () => {
      flash = !flash;
      document.title = flash ? `🔔 ${title}` : original;
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      navigator.vibrate?.([500, 200, 500]);
      try {
        audio ??= new AudioContext();
        void audio.resume();
        beep(audio);
      } catch { /* no sound device */ }
    };
    ring();
    const timer = setInterval(ring, 2000);
    return () => {
      clearInterval(timer);
      navigator.vibrate?.(0);
      void audio?.close();
      document.title = original;
    };
  }, [id, title]);
}
