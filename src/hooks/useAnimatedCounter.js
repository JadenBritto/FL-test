import { useState, useEffect, useRef } from 'react';

/**
 * Animated counter hook — counts from 0 to `target` with easing.
 * @param {number} target  – final value
 * @param {number} duration – animation length in ms (default 2000)
 * @param {number} decimals – decimal places (default 1)
 * @param {boolean} start  – trigger animation (default true)
 */
export default function useAnimatedCounter(target, duration = 2000, decimals = 1, start = true) {
  const [value, setValue] = useState(0);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!start) {
      setValue(0);
      return;
    }

    let startTime = null;
    const from = 0;

    function animate(timestamp) {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (target - from) * eased;

      setValue(parseFloat(current.toFixed(decimals)));

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      }
    }

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration, decimals, start]);

  return value;
}
