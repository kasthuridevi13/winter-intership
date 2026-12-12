import { motion } from 'framer-motion';
import { useId } from 'react';

export default function Segmented({ options, value, onChange }) {
  const id = useId();
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {value === o.value && <motion.span layoutId={`pill-${id}`} className="pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <span style={{ position: 'relative', display: 'inline-flex', gap: 7, alignItems: 'center' }}>{o.icon}{o.label}</span>
        </button>
      ))}
    </div>
  );
}
