import { useEffect, useRef } from 'react';
import { animate } from 'framer-motion';

export default function CountUp({ value = 0, decimals = 0, suffix = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = animate(0, Number(value) || 0, {
      duration: 1.3, ease: 'easeOut',
      onUpdate: (v) => { if (ref.current) ref.current.textContent = v.toFixed(decimals) + suffix; },
    });
    return () => c.stop();
  }, [value, decimals, suffix]);
  return <span ref={ref}>{(0).toFixed(decimals)}{suffix}</span>;
}
