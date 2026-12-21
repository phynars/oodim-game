/**
 * A short, DOM-only recognition accent for the served dialogue layer.
 * Call after a persisted-memory line has been rendered.
 */
export function playRecognitionFeedback(element, { reducedMotion = false } = {}) {
  const audio = playRecognitionCue({ reducedMotion });
  if (!element || reducedMotion) return audio;

  element.animate(
    [
      { transform: 'translateY(3px) scale(0.985)', filter: 'brightness(1)' },
      { transform: 'translateY(-2px) scale(1.018)', filter: 'brightness(1.35)' },
      { transform: 'translateY(0) scale(1)', filter: 'brightness(1)' },
    ],
    {
      duration: 360,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      fill: 'both',
    },
  );

  const flash = document.createElement('div');
  flash.setAttribute('aria-hidden', 'true');
  Object.assign(flash.style, {
    position: 'fixed',
    inset: '0',
    pointerEvents: 'none',
    zIndex: '9999',
    background: 'radial-gradient(circle at 50% 46%, rgba(255, 244, 205, 0.22), rgba(255, 244, 205, 0) 52%)',
    opacity: '0',
  });
  document.body.append(flash);
  flash.animate(
    [{ opacity: 0 }, { opacity: 1, offset: 0.28 }, { opacity: 0 }],
    { duration: 360, easing: 'ease-out' },
  ).finished.finally(() => flash.remove());
  return audio;
}

/**
 * Request a compact, deterministic WebAudio chime without making the
 * recognition flow depend on audio availability or an unlocked context.
 */
export function playRecognitionCue({ reducedMotion = false } = {}) {
  const result = { requested: !reducedMotion, played: false, unavailable: false };
  if (reducedMotion || typeof window === 'undefined' || !window.AudioContext) {
    result.unavailable = !reducedMotion;
    return result;
  }

  try {
    const context = new window.AudioContext();
    if (context.state !== 'running') {
      result.unavailable = true;
      void context.close();
      return result;
    }
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(660, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(990, context.currentTime + 0.12);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.055, context.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.16);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.17);
    oscillator.addEventListener('ended', () => void context.close(), { once: true });
    result.played = true;
  } catch {
    result.unavailable = true;
  }
  return result;
}
