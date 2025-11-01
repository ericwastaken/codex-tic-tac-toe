import { useCallback, useEffect, useRef } from 'react';

const hasAudioSupport = () => typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);

const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const ensureContext = (ref) => {
  if (!hasAudioSupport()) {
    return null;
  }
  if (!ref.current) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    ref.current = new AudioContext();
  }
  return ref.current;
};

const scheduleTone = (context, options) => {
  const { frequency, duration, type = 'sine', gain = 0.12, delay = 0 } = options;
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gainNode.gain.value = gain;
  oscillator.connect(gainNode);
  gainNode.connect(context.destination);

  const startTime = context.currentTime + delay;
  const stopTime = startTime + duration;

  oscillator.start(startTime);
  oscillator.stop(stopTime);

  gainNode.gain.setValueAtTime(gain, startTime);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, stopTime);
};

const useGameSounds = (enabled) => {
  const ctxRef = useRef(null);

  useEffect(() => {
    if (!enabled && ctxRef.current && ctxRef.current.state === 'running') {
      ctxRef.current.suspend().catch(() => {});
    }
  }, [enabled]);

  const playSequence = useCallback(
    (sequence) => {
      if (!enabled || !Array.isArray(sequence) || sequence.length === 0) {
        return;
      }

      const context = ensureContext(ctxRef);
      if (!context) {
        return;
      }

      const schedule = () => {
        sequence.forEach((tone) => {
          scheduleTone(context, tone);
        });
      };

      if (context.state === 'suspended') {
        context
          .resume()
          .then(schedule)
          .catch(() => {});
        return;
      }

      schedule();
    },
    [enabled],
  );

  const playStart = useCallback(() => {
    playSequence([
      { id: createId(), frequency: 420, duration: 0.12, gain: 0.14, type: 'triangle' },
      { id: createId(), frequency: 560, duration: 0.14, gain: 0.13, type: 'triangle', delay: 0.12 },
    ]);
  }, [playSequence]);

  const playMark = useCallback(() => {
    playSequence([
      { id: createId(), frequency: 360, duration: 0.09, gain: 0.18, type: 'square' },
      { id: createId(), frequency: 240, duration: 0.07, gain: 0.12, type: 'square', delay: 0.07 },
    ]);
  }, [playSequence]);

  const playWin = useCallback(() => {
    playSequence([
      { id: createId(), frequency: 440, duration: 0.16, gain: 0.18, type: 'sawtooth' },
      { id: createId(), frequency: 660, duration: 0.2, gain: 0.17, type: 'sawtooth', delay: 0.16 },
      { id: createId(), frequency: 880, duration: 0.26, gain: 0.16, type: 'triangle', delay: 0.32 },
      { id: createId(), frequency: 990, duration: 0.3, gain: 0.14, type: 'triangle', delay: 0.45 },
    ]);
  }, [playSequence]);

  const playTie = useCallback(() => {
    playSequence([
      { id: createId(), frequency: 260, duration: 0.3, gain: 0.16, type: 'sine' },
      { id: createId(), frequency: 220, duration: 0.35, gain: 0.15, type: 'sine', delay: 0.22 },
      { id: createId(), frequency: 180, duration: 0.4, gain: 0.13, type: 'sine', delay: 0.42 },
    ]);
  }, [playSequence]);

  return {
    playStart,
    playMark,
    playWin,
    playTie,
  };
};

export default useGameSounds;
