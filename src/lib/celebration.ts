import confetti from 'canvas-confetti';

export function triggerCelebration(intensity: 'small' | 'big' = 'small') {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    if (intensity === 'big') {
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#2563EB', '#F59E0B', '#059669', '#38BDF8'],
      });
      setTimeout(() => {
        confetti({
          particleCount: 50,
          angle: 60,
          spread: 55,
          origin: { x: 0.1, y: 0.7 },
          colors: ['#2563EB', '#F59E0B', '#059669'],
        });
        confetti({
          particleCount: 50,
          angle: 120,
          spread: 55,
          origin: { x: 0.9, y: 0.7 },
          colors: ['#2563EB', '#F59E0B', '#059669'],
        });
      }, 180);
    } else {
      confetti({
        particleCount: 40,
        spread: 55,
        origin: { y: 0.68 },
        colors: ['#2563EB', '#F59E0B', '#059669'],
      });
    }
  } catch {
    // ignore animation errors
  }
}
